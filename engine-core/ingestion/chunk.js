export function chunkText(text, maxChars = 1200, overlap = 150) {
  const chunks = [];
  if (!text || typeof text !== 'string') return chunks;

  const cleanText = text.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
  if (cleanText.length === 0) return chunks;

  const safeMax = Math.max(100, maxChars);
  const safeOverlap = Math.max(0, Math.min(overlap, Math.floor(safeMax / 2)));
  let start = 0;

  while (start < cleanText.length) {
    let end = start + safeMax;

    if (end >= cleanText.length) {
      const tail = cleanText.slice(start).trim();
      if (tail.length > 0) chunks.push(tail);
      break;
    }

    const sentenceIndex = cleanText.lastIndexOf('. ', end);
    if (sentenceIndex > start) {
      end = sentenceIndex + 1;
    } else {
      const spaceIndex = cleanText.lastIndexOf(' ', end);
      if (spaceIndex > start) {
        end = spaceIndex;
      }
    }

    const chunk = cleanText.slice(start, end).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    const nextStart = end - safeOverlap;
    start = nextStart > start ? nextStart : end;
  }

  return chunks;
}