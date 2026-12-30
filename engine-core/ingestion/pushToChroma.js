import 'dotenv/config';
import { ChromaClient } from 'chromadb';
import { loadSeedDocs } from './loadDocs.js';
import { chunkText } from './chunk.js';

const chroma = new ChromaClient({
  path: process.env.CHROMA_URL || 'http://localhost:8000',
});

export async function pushSeedData() {
  console.log('--- Initializing Chroma Vector Store Ingestion ---');
  try {
    const collection = await chroma.getOrCreateCollection({
      name: 'pitchvane_knowledge',
    });

    const docs = await loadSeedDocs();
    if (docs.length === 0) {
      console.warn('⚠️  No seed documents found in data/ — skipping ingestion.');
      return;
    }

    let totalChunks = 0;

    for (const doc of docs) {
      const chunks = chunkText(doc.content);
      const safeSource = doc.source.replace(/[^a-zA-Z0-9_-]/g, '_');
      const ids = [];
      const documents = [];
      const metadatas = [];

      chunks.forEach((chunk, index) => {
        // Deterministic IDs + upsert prevent duplicate chunk bloat across re-runs
        const chunkId = `chunk_${doc.category}_${safeSource}_${index}`;
        ids.push(chunkId);
        documents.push(chunk);
        metadatas.push({
          source: doc.source,
          category: doc.category,
          chunkIndex: index,
        });
      });

      if (ids.length > 0) {
        await collection.upsert({
          ids,
          documents,
          metadatas,
        });
        totalChunks += ids.length;
        console.log(`✓ Upserted ${ids.length} chunks for source: ${doc.source} (${doc.category})`);
      }
    }

    console.log(`✅ Ingestion Complete! Total Chunks Upserted: ${totalChunks}`);
  } catch (error) {
    console.error('❌ Chroma Ingestion Error:', error);
  }
}

// Execute if run directly
if (process.argv[1]?.endsWith('pushToChroma.js')) {
  pushSeedData();
}