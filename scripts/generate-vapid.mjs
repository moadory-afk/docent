// 웹푸시 VAPID 키 쌍 생성. 실행하면 공개키/개인키를 한 번 출력한다.
// 출력된 값을 Vercel 프로젝트 환경변수에 넣는다 (채팅·저장소에 남기지 말 것):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT(mailto:관리자메일)
//   CRON_SECRET (임의의 긴 문자열, 크론 호출 인증용)
// 키를 바꾸면 기존 구독은 무효가 되어 사용자가 알림 버튼을 다시 눌러야 한다.
import crypto from 'node:crypto';

const ecdh = crypto.createECDH('prime256v1');
const publicKey = ecdh.generateKeys();
const privateKey = ecdh.getPrivateKey();

const encode = (buf) =>
  buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

console.log('VAPID_PUBLIC_KEY=' + encode(publicKey));
console.log('VAPID_PRIVATE_KEY=' + encode(privateKey));
console.log('CRON_SECRET=' + crypto.randomBytes(32).toString('hex'));
