import { LANGUAGES_120 } from '../data/languages.js';

const clientCache = new Map();
const MAX_CHUNK_CHARS = 3800;

/**
 * Split long text into ordered chunks strictly under 4,000 characters,
 * preferring sentence or word boundaries when possible.
 */
export function splitTextIntoChunks(text, maxChars = MAX_CHUNK_CHARS) {
  const input = String(text || '');
  if (input.length <= maxChars) return [input];

  const chunks = [];
  let start = 0;

  while (start < input.length) {
    if (input.length - start <= maxChars) {
      chunks.push(input.slice(start));
      break;
    }

    let end = start + maxChars;
    const slice = input.slice(start, end);
    const lastBreak = Math.max(
      slice.lastIndexOf('\n'),
      slice.lastIndexOf('. '),
      slice.lastIndexOf(' ')
    );

    if (lastBreak > maxChars * 0.5) {
      end = start + lastBreak + 1;
    }

    chunks.push(input.slice(start, end));
    start = end;
  }

  return chunks;
}

/**
 * Translate text between any source (default "auto") and target language
 * using the free, keyless Google Translate gtx endpoint.
 */
export async function translateWithGoogleGtx(
  text,
  sourceLang = 'auto',
  targetLang = 'en',
  signal
) {
  const sl = sourceLang && sourceLang !== 'auto-detect' ? sourceLang : 'auto';
  const tl = targetLang || 'en';
  const chunks = splitTextIntoChunks(text, MAX_CHUNK_CHARS);
  const translatedParts = [];

  for (const chunk of chunks) {
    if (!chunk.trim()) {
      translatedParts.push(chunk);
      continue;
    }

    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx` +
      `&sl=${encodeURIComponent(sl)}` +
      `&tl=${encodeURIComponent(tl)}` +
      `&dt=t&q=${encodeURIComponent(chunk)}`;

    const res = await fetch(url, { signal });
    if (res.status === 429) {
      throw Object.assign(
        new Error('Translation rate limit reached. Please wait a moment and try again.'),
        { status: 429 }
      );
    }
    if (!res.ok) {
      throw Object.assign(
        new Error(`Translation request failed (${res.status}).`),
        { status: res.status }
      );
    }

    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) {
      throw new Error('Unexpected translation response format.');
    }

    const joined = data[0].map((part) => (Array.isArray(part) ? part[0] ?? '' : '')).join('');
    translatedParts.push(joined);
  }

  return translatedParts.join('');
}

async function translate120ViaGoogleGtx(clean, signal) {
  const results = new Array(LANGUAGES_120.length);
  const concurrency = 10;
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < LANGUAGES_120.length) {
      const idx = nextIdx++;
      const entry = LANGUAGES_120[idx];
      try {
        const translated = await translateWithGoogleGtx(clean, 'auto', entry.code, signal);
        results[idx] = {
          index: entry.index,
          language: entry.language,
          phrase: translated.trim() || clean,
        };
      } catch (err) {
        if (err?.name === 'AbortError' || err?.status === 429) {
          throw err;
        }
        results[idx] = {
          index: entry.index,
          language: entry.language,
          phrase: clean,
        };
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}

export async function translateSentenceTo120(rawPhrase, signal) {
  const clean = String(rawPhrase || '').trim().slice(0, 160);
  if (!clean) {
    throw new Error('Please enter a sentence or phrase.');
  }

  if (clean.toLowerCase() === 'i love you') {
    return {
      phrase: 'I love you',
      entries: LANGUAGES_120.map((entry) => ({ ...entry })),
    };
  }

  const cacheKey = clean.toLowerCase();
  if (clientCache.has(cacheKey)) {
    return {
      phrase: clean,
      entries: clientCache.get(cacheKey),
    };
  }

  // Try keyless Google Translate gtx first; fall back to /api/translate if rate-limited/blocked
  try {
    const entries = await translate120ViaGoogleGtx(clean, signal);
    clientCache.set(cacheKey, entries);
    return { phrase: clean, entries };
  } catch (gtxErr) {
    if (gtxErr?.name === 'AbortError') throw gtxErr;

    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phrase: clean }),
      signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(data.translations)) {
      throw new Error(
        gtxErr?.message || data?.error || 'Could not translate sentence into 120 languages.'
      );
    }

    clientCache.set(cacheKey, data.translations);
    return {
      phrase: clean,
      entries: data.translations,
    };
  }
}
