// 웹푸시 공개키 안내. 앱이 구독할 때 VAPID 공개키를 여기서 받아 간다.
// 공개키는 비밀이 아니므로 인증 없이 내려준다. 개인키는 서버에만 둔다.
module.exports = async (req, res) => {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ configured: Boolean(publicKey), publicKey });
};
