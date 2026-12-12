// Vercel 서버 함수: /studio/* (app.js, api/*) 진입점.
module.exports = async (req, res) => {
  const { handleStudioRequest } = await import('../../scripts/tts-web-server.mjs');
  return handleStudioRequest(req, res);
};
