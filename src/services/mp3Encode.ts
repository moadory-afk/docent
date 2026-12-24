// Gemini TTS는 wav(무압축)로만 내려온다. 그대로 저장·전송하면
// 파일당 수 MB라 Supabase egress를 크게 먹으므로, 저장 전에
// mp3 64kbps 모노로 바꿔 약 1/6 크기로 줄인다.
// 인코더는 생성 시점에만 필요해 동적 import로 불러온다.

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  let text = '';
  for (let i = 0; i < length; i += 1) {
    text += String.fromCharCode(bytes[offset + i]);
  }
  return text;
}

export interface ParsedWav {
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  pcm: Uint8Array;
}

/** PCM wav 헤더를 읽어 fmt/data 청크를 찾는다. 실패하면 null. */
export function parseWav(bytes: Uint8Array): ParsedWav | null {
  if (bytes.length < 44) return null;
  if (asciiAt(bytes, 0, 4) !== 'RIFF' || asciiAt(bytes, 8, 4) !== 'WAVE') {
    return null;
  }
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let pcm: Uint8Array | null = null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkId = asciiAt(bytes, offset, 4);
    const chunkSize = readUint32LE(bytes, offset + 4);
    const chunkStart = offset + 8;
    if (chunkId === 'fmt ') {
      channels = readUint16LE(bytes, chunkStart + 2);
      sampleRate = readUint32LE(bytes, chunkStart + 4);
      bitsPerSample = readUint16LE(bytes, chunkStart + 14);
    } else if (chunkId === 'data') {
      pcm = bytes.subarray(
        chunkStart,
        Math.min(bytes.length, chunkStart + chunkSize)
      );
      break;
    }
    offset = chunkStart + chunkSize + (chunkSize % 2);
  }
  if (!pcm || !channels || !sampleRate || bitsPerSample !== 16) return null;
  return { channels, sampleRate, bitsPerSample, pcm };
}

/**
 * wav 바이트를 mp3(64kbps)로 변환한다.
 * 변환할 수 없으면 null을 돌려 호출 쪽이 원본을 쓰게 한다.
 */
export async function encodeWavToMp3(
  wavBytes: Uint8Array,
  kbps = 64
): Promise<Uint8Array | null> {
  const parsed = parseWav(wavBytes);
  if (!parsed) return null;
  try {
    const lamejs = await import('@breezystack/lamejs');
    const Mp3Encoder =
      lamejs.Mp3Encoder ??
      (lamejs as unknown as { default?: { Mp3Encoder?: unknown } }).default
        ?.Mp3Encoder;
    if (typeof Mp3Encoder !== 'function') return null;

    const { channels, sampleRate, pcm } = parsed;
    const frameCount = Math.floor(pcm.length / 2 / channels);
    const left = new Int16Array(frameCount);
    const right = channels > 1 ? new Int16Array(frameCount) : undefined;
    const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    for (let i = 0; i < frameCount; i += 1) {
      left[i] = view.getInt16(i * channels * 2, true);
      if (right) right[i] = view.getInt16(i * channels * 2 + 2, true);
    }

    const encoder = new (Mp3Encoder as new (
      channels: number,
      sampleRate: number,
      kbps: number
    ) => {
      encodeBuffer: (l: Int16Array, r?: Int16Array) => Uint8Array;
      flush: () => Uint8Array;
    })(channels, sampleRate, kbps);

    const chunks: Uint8Array[] = [];
    let total = 0;
    const blockSize = 1152;
    for (let i = 0; i < frameCount; i += blockSize) {
      const encoded = encoder.encodeBuffer(
        left.subarray(i, i + blockSize),
        right?.subarray(i, i + blockSize)
      );
      if (encoded.length > 0) {
        chunks.push(encoded);
        total += encoded.length;
      }
    }
    const tail = encoder.flush();
    if (tail.length > 0) {
      chunks.push(tail);
      total += tail.length;
    }
    if (total === 0) return null;
    const mp3 = new Uint8Array(total);
    let position = 0;
    for (const chunk of chunks) {
      mp3.set(chunk, position);
      position += chunk.length;
    }
    return mp3;
  } catch {
    return null;
  }
}
