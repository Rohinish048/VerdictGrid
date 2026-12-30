export const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-120b';
export const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
];

const GEMINI_FALLBACK_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_TIMEOUT_MS = 25000;

function stripJsonFences(text = '') {
  return String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function normalizeAndValidateResponse(response, expectJson) {
  const rawContent = response?.choices?.[0]?.message?.content;
  const trimmed = typeof rawContent === 'string' ? rawContent.trim() : '';

  if (!trimmed) {
    throw new Error('Model returned empty content.');
  }

  if (expectJson) {
    const cleaned = stripJsonFences(trimmed);
    JSON.parse(cleaned); // Throws if malformed so caller falls back to next model
    response.choices[0].message.content = cleaned;
  } else {
    response.choices[0].message.content = trimmed;
  }

  return response;
}

async function callGeminiFallback(options) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('All Groq models failed and GEMINI_API_KEY is not set.');
  }

  const expectJson = options.response_format?.type === 'json_object';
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
      ...(expectJson && { responseMimeType: 'application/json' }),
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

  return normalizeAndValidateResponse(
    {
      choices: [{ message: { role: 'assistant', content: text } }],
      model: GEMINI_FALLBACK_MODEL,
    },
    expectJson
  );
}

/**
 * Executes a chat completion with automatic Groq model fallback,
 * validating non-empty / valid JSON output before returning, and
 * falling back to Gemini if all Groq models fail.
 */
export async function createGroqChatCompletion(groq, options) {
  const expectJson = options.response_format?.type === 'json_object';
  let lastError = null;

  for (const model of GROQ_FALLBACK_MODELS) {
    try {
      const response = await groq.chat.completions.create({
        ...options,
        model,
      });
      return normalizeAndValidateResponse(response, expectJson);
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