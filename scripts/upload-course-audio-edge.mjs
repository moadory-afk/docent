import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const execFileAsync = promisify(execFile);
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
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return env;
}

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
      return loadTsModule(path.resolve('src', `${specifier.slice(2)}.ts`), cache);
    }
    if (specifier.startsWith('.')) {
      return loadTsModule(
        path.resolve(path.dirname(absPath), `${specifier}.ts`),
        cache
      );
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

function defaultVoiceForPersona(persona) {
  if (persona === 'architecture' || persona === 'travelogue') {
    return 'ko-KR-InJoonNeural';
  }
  return 'ko-KR-SunHiNeural';
}

async function generateEdgeTtsMp3({ text, voice, outPath }) {
  const args = ['-m', 'edge_tts', '--voice', voice, '--text', text, '--write-media', outPath];
  await execFileAsync('python', args, { windowsHide: true });
  return { bytes: fs.readFileSync(outPath), ext: 'mp3', contentType: 'audio/mpeg' };
}

async function generateWindowsTtsWav({ text, outPath }) {
  const b64 = Buffer.from(text, 'utf8').toString('base64');
  const psScript = `
    Add-Type -AssemblyName System.Speech;
    $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer;
    $synth.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::Female, [System.Speech.Synthesis.VoiceAge]::Adult, 0, [System.Globalization.CultureInfo]::GetCultureInfo('ko-KR'));
    $synth.SetOutputToWaveFile('${outPath.replace(/'/g, "''")}');
    $txt = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${b64}'));
    $synth.Speak($txt);
    $synth.Dispose();
  `;
  await execFileAsync('powershell', ['-NoProfile', '-Command', psScript], {
    windowsHide: true,
  });
  return { bytes: fs.readFileSync(outPath), ext: 'wav', contentType: 'audio/wav' };
}

function parseArgs(argv) {
  const args = { course: '', persona: 'story', voice: '', overwrite: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--course' && argv[i + 1]) args.course = argv[++i];
    else if (a === '--persona' && argv[i + 1]) args.persona = argv[++i];
    else if (a === '--voice' && argv[i + 1]) args.voice = argv[++i];
    else if (a === '--overwrite') args.overwrite = true;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv);
  const env = { ...loadEnvLocal(), ...process.env };
  const { BUILTIN_COURSES } = loadTsModule('src/data/courses.ts');

  if (!args.course) {
    console.log(
      '사용법: node scripts/upload-course-audio-edge.mjs --course <코스ID> [--persona story|kids|architecture|travelogue] [--voice ko-KR-SunHiNeural] [--overwrite]'
    );
    console.log('\n사전 준비 (최초 1회): pip install edge-tts');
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
  if (!supabaseUrl || !secretKey) {
    console.error(
      '.env.local에 EXPO_PUBLIC_SUPABASE_URL 과 SUPABASE_SECRET_KEY(sb_secret_...)가 필요합니다.'
    );
    process.exit(1);
  }

  const persona = args.persona;
  const voice = args.voice || defaultVoiceForPersona(persona);
  const supabase = createClient(supabaseUrl, secretKey);
  const { course, intro, stops } = bundle;

  console.log(`\n[1/3] 코스 및 스팟 DB 확인/업서트: ${course.title} (${course.id})`);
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

  console.log(`[2/3] Edge TTS 음성 생성 및 docent-media 업로드 (페르소나: ${persona}, 목소리: ${voice})`);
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
        text: `${point.name}. ${point.scripts[persona].title}. ${point.scripts[persona].body}`,
      },
    ];
    if (point.walkingInterlude) {
      jobs.push({
        kind: 'walk',
        cacheId: `${point.id}_walk`,
        text: `${point.walkingInterlude.title}. ${point.walkingInterlude.body}`,
      });
    }

    for (const job of jobs) {
      if (currentAudio[job.kind] && !args.overwrite) {
        console.log(`  - [건너뜀] ${point.name} (${job.kind}) 이미 업로드됨`);
        continue;
      }

      const tmpMp3 = path.join(os.tmpdir(), `${job.cacheId}_${persona}.mp3`);
      const tmpWav = path.join(os.tmpdir(), `${job.cacheId}_${persona}.wav`);
      try {
        let generated;
        try {
          generated = await generateEdgeTtsMp3({
            text: job.text,
            voice,
            outPath: tmpMp3,
          });
        } catch {
          generated = await generateWindowsTtsWav({
            text: job.text,
            outPath: tmpWav,
          });
        }

        const fileName = `local_tts_v1_${job.cacheId}_${persona}.${generated.ext}`;
        const storagePath = `audio/${course.id}/${fileName}`;

        const { error: upErr } = await supabase.storage
          .from('docent-media')
          .upload(storagePath, generated.bytes, {
            contentType: generated.contentType,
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
      } catch (err) {
        console.error(`  ! [오류] ${point.name} (${job.kind}): ${err.message}`);
      } finally {
        if (fs.existsSync(tmpMp3)) fs.unlinkSync(tmpMp3);
        if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
      }
    }
  }

  console.log(`\n[3/3] 완료! 새로 업로드된 음성: ${uploadedCount}개`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
