// Vercel 서버 함수: /studio 진입점. 실제 핸들러는 scripts/tts-web-server.mjs 공용.
module.exports = async (req, res) => {
  const { handleStudioRequest } = await import('../scripts/tts-web-server.mjs');
  return handleStudioRequest(req, res);
};
