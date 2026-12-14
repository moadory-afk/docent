// 배포 전 검증: 타입체크 → lint(경고 포함 0건) → 웹 빌드.
// 하나라도 실패하면 어떤 검사가 실패했는지 알리고 0이 아닌 코드로
// 종료한다. import 누락 같은 오류는 타입체크·빌드에서 걸린다.
import { spawnSync } from 'node:child_process';

const steps = [
  { name: '타입체크 (tsc --noEmit)', command: 'npx', args: ['tsc', '--noEmit'] },
  {
    name: 'lint (eslint, 경고 0건)',
    command: 'npx',
    args: ['eslint', '.', '--max-warnings=0'],
  },
  { name: '웹 빌드 (build:web)', command: 'npm', args: ['run', 'build:web'] },
];

for (const step of steps) {
  console.log(`\n[검증] ${step.name} 실행 중...`);
  const result = spawnSync(step.command, step.args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error || result.status !== 0) {
    console.error(
      `\n[검증 실패] ${step.name} 검사가 실패했습니다. ` +
        '위 오류를 고치기 전에는 배포하지 마세요.'
    );
    process.exit(result.status ?? 1);
  }
  console.log(`[검증] ${step.name} 통과`);
}

console.log('\n[검증 완료] 타입체크·lint·웹 빌드 모두 통과했습니다.');
