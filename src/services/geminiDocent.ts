import { PERSONA_META } from '@/constants/theme';
import { DocentPersona, HeritagePoint } from '@/types/heritage';

export interface AskDocentResult {
  answer: string;
  source: 'gemini' | 'offline';
}

export async function askHeritageDocent(params: {
  heritage: HeritagePoint;
  persona: DocentPersona;
  question: string;
  apiKey?: string;
}): Promise<AskDocentResult> {
  const { heritage, persona, question, apiKey } = params;
  const trimmedKey = (apiKey ?? '').trim();
  const normalizedQ = question.trim().toLowerCase();

  // Check if Gemini API key is configured
  if (trimmedKey) {
    try {
      const personaInfo = PERSONA_META[persona];
      const systemPrompt =
        `당신은 현장에서 여행자와 함께 걷는 한국 문화유산 전문 도슨트입니다.\n` +
        `현재 위치 문화유산: ${heritage.name} (${heritage.hanja}), 지정: ${heritage.designation}, 시대: ${heritage.era}\n` +
        `해설 톤: ${personaInfo.label} (${personaInfo.description})\n` +
        `원칙:\n` +
        `1. 특정 저작권 도서의 문장을 인용·복제하지 말고, 사실에 기반해 자연스럽고 현장감 있는 오리지널 한국어 설명으로 답하세요.\n` +
        `2. 지금 현장에서 눈으로 바로 확인해 볼 수 있는 관찰 포인트를 1가지 이상 곁들이세요.\n` +
        `3. 추측이나 불확실한 정보는 지어내지 말고, 모르면 확인이 필요하다고 솔직히 안내하세요.\n` +
        `4. 모바일 화면에서 읽기 좋게 3~5문장 정도로 간결하게 답하세요.`;

      const url =
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(trimmedKey)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text:
                    `[참고 요약] ${heritage.summary}\n` +
                    `[현장 체크포인트] ${heritage.checklist.map((c) => c.text).join(' / ')}\n\n` +
                    `방문자 질문: ${question.trim()}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 500,
          },
        }),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = json.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim();
        if (text) {
          return { answer: text, source: 'gemini' };
        }
      }
    } catch {
      // Fall back to offline docent response below
    }
  }

  // Offline / fallback smart matching
  if (
    normalizedQ.includes('승주문') ||
    (normalizedQ.includes('승주') && normalizedQ.includes('문'))
  ) {
    return {
      source: 'offline',
      answer:
        '선암사가 자리한 행정구역이 순천시 "승주읍"이어서 "승주문"으로 부르는 경우가 종종 있습니다. ' +
        '실제 선암사 진입 동선에서는 무지개다리인 "승선교"를 건넌 뒤 강선루와 "일주문(조계문)"을 차례로 만나게 됩니다.',
    };
  }

  for (const faq of heritage.faqs) {
    const matched = faq.keywords.some((kw) => normalizedQ.includes(kw.toLowerCase()));
    if (matched) {
      return { source: 'offline', answer: faq.answer };
    }
  }

  return {
    source: 'offline',
    answer:
      `${heritage.name}(${heritage.designation})은(는) ${heritage.summary} ` +
      `지금 현장에서는 "${heritage.approachCue}" ` +
      `(더 자유로운 AI 질의응답을 원하시면 [기록·설정] 탭에서 Gemini API 키를 등록해 주세요.)`,
  };
}
