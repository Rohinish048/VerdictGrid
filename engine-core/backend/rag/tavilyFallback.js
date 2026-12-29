import dotenv from 'dotenv';
dotenv.config();

const TAVILY_TIMEOUT_MS = 15000;

export async function searchTavilyFallback(query, maxResults = 3) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey || apiKey === 'your_key_here') {
    console.warn('[Tavily Fallback] TAVILY_API_KEY not configured — skipping live web search.');
    return [];
  }

  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: 'basic',
        max_results: maxResults,
      }),
      signal: AbortSignal.timeout(TAVILY_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Tavily HTTP error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return (data.results || [])
      .filter((item) => item && (item.content || item.title))
      .map((item, idx) => ({
        id: `tavily_${Date.now()}_${idx}`,
        title: item.title || '',
        text: item.title ? `${item.title}: ${item.content || ''}` : (item.content || ''),
        source: item.url || '',
      }));
  } catch (err) {
    console.error('Tavily Search Error:', err.message);
    return [];
  }
}