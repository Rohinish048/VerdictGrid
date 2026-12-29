import { ChromaClient } from 'chromadb';

const chroma = new ChromaClient({
  path: process.env.CHROMA_URL || 'http://localhost:8000',
});

export async function retrieveChunks(query, category, topK = 3) {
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

    const chunks = docs.map((doc, idx) => ({
      id: ids[idx] ?? `chunk_${idx}`,
      text: doc,
      metadata: metas[idx] ?? {},
      distance: typeof dists[idx] === 'number' ? dists[idx] : 0.5,
    }));

    const avgDist =
      chunks.reduce((acc, c) => acc + (c.distance ?? 0.5), 0) / chunks.length;

    return { chunks, averageDistance: avgDist };
  } catch (error) {
    // Return empty array gracefully if Chroma is offline, enabling fallback
    return { chunks: [], averageDistance: 1.0, error: error.message };
  }
}