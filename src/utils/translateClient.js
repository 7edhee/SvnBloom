import { LANGUAGES_120 } from '../data/languages.js';

const clientCache = new Map();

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

  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phrase: clean }),
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(data.translations)) {
    throw new Error(data?.error || 'Could not translate sentence into 120 languages.');
  }

  clientCache.set(cacheKey, data.translations);
  return {
    phrase: clean,
    entries: data.translations,
  };
}
