export const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-120b';
export const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
];

const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TIMEOUT_MS = 25000;

async function callGeminiFallback(options) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('All Groq models failed and GEMINI_API_KEY is not set.');
  }

  const contents = (options.messages || [])
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) }],
    }));

  const systemMsg = (options.messages || []).find((m) => m.role === 'system');
  const body = {
    contents,
    ...(systemMsg && {
      systemInstruction: {
        parts: [{ text: systemMsg.content }],
      },
    }),
    generationConfig: {
      ...(options.temperature !== undefined && { temperature: options.temperature }),
      ...(options.response_format?.type === 'json_object' && {
        responseMimeType: 'application/json',
      }),
    },
  };

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_FALLBACK_MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini fallback failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

  if (!text) {
    const finishReason = data.candidates?.[0]?.finishReason || 'UNKNOWN';
    throw new Error(`Gemini fallback returned empty content (finishReason: ${finishReason}).`);
  }

  return {
    choices: [{ message: { role: 'assistant', content: text } }],
    model: GEMINI_FALLBACK_MODEL,
  };
}

/**
 * Executes a chat completion with automatic Groq model fallback,
 * falling back to Gemini if all Groq models fail.
 */
export async function createGroqChatCompletion(groq, options) {
  let lastError = null;

  for (const model of GROQ_FALLBACK_MODELS) {
    try {
      const response = await groq.chat.completions.create({
        ...options,
        model,
      });
      return response;
    } catch (err) {
      lastError = err;
      console.warn(`[Groq Model ${model} failed, trying next]:`, err.message);
    }
  }

  try {
    console.warn('[Groq exhausted, switching to Gemini fallback]');
    return await callGeminiFallback(options);
  } catch (geminiErr) {
    console.error('[Gemini fallback failed]:', geminiErr.message);
    throw lastError || geminiErr;
  }
}