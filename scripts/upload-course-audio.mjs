import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);

function loadEnvLocal() {
  const envPath = path.resolve('.env.local');
  if (!fs.existsSync(envPath)) return {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const env = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    env[key] = val;
  }
  return env;
}

// Lightweight TS loader supporting '@/...' path alias using already-installed typescript
function loadTsModule(filePath, cache = new Map()) {
  const absPath = path.resolve(filePath);
  if (cache.has(absPath)) return cache.get(absPath).exports;

  const source = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  cache.set(absPath, mod);

  const localRequire = (specifier) => {
    if (specifier.startsWith('@/')) {
      const target = path.resolve('src', `${specifier.slice(2)}.ts`);
      return loadTsModule(target, cache);
    }
    if (specifier.startsWith('.')) {
      const target = path.resolve(path.dirname(absPath), `${specifier}.ts`);
      return loadTsModule(target, cache);
    }
    return require(specifier);
  };

  const fn = new vm.Script(
    `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`,
    { filename: absPath }
  ).runInThisContext();

  fn(mod.exports, localRequire, mod, absPath, path.dirname(absPath));
  return mod.exports;
}

function getPersonaVoiceAndStyle(persona) {
  switch (persona) {
    case 'travelogue':
      return {
        voiceName: 'Charon',
        styleDirection:
          '차분하고 깊이 있는 한국 문화다큐멘터리 해설가처럼, 산사를 거닐며 말하듯 자연스러운 호흡과 감정을 담아 낭독하세요.',
      };
    case 'kids':
      return {
        voiceName: 'Puck',
        styleDirection:
          '아이에게 옛날 이야기를 들려주는 다정하고 생동감 있는 선생님처럼 따뜻하게 낭독하세요.',
      };
    case 'architecture':
      return {
        voiceName: 'Orus',
        styleDirection:
          '박물관 전문 큐레이터처럼 또렷하고 신뢰감 있으며 차분한 톤으로 낭독하세요.',
      };
    case 'story':
    default:
      return {
        voiceName: 'Kore',
        styleDirection:
          '현장에서 여행자에게 곁에서 들려주는 다정한 한국어 오디오 도슨트처럼 자연스럽고 편안하게 낭독하세요.',
      };
  }
}

function wrapPcmWithWavHeader(pcmBytes, sampleRate) {
  const channels = 1;
  const bitDepth = 16;
  const blockAlign = channels * (bitDepth / 8);
  const byteRate = sampleRate * blockAlign;
  const dataLen = pcmBytes.byteLength;

  const wav = new Uint8Array(44 + dataLen);
  const view = new DataView(wav.buffer);

  const writeAscii = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      wav[offset + i] = str.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataLen, true);
  wav.set(pcmBytes, 44);
  return wav;
}

async function generateGeminiWav({ title, body, persona, apiKey }) {
  const { voiceName, styleDirection } = getPersonaVoiceAndStyle(persona);
  const promptText =
    `${styleDirection}\n` +
    `지시문은 읽지 말고 아래 원고만 자연스럽게 읽어 주세요.\n\n` +
    `${title}.\n\n${body}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Gemini TTS ${res.status}: ${errText.slice(0, 120)}`);
    err.status = res.status;
    throw err;
  }

  const json = await res.json();
  const inline = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
    ?.inlineData;
  if (!inline?.data) {
    throw new Error('Gemini TTS 응답에 오디오 데이터가 없습니다.');
  }

  const rawBytes = Uint8Array.from(Buffer.from(inline.data, 'base64'));
  const mime = (inline.mimeType ?? '').toLowerCase();
  if (mime.includes('wav')) return { wavBytes: rawBytes, voiceName };

  const rateMatch = mime.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  return { wavBytes: wrapPcmWithWavHeader(rawBytes, sampleRate), voiceName };
}

function parseArgs(argv) {
  const args = { course: '', persona: 'story', dryRun: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--course' && argv[i + 1]) args.course = argv[++i];
    else if (a === '--persona' && argv[i + 1]) args.persona = argv[++i];
    else if (a === '--dry-run') args.dryRun = true;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv);
  const env = { ...loadEnvLocal(), ...process.env };
  const { BUILTIN_COURSES } = loadTsModule('src/data/courses.ts');

  if (!args.course) {
    console.log('사용법: node scripts/upload-course-audio.mjs --course <코스ID> [--persona story|kids|architecture|travelogue] [--dry-run]');
    console.log('\n사용 가능한 코스 ID:');
    for (const b of BUILTIN_COURSES) {
      console.log(`  - ${b.course.id} (${b.course.title}, 스팟 ${b.stops.length}곳)`);
    }
    return;
  }

  const bundle = BUILTIN_COURSES.find((b) => b.course.id === args.course);
  if (!bundle) {
    console.error(`코스를 찾을 수 없습니다: ${args.course}`);
    process.exit(1);
  }

  const supabaseUrl = (env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
  const secretKey = (env.SUPABASE_SECRET_KEY || '').trim();
  const geminiKey = (env.EXPO_PUBLIC_GEMINI_API_KEY || '').trim();

  if (!supabaseUrl || !secretKey) {
    console.error(
      '.env.local에 EXPO_PUBLIC_SUPABASE_URL 과 SUPABASE_SECRET_KEY(sb_secret_...)가 필요합니다.'
    );
    process.exit(1);
  }
  if (!args.dryRun && !geminiKey) {
    console.error('.env.local에 EXPO_PUBLIC_GEMINI_API_KEY 가 필요합니다.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, secretKey);
  const { course, intro, stops } = bundle;

  console.log(`\n[1/3] 코스 및 스팟 DB 업서트 중: ${course.title} (${course.id})`);
  const { error: cErr } = await supabase.from('courses').upsert({
    id: course.id,
    title: course.title,
    subtitle: course.subtitle,
    region: course.region,
    region_category: course.regionCategory,
    theme: course.theme,
    difficulty: course.difficulty,
    cover_image_url: course.coverImageUrl,
    total_walk_minutes: course.totalWalkMinutes,
    reference_book: course.referenceBook,
    trailhead_name: course.trailheadName,
    trailhead_lat: course.trailheadCoords.latitude,
    trailhead_lng: course.trailheadCoords.longitude,
    intro_json: intro,
    is_published: true,
  });
  if (cErr) throw new Error(`courses 업서트 실패: ${cErr.message}`);

  const { data: existingSpots } = await supabase
    .from('heritage_spots')
    .select('id, audio_urls_json')
    .eq('course_id', course.id);
  const existingAudioMap = new Map(
    (existingSpots || []).map((r) => [r.id, r.audio_urls_json || {}])
  );

  const spotPayloads = stops.map((s) => ({
    id: s.id,
    course_id: course.id,
    order_num: s.order,
    name: s.name,
    hanja: s.hanja,
    designation: s.designation,
    era: s.era,
    lat: s.coords.latitude,
    lng: s.coords.longitude,
    trigger_radius_meters: s.triggerRadiusMeters,
    walk_minutes_from_prev: s.walkMinutesFromPrev,
    summary: s.summary,
    approach_cue: s.approachCue,
    image_url: s.imageUrl,
    image_caption: s.imageCaption,
    aliases: s.aliases,
    scripts_json: s.scripts,
    walking_interlude_json: s.walkingInterlude ?? null,
    checklist_json: s.checklist,
    faqs_json: s.faqs,
    audio_urls_json: existingAudioMap.get(s.id) ?? s.audioUrls ?? {},
    next_id: s.nextId ?? null,
  }));

  const { error: sErr } = await supabase.from('heritage_spots').upsert(spotPayloads);
  if (sErr) throw new Error(`heritage_spots 업서트 실패: ${sErr.message}`);

  if (args.dryRun) {
    console.log('Dry-run 완료 (음성 생성은 건너뛰었습니다).');
    return;
  }

  console.log(`[2/3] Gemini TTS 음성 생성 및 docent-media 업로드 (페르소나: ${args.persona})`);
  const persona = args.persona;
  const allPoints = [intro, ...stops];
  let uploadedCount = 0;

  for (const point of allPoints) {
    const isIntro = point.id === intro.id;
    const currentAudio = isIntro
      ? { ...(intro.audioUrls || {}) }
      : { ...(existingAudioMap.get(point.id) || {}) };

    const jobs = [
      {
        kind: persona,
        cacheId: point.id,
        title: `${point.name}. ${point.scripts[persona].title}`,
        body: point.scripts[persona].body,
      },
    ];
    if (point.walkingInterlude) {
      jobs.push({
        kind: 'walk',
        cacheId: `${point.id}_walk`,
        title: point.walkingInterlude.title,
        body: point.walkingInterlude.body,
      });
    }

    for (const job of jobs) {
      if (currentAudio[job.kind]) {
        console.log(`  - [건너뜀] ${point.name} (${job.kind}) 이미 업로드됨`);
        continue;
      }

      try {
        const { wavBytes, voiceName } = await generateGeminiWav({
          title: job.title,
          body: job.body,
          persona,
          apiKey: geminiKey,
        });
        const fileName = `docent_tts_v1_${job.cacheId}_${persona}_${voiceName}.wav`;
        const storagePath = `audio/${course.id}/${fileName}`;

        const { error: upErr } = await supabase.storage
          .from('docent-media')
          .upload(storagePath, wavBytes, {
            contentType: 'audio/wav',
            upsert: true,
          });
        if (upErr) throw new Error(upErr.message);

        const { data: pub } = supabase.storage
          .from('docent-media')
          .getPublicUrl(storagePath);

        currentAudio[job.kind] = pub.publicUrl;
        uploadedCount += 1;
        console.log(`  + [업로드 완료] ${point.name} (${job.kind})`);

        if (isIntro) {
          intro.audioUrls = currentAudio;
          await supabase
            .from('courses')
            .update({ intro_json: intro })
            .eq('id', course.id);
        } else {
          await supabase
            .from('heritage_spots')
            .update({ audio_urls_json: currentAudio })
            .eq('id', point.id);
        }

        await new Promise((r) => setTimeout(r, 900));
      } catch (err) {
        console.error(`  ! [오류] ${point.name} (${job.kind}): ${err.message}`);
        if (err.status === 429) {
          console.error('Gemini 무료 일일 한도(429)에 도달해 중단합니다. 다음 날 다시 실행하면 이어서 업로드됩니다.');
          return;
        }
      }
    }
  }

  console.log(`\n[3/3] 완료! 새로 업로드된 음성: ${uploadedCount}개`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
