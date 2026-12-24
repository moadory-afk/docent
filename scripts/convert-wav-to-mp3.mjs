// 스토리지에 남은 wav 음성을 mp3로 변환해 교체한다 (egress 절감).
//
// 사용법:
//   SUPABASE_URL=https://<ref>.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=<service role 키> \
//   node scripts/convert-wav-to-mp3.mjs [--apply] [--delete-wav]
//
// 기본은 드라이런이다. --apply를 붙여야 mp3 업로드와 DB URL 교체가
// 일어나고, --delete-wav까지 붙여야 원본 wav를 지운다.
// DB(heritage_spots.audio_urls_json, courses.intro_json)가 참조하는
// wav URL은 같은 경로의 .mp3 URL로 바꾼다. 참조 없는 wav도 mp3로
// 올려 두고, 삭제는 --delete-wav일 때만 한다.
import { createClient } from '@supabase/supabase-js';
import lamejs from '@breezystack/lamejs';

const BUCKET = 'docent-media';
const apply = process.argv.includes('--apply');
const deleteWav = process.argv.includes('--delete-wav');
const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
if (!supabaseUrl || !serviceKey) {
  console.error('SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY 환경변수가 필요합니다.');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, serviceKey);

function encodeWavBufferToMp3(wavBuffer, kbps = 64) {
  if (wavBuffer.length < 44) return null;
  if (wavBuffer.toString('ascii', 0, 4) !== 'RIFF') return null;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let pcm = null;
  let offset = 12;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;
    if (chunkId === 'fmt ') {
      channels = wavBuffer.readUInt16LE(chunkStart + 2);
      sampleRate = wavBuffer.readUInt32LE(chunkStart + 4);
      bitsPerSample = wavBuffer.readUInt16LE(chunkStart + 14);
    } else if (chunkId === 'data') {
      pcm = wavBuffer.subarray(
        chunkStart,
        Math.min(wavBuffer.length, chunkStart + chunkSize)
      );
      break;
    }
    offset = chunkStart + chunkSize + (chunkSize % 2);
  }
  if (!pcm || !channels || !sampleRate || bitsPerSample !== 16) return null;
  const frameCount = Math.floor(pcm.length / 2 / channels);
  const left = new Int16Array(frameCount);
  const right = channels > 1 ? new Int16Array(frameCount) : undefined;
  for (let i = 0; i < frameCount; i += 1) {
    left[i] = pcm.readInt16LE(i * channels * 2);
    if (right) right[i] = pcm.readInt16LE(i * channels * 2 + 2);
  }
  const encoder = new lamejs.Mp3Encoder(channels, sampleRate, kbps);
  const chunks = [];
  for (let i = 0; i < frameCount; i += 1152) {
    const encoded = encoder.encodeBuffer(
      left.subarray(i, i + 1152),
      right?.subarray(i, i + 1152)
    );
    if (encoded.length) chunks.push(Buffer.from(encoded));
  }
  const tail = encoder.flush();
  if (tail.length) chunks.push(Buffer.from(tail));
  return chunks.length ? Buffer.concat(chunks) : null;
}

async function listAll(prefix) {
  const rows = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(prefix, { limit: 1000, offset });
    if (error) throw new Error(`목록 조회 실패 (${prefix}): ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) break;
    offset += 1000;
  }
  return rows;
}

async function collectWavFiles() {
  const folders = await listAll('audio');
  const files = [];
  for (const folder of folders) {
    if (folder.id) {
      if (folder.name.toLowerCase().endsWith('.wav')) {
        files.push({ path: `audio/${folder.name}`, size: folder.metadata?.size || 0 });
      }
      continue;
    }
    const rows = await listAll(`audio/${folder.name}`);
    for (const row of rows) {
      if (row.name.toLowerCase().endsWith('.wav')) {
        files.push({
          path: `audio/${folder.name}/${row.name}`,
          size: row.metadata?.size || 0,
        });
      }
    }
  }
  return files;
}

function replaceWavUrls(value, urlMap) {
  if (typeof value === 'string') return urlMap.get(value) || value;
  if (Array.isArray(value)) return value.map((v) => replaceWavUrls(v, urlMap));
  if (value && typeof value === 'object') {
    const next = {};
    for (const [k, v] of Object.entries(value)) next[k] = replaceWavUrls(v, urlMap);
    return next;
  }
  return value;
}

async function updateDbReferences(urlMap) {
  if (urlMap.size === 0) return 0;
  let updated = 0;
  const tables = [
    { table: 'heritage_spots', column: 'audio_urls_json' },
    { table: 'courses', column: 'intro_json' },
  ];
  for (const { table, column } of tables) {
    let offset = 0;
    for (;;) {
      const { data, error } = await supabase
        .from(table)
        .select(`id, ${column}`)
        .range(offset, offset + 199);
      if (error) throw new Error(`${table} 조회 실패: ${error.message}`);
      for (const row of data) {
        const before = JSON.stringify(row[column]);
        const after = replaceWavUrls(row[column], urlMap);
        if (JSON.stringify(after) === before) continue;
        const { error: updateError } = await supabase
          .from(table)
          .update({ [column]: after })
          .eq('id', row.id);
        if (updateError) {
          throw new Error(`${table} ${row.id} 갱신 실패: ${updateError.message}`);
        }
        updated += 1;
      }
      if (data.length < 200) break;
      offset += 200;
    }
  }
  return updated;
}

const wavFiles = await collectWavFiles();
const totalWavBytes = wavFiles.reduce((sum, f) => sum + f.size, 0);
console.log(
  `wav ${wavFiles.length}개, ${(totalWavBytes / 1024 / 1024).toFixed(1)}MB` +
    (apply ? '' : ' (드라이런: --apply 필요)')
);

const urlMap = new Map();
let totalMp3Bytes = 0;
let converted = 0;
for (const file of wavFiles) {
  const mp3Path = file.path.replace(/\.wav$/i, '.mp3');
  const { data: wavPublic } = supabase.storage.from(BUCKET).getPublicUrl(file.path);
  const { data: mp3Public } = supabase.storage.from(BUCKET).getPublicUrl(mp3Path);
  if (!apply) {
    console.log(`  ${file.path} -> ${mp3Path}`);
    continue;
  }
  const { data: blob, error: downloadError } = await supabase.storage
    .from(BUCKET)
    .download(file.path);
  if (downloadError || !blob) {
    console.error(`  다운로드 실패 ${file.path}: ${downloadError?.message}`);
    continue;
  }
  const wavBuffer = Buffer.from(await blob.arrayBuffer());
  const mp3Buffer = encodeWavBufferToMp3(wavBuffer);
  if (!mp3Buffer) {
    console.error(`  변환 실패 ${file.path}`);
    continue;
  }
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(mp3Path, mp3Buffer, {
      contentType: 'audio/mpeg',
      cacheControl: '31536000',
      upsert: true,
    });
  if (uploadError) {
    console.error(`  업로드 실패 ${mp3Path}: ${uploadError.message}`);
    continue;
  }
  urlMap.set(wavPublic.publicUrl, mp3Public.publicUrl);
  totalMp3Bytes += mp3Buffer.length;
  converted += 1;
  console.log(
    `  ${file.path} ${(wavBuffer.length / 1024).toFixed(0)}KB -> ` +
      `${(mp3Buffer.length / 1024).toFixed(0)}KB`
  );
}

if (apply) {
  const updatedRows = await updateDbReferences(urlMap);
  console.log(`변환 ${converted}개, DB 참조 갱신 ${updatedRows}행`);
  console.log(
    `용량 ${(totalWavBytes / 1024 / 1024).toFixed(1)}MB -> ` +
      `${(totalMp3Bytes / 1024 / 1024).toFixed(1)}MB`
  );
  if (deleteWav && converted > 0) {
    const paths = wavFiles
      .filter((f) => urlMap.has(supabase.storage.from(BUCKET).getPublicUrl(f.path).data.publicUrl))
      .map((f) => f.path);
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    console.log(error ? `wav 삭제 실패: ${error.message}` : `wav ${paths.length}개 삭제`);
  }
}
