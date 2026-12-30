import Groq from 'groq-sdk';
import { createGroqChatCompletion } from '../config/models.js';
import { retrieveChunks } from '../rag/retrieve.js';
import { searchTavilyFallback } from '../rag/tavilyFallback.js';
import { AGENT_JSON_SCHEMA_INSTRUCTION } from './schema.js';
import { verifyGrounding } from './verifyGrounding.js';
import { parsePitchDetails } from './parsePitchDetails.js';
import { extractExactMetrics } from './metricsHelper.js';
import dotenv from 'dotenv';
dotenv.config();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runMarketAnalyst(idea, emitStep = () => {}) {
  const details = parsePitchDetails(idea);

  emitStep('planning', `Sizing the market and evaluating demand signals for ${details.companyName}...`);
  await sleep(400);

  const apiKey = process.env.GROQ_API_KEY;
  let queries = [`${details.companyName} ${details.sector} market size TAM`, `${details.sector} CAGR growth rate 2026`];

  if (apiKey && apiKey.trim().length > 10) {
    try {
      const groq = new Groq({ apiKey });
      const planCompletion = await createGroqChatCompletion(groq, {
        messages: [
          {
            role: 'system',
            content:
              'You are a VC Market Analyst. Generate 2 precise search queries to find real market size (TAM in USD) and CAGR growth rate for this startup\'s specific sector. Be specific — include sector name and year. Output comma-separated queries only.',
          },
          { role: 'user', content: idea },
        ],
        temperature: 0,
      });
      const parsedQueries = planCompletion.choices[0].message.content
        .split(',')
        .map((q) => q.replace(/^["'\s\d.-]+|["'\s]+$/g, '').trim())
        .filter((q) => q.length > 4);
      if (parsedQueries.length > 0) queries = parsedQueries;
    } catch (err) {
      console.warn('[Market Analyst Groq Plan Fallback]:', err.message);
    }
  }

  emitStep('retrieving', `Pulling industry market reports and benchmark data...`);
  await sleep(500);

  let { chunks, averageDistance } = await retrieveChunks(queries[0], 'market');
  let retrievedIds = chunks.map((c) => c.id);

  if (chunks.length === 0 || averageDistance > 0.75) {
    emitStep('fallback', 'Fetching live market data from industry databases...');
    await sleep(600);
    const webResults = await searchTavilyFallback(`${details.sector} total addressable market size CAGR 2026 report`);
    chunks = [...chunks, ...webResults];
    retrievedIds = chunks.map((c) => c.id);
  }

  emitStep('reasoning', `Analyzing market opportunity and customer urgency...`);
  await sleep(700);

  if (apiKey && apiKey.trim().length > 10) {
    try {
      const groq = new Groq({ apiKey });
      const contextStr = chunks.map((c) => c.text).join('\n\n');
      const verifiedMath = extractExactMetrics(idea);

      const reasoningResponse = await createGroqChatCompletion(groq, {
        messages: [
          {
            role: 'system',
            content: `You are a senior VC Market Analyst at a top-tier venture firm. Analyze this startup's market opportunity using the evidence provided.

STRICT GROUNDING RULES:
- Never attribute metrics from External Market Research (such as another company's ARR, payback, or margins) to ${details.companyName}.
- Only cite TAM/CAGR figures that appear in External Market Research below.
- Do NOT quote or estimate valuation multiples — leave valuation math to the Financial Modeler.

Write your finding as 4-5 bullet points. Each bullet MUST:
- Start with a bold label like **Market Size:**, **Growth Rate:**, **Customer Pain:**, **Market Timing:**, **Bottom Line:**
- Include a SPECIFIC real-world data point, figure, or named example from the research evidence
- Be written in plain English that a non-technical investor can understand immediately
- Avoid generic phrases like "large market" or "high demand" without numbers

Do NOT use IDs, chunk references, or technical tokens in the text.
${AGENT_JSON_SCHEMA_INSTRUCTION}`,
          },
          {
            role: 'user',
            content: `Startup: ${details.companyName}\nSector: ${details.sector}\nStage: ${details.stage}\nTarget Raise: ${details.targetRaise}\n\nFounder's Pitch:\n${idea}${verifiedMath}\n\nExternal Market Research:\n${contextStr}`,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      });

      const parsed = JSON.parse(reasoningResponse.choices[0].message.content);
      return verifyGrounding(parsed, retrievedIds, chunks);
    } catch (err) {
      console.warn('[Market Analyst Groq Reasoning Fallback]:', err.message);
    }
  }

  const simulatedFinding = {
    finding: `**Live Model Unavailable:** Market sizing synthesis could not reach the LLM for ${details.companyName} (${details.sector}).\n**Next Step:** Re-run analysis once model connectivity recovers to verify TAM, regional CAGR, and customer urgency against live market reports.`,
    confidence: 'low',
    evidence: [],
    verdictTag: 'Needs Manual Review',
  };

  return verifyGrounding(simulatedFinding, []);
}