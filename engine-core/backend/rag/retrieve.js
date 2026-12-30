import { ChromaClient } from 'chromadb';

const CHROMA_URL = process.env.CHROMA_URL || '';
const MAX_RELEVANT_DISTANCE = 0.85;

const chroma =
  CHROMA_URL || !process.env.VERCEL
    ? new ChromaClient({ path: CHROMA_URL || 'http://localhost:8000' })
    : null;

export async function retrieveChunks(query, category, topK = 3) {
  // Skip Chroma immediately on Vercel if no remote CHROMA_URL is configured
  if (!chroma) {
    return { chunks: [], averageDistance: 1.0 };
  }

  try {
    const collection = await chroma.getCollection({ name: 'pitchvane_knowledge' });
    const results = await collection.query({
      queryTexts: [query],
      nResults: topK,
      where: category ? { category: { $eq: category } } : undefined,
    });

    const docs = results?.documents?.[0];
    if (!Array.isArray(docs) || docs.length === 0) {
      return { chunks: [], averageDistance: 1.0 };
    }

    const ids = results?.ids?.[0] || [];
    const metas = results?.metadatas?.[0] || [];
    const dists = results?.distances?.[0] || [];

    // Drop low-relevance chunks so unrelated startups/benchmarks never bleed into agent prompts
    const chunks = docs
      .map((doc, idx) => ({
        id: ids[idx] ?? `chunk_${idx}`,
        text: doc,
        metadata: metas[idx] ?? {},
        distance: typeof dists[idx] === 'number' ? dists[idx] : 0.5,
      }))
      .filter((c) => typeof c.text === 'string' && c.text.trim().length > 0 && c.distance <= MAX_RELEVANT_DISTANCE);

    if (chunks.length === 0) {
      return { chunks: [], averageDistance: 1.0 };
    }

    const avgDist =
      chunks.reduce((acc, c) => acc + c.distance, 0) / chunks.length;

    return { chunks, averageDistance: avgDist };
  } catch (error) {
    // Return empty array gracefully if Chroma is offline, enabling Tavily fallback
    return { chunks: [], averageDistance: 1.0, error: error.message };
  }
}