import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json']);

export async function loadSeedDocs() {
  const dataDir = path.join(__dirname, 'data');
  const documents = [];

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
    console.warn(`[loadSeedDocs] Created empty directory: ${dataDir}. Add .txt or .md benchmark files to ingest.`);
    return documents;
  }

  const files = fs.readdirSync(dataDir);
  for (const file of files) {
    if (file.startsWith('.')) continue;

    const ext = path.extname(file).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) continue;

    const filePath = path.join(dataDir, file);
    if (!fs.statSync(filePath).isFile()) continue;

    const content = fs.readFileSync(filePath, 'utf-8').trim();
    if (!content) continue;

    const lower = file.toLowerCase();
    let category = 'general';
    if (lower.includes('market')) category = 'market';
    else if (lower.includes('competitor') || lower.includes('comp')) category = 'competitor';
    else if (lower.includes('financial') || lower.includes('fin')) category = 'financial';
    else if (lower.includes('risk')) category = 'risk';

    documents.push({
      source: file,
      category,
      content,
    });
  }

  return documents;
}