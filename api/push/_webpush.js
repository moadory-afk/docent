// 웹푸시 발송 최소 구현 (외부 패키지 없이 Node 내장 crypto만 사용).
// - VAPID(RFC 8292) ES256 JWT 서명
// - 페이로드 암호화(RFC 8291 + RFC 8188 aes128gcm)
// web-push 패키지를 새로 넣으면 package-lock까지 맞춰야 해서,
// 필요한 부분만 직접 구현했다. 키 생성은 scripts/generate-vapid.mjs.
const crypto = require('node:crypto');

function base64UrlEncode(buffer) {
  return Buffer.from(buffer)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(value) {
  const normalized = String(value).replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(normalized + padding, 'base64');
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function hkdfExtract(salt, ikm) {
  return hmac(salt, ikm);
}

function hkdfExpand(prk, info, length) {
  const blocks = [];
  let previous = Buffer.alloc(0);
  let produced = 0;
  for (let counter = 1; produced < length; counter += 1) {
    previous = hmac(prk, Buffer.concat([previous, info, Buffer.from([counter])]));
    blocks.push(previous);
    produced += previous.length;
  }
  return Buffer.concat(blocks).subarray(0, length);
}

// VAPID 공개키(65바이트 비압축 점)와 개인키(32바이트 원본)로 JWT를 서명한다.
function buildVapidJwt({ endpoint, subject, publicKey, privateKey }) {
  const publicBytes = base64UrlDecode(publicKey);
  if (publicBytes.length !== 65 || publicBytes[0] !== 0x04) {
    throw new Error('VAPID_PUBLIC_KEY 형식이 올바르지 않습니다 (65바이트 비압축 공개키)');
  }
  const privateBytes = base64UrlDecode(privateKey);
  if (privateBytes.length !== 32) {
    throw new Error('VAPID_PRIVATE_KEY 형식이 올바르지 않습니다 (32바이트 원본 개인키)');
  }
  const keyObject = crypto.createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: base64UrlEncode(publicBytes.subarray(1, 33)),
      y: base64UrlEncode(publicBytes.subarray(33, 65)),
      d: base64UrlEncode(privateBytes),
    },
    format: 'jwk',
  });
  const header = base64UrlEncode(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64UrlEncode(
    Buffer.from(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
        sub: subject,
      }),
    ),
  );
  const signingInput = `${header}.${claims}`;
  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: keyObject,
    dsaEncoding: 'ieee-p1363',
  });
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

// RFC 8291: 구독의 p256dh/auth로 페이로드를 aes128gcm 암호화한다.
function encryptPayload({ p256dh, auth, payload }) {
  const uaPublic = base64UrlDecode(p256dh);
  const authSecret = base64UrlDecode(auth);
  if (uaPublic.length !== 65) throw new Error('구독 p256dh 형식이 올바르지 않습니다');

  const ecdh = crypto.createECDH('prime256v1');
  const asPublic = ecdh.generateKeys(); // 65바이트 비압축 점
  const ecdhSecret = ecdh.computeSecret(uaPublic);

  const prkKey = hkdfExtract(authSecret, ecdhSecret);
  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'utf8'),
    uaPublic,
    asPublic,
  ]);
  const ikm = hkdfExpand(prkKey, keyInfo, 32);

  const salt = crypto.randomBytes(16);
  const prk = hkdfExtract(salt, ikm);
  const cek = hkdfExpand(prk, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16);
  const nonce = hkdfExpand(prk, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12);

  // 마지막 레코드 구분자 0x02를 붙인다 (RFC 8188). 알림 문구는 짧아 한 레코드면 된다.
  const plaintext = Buffer.concat([Buffer.from(payload, 'utf8'), Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096, 0);
  return Buffer.concat([
    salt,
    recordSize,
    Buffer.from([asPublic.length]),
    asPublic,
    ciphertext,
    tag,
  ]);
}

// 구독 하나에 푸시를 보낸다. 반환: { status, ok, gone }
// gone(404/410)이면 구독이 만료된 것이므로 서버에서 지워야 한다.
async function sendWebPush(subscription, payloadObject, vapid, { ttl = 86400 } = {}) {
  const jwt = buildVapidJwt({ endpoint: subscription.endpoint, ...vapid });
  const body = encryptPayload({
    p256dh: subscription.p256dh,
    auth: subscription.auth,
    payload: JSON.stringify(payloadObject),
  });
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'normal',
    },
    body,
  });
  return {
    status: response.status,
    ok: response.status >= 200 && response.status < 300,
    gone: response.status === 404 || response.status === 410,
  };
}

module.exports = { sendWebPush, buildVapidJwt, encryptPayload, base64UrlEncode, base64UrlDecode };
