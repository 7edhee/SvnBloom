import { GoogleGenAI } from '@google/genai';
import { LANGUAGES_120 } from '../data/languages.js';

const translationCache = new Map();
const MAX_CACHE_ENTRIES = 60;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.'),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function createTranslationInteraction(ai, prompt) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction:
          'You are an expert multilingual translator. Always output valid JSON matching the requested schema with natural, idiomatic native-script translations for all 120 languages.',
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                index: { type: 'integer' },
                language: { type: 'string' },
                phrase: { type: 'string' },
              },
              required: ['index', 'language', 'phrase'],
            },
          },
        },
      });
    } catch (err) {
      lastError = err;
      const status = Number(err?.status || err?.statusCode || 0);
      const isRetryable = status === 429 || status >= 500 || status === 0;
      if (!isRetryable || attempt === 2) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

export async function translatePhraseTo120Languages(rawPhrase) {
  const phrase = String(rawPhrase || '').trim().slice(0, 160);
  if (!phrase) {
    throw Object.assign(new Error('Sentence or phrase is required.'), { statusCode: 400 });
  }

  if (phrase.toLowerCase() === 'i love you') {
    return LANGUAGES_120.map((entry) => ({ ...entry }));
  }

  const cacheKey = phrase.toLowerCase();
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const ai = getAiClient();
  const languageNames = LANGUAGES_120.map((l) => `${l.index}. ${l.language}`).join('\n');

  const prompt = [
    `Translate the following text naturally and accurately into each of the 120 languages listed below, using each language's native script.`,
    `Text to translate: ${JSON.stringify(phrase)}`,
    `Keep each translation concise and natural, matching the tone and punctuation of the original text.`,
    `Return a JSON array of exactly 120 objects in the exact same order, each with "index" (1 to 120), "language", and "phrase".`,
    ``,
    `Languages:`,
    languageNames,
  ].join('\n');

  const interaction = await createTranslationInteraction(ai, prompt);

  let rawJson = interaction.output_text?.trim();
  if (!rawJson) {
    throw Object.assign(new Error('Empty response from translation service.'), {
      statusCode: 502,
    });
  }

  rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw Object.assign(new Error('Failed to parse translation JSON output.'), {
      statusCode: 502,
    });
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw Object.assign(new Error('Translation output was not an array.'), {
      statusCode: 502,
    });
  }

  const byIndex = new Map();
  const byName = new Map();
  for (const item of parsed) {
    if (typeof item.phrase === 'string' && item.phrase.trim()) {
      if (typeof item.index === 'number') {
        byIndex.set(item.index, item.phrase.trim());
      }
      if (typeof item.language === 'string') {
        byName.set(item.language.trim().toLowerCase(), item.phrase.trim());
      }
    }
  }

  const normalized = LANGUAGES_120.map((entry) => {
    const translated =
      byIndex.get(entry.index) ??
      byName.get(entry.language.toLowerCase()) ??
      phrase;
    return {
      index: entry.index,
      language: entry.language,
      phrase: translated,
    };
  });

  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    if (oldestKey) translationCache.delete(oldestKey);
  }
  translationCache.set(cacheKey, normalized);

  return normalized;
}
