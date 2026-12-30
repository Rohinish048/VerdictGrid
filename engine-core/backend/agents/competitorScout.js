import Groq from 'groq-sdk';
import { createGroqChatCompletion } from '../config/models.js';
import { retrieveChunks } from '../rag/retrieve.js';
import { searchTavilyFallback } from '../rag/tavilyFallback.js';
import { AGENT_JSON_SCHEMA_INSTRUCTION } from './schema.js';
import { verifyGrounding } from './verifyGrounding.js';
import { parsePitchDetails } from './parsePitchDetails.js';
import dotenv from 'dotenv';
dotenv.config();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runCompetitorScout(idea, emitStep = () => {}) {
  const details = parsePitchDetails(idea);

  emitStep('planning', `Mapping the competitive landscape for ${details.companyName}...`);
  await sleep(400);

  let { chunks, averageDistance } = await retrieveChunks(`${details.companyName} ${details.sector} competitors alternatives`, 'competitor');
  let retrievedIds = chunks.map((c) => c.id);

  if (chunks.length === 0 || averageDistance > 0.75) {
    emitStep('fallback', 'Scouting live competitor landscape and market incumbents...');
    await sleep(500);
    const webResults = await searchTavilyFallback(`${details.companyName} ${details.sector} top competitors funding alternatives 2026`);
    chunks = [...chunks, ...webResults];
    retrievedIds = chunks.map((c) => c.id);
  }

  emitStep('reasoning', `Evaluating moat strength and switching costs...`);
  await sleep(600);

  const apiKey = process.env.GROQ_API_KEY;
  if (apiKey && apiKey.trim().length > 10) {
    try {
      const groq = new Groq({ apiKey });
      const contextStr = chunks.map((c) => c.text).join('\n\n');

      const reasoningResponse = await createGroqChatCompletion(groq, {
        messages: [
          {
            role: 'system',
            content: `You are a Competitive Intelligence Partner at a top-tier VC firm. Analyze the competitive landscape for this startup.

STRICT FACTUALITY RULES (CRITICAL):
- NEVER invent product features, technical architecture (e.g., "on-premise edge devices"), or compliance certifications that are NOT explicitly stated in the Founder's Pitch.
- NEVER flip a weakness admitted in the Founder's Pitch (e.g., storing data in a non-compliant US cloud bucket, high churn, or lack of exclusivity) into a supposed advantage over incumbents. Call it out as a competitive vulnerability.
- Do NOT fabricate competitors or funding amounts — only cite real competitors and figures present in Research Evidence or well-established public facts.

Write your finding as 4-5 bullet points. Each bullet MUST:
- Start with a bold label like **Direct Competitors:**, **Key Differentiator:**, **Moat:**, **Competitive Vulnerability:**, **Why Customers Switch:**
- Name REAL companies with their valuations, funding rounds, or market share where known
- Explain honestly whether ${details.companyName} actually has a durable edge or if incumbents/rivals can easily copy or undercut it

Do NOT use internal IDs or source references in the output text.
${AGENT_JSON_SCHEMA_INSTRUCTION}`,
          },
          {
            role: 'user',
            content: `Startup: ${details.companyName}\nSector: ${details.sector}\nStage: ${details.stage}\n\nFounder's Pitch:\n${idea}\n\nExternal Competitor Research:\n${contextStr}`,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      });

      const parsed = JSON.parse(reasoningResponse.choices[0].message.content);
      return verifyGrounding(parsed, retrievedIds, chunks);
    } catch (err) {
      console.warn('[Competitor Scout Groq Fallback]:', err.message);
    }
  }

  const simulatedFinding = {
    finding: `**Live Model Unavailable:** Competitive intelligence synthesis could not reach the LLM for ${details.companyName} (${details.sector}).\n**Next Step:** Re-run analysis once model connectivity recovers to benchmark named incumbents, pricing, and switching costs.`,
    confidence: 'low',
    evidence: [],
    verdictTag: 'Needs Manual Review',
  };

  return verifyGrounding(simulatedFinding, []);
}