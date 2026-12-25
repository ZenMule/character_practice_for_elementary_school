import { CharacterJson } from 'hanzi-writer';

const charCache = new Map<string, CharacterJson>();

/**
 * Loads Hanzi stroke order data local-first from our Vite /hanzi-data middleware
 * (backed by `hanzi-writer-data`), falling back to jsDelivr CDN if hosted statically.
 */
export async function loadHanziCharData(char: string): Promise<CharacterJson> {
  const cached = charCache.get(char);
  if (cached) return cached;

  const encoded = encodeURIComponent(char);
  const baseUrl = import.meta.env.BASE_URL || './';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const endpoints = [
    `${normalizedBase}hanzi-data/${encoded}.json`,
    `https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encoded}.json`,
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json') || url.includes('jsdelivr')) {
          const data = (await res.json()) as CharacterJson;
          if (data && Array.isArray(data.strokes)) {
            charCache.set(char, data);
            return data;
          }
        }
      }
    } catch {
      // Try next endpoint
    }
  }

  throw new Error(`Could not load stroke data for ${char}`);
}
