import { LANGUAGES_120 } from '../data/languages.js';

const VALID_SPECIES = new Set(['rose', 'lotus', 'tulip', 'cherry', 'sunflower', 'bouquet']);
const VALID_FONTS = new Set(['sans', 'serif', 'script', 'mono']);
const MAX_GIFT_PARAM_LENGTH = 24000;

/**
 * Convert Uint8Array bytes into a URL-safe Base64 string (- and _, no padding).
 */
function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Convert a URL-safe Base64 string back into Uint8Array bytes.
 * Throws if the string contains invalid Base64 characters.
 */
function base64UrlToBytes(encoded) {
  if (typeof encoded !== 'string' || !encoded || !/^[A-Za-z0-9\-_]+$/.test(encoded)) {
    throw new Error('Invalid URL-safe Base64 payload.');
  }
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '==='.slice((base64.length + 3) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * 1. Convert a gift data object to JSON and encode it into a UTF-8 safe,
 * URL-safe Base64 string (preserving emojis and international characters).
 */
export function encodeGiftData(giftData) {
  const json = JSON.stringify(giftData);
  const utf8Bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(utf8Bytes);
}

/**
 * Decode a UTF-8 safe, URL-safe Base64 string back into the gift JSON object.
 * Throws on malformed input.
 */
export function decodeGiftData(encodedString) {
  const bytes = base64UrlToBytes(encodedString);
  const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gift payload must be a JSON object.');
  }
  return parsed;
}

async function gzipEncodeBase64Url(giftData) {
  const plainEncoded = encodeGiftData(giftData);
  if (typeof CompressionStream === 'undefined' || plainEncoded.length < 700) {
    return plainEncoded;
  }
  try {
    const json = JSON.stringify(giftData);
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
    const compressedBuf = await new Response(stream).arrayBuffer();
    const compressedEncoded = `z.${bytesToBase64Url(new Uint8Array(compressedBuf))}`;
    return compressedEncoded.length < plainEncoded.length ? compressedEncoded : plainEncoded;
  } catch {
    return plainEncoded;
  }
}

async function decodeAnyGiftPayload(rawParam) {
  if (typeof rawParam !== 'string' || !rawParam.trim() || rawParam.length > MAX_GIFT_PARAM_LENGTH) {
    throw new Error('Gift link parameter is empty or exceeds maximum length.');
  }

  const trimmed = rawParam.trim();
  if (trimmed.startsWith('z.')) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Compressed gift links require DecompressionStream support.');
    }
    const bytes = base64UrlToBytes(trimmed.slice(2));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const json = await new Response(stream).text();
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Gift payload must be a JSON object.');
    }
    return parsed;
  }

  return decodeGiftData(trimmed);
}

function sanitizeGiftObject(raw) {
  const species = VALID_SPECIES.has(raw.species) ? raw.species : undefined;
  const paletteId = typeof raw.paletteId === 'string' ? raw.paletteId.slice(0, 32) : undefined;
  const customHex =
    typeof raw.customHex === 'string' && /^#?[0-9a-fA-F]{6}$/.test(raw.customHex.trim())
      ? `#${raw.customHex.trim().replace('#', '').toLowerCase()}`
      : undefined;
  const fontId = VALID_FONTS.has(raw.fontId) ? raw.fontId : undefined;
  const parsedBloom =
    typeof raw.bloom === 'number' && Number.isFinite(raw.bloom)
      ? Math.min(1, Math.max(0, raw.bloom))
      : undefined;

  const phrase =
    typeof raw.phrase === 'string' && raw.phrase.trim()
      ? raw.phrase.trim().slice(0, 160)
      : undefined;
  const to = typeof raw.to === 'string' ? raw.to.trim().slice(0, 64) : undefined;
  const from = typeof raw.from === 'string' ? raw.from.trim().slice(0, 64) : undefined;
  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 200) : undefined;

  let entries;
  if (Array.isArray(raw.translations) && raw.translations.length === 120) {
    entries = LANGUAGES_120.map((item, idx) => ({
      ...item,
      phrase:
        typeof raw.translations[idx] === 'string' && raw.translations[idx].trim()
          ? raw.translations[idx].trim().slice(0, 160)
          : item.phrase,
    }));
  }

  const hasKnownContent = Boolean(
    species || paletteId || customHex || fontId || parsedBloom !== undefined || phrase || to || from || note || entries
  );
  if (!hasKnownContent) {
    throw new Error('Gift payload did not contain any valid gift settings.');
  }

  return {
    hasGiftParams: true,
    species,
    paletteId,
    customHex,
    fontId,
    bloom: parsedBloom,
    phrase,
    to,
    from,
    note,
    entries,
  };
}

function buildCompactGiftPayload(payload) {
  const cleanPhrase = String(payload.phrase || '').trim();
  const giftObject = {
    v: 1,
    species: payload.species || 'rose',
    paletteId: payload.paletteId || '2am-rose',
    bloom: Number((payload.bloom ?? 0.5).toFixed(2)),
  };

  if (payload.paletteId === 'custom' && payload.customHex) {
    giftObject.customHex = payload.customHex;
  }
  if (payload.fontId && payload.fontId !== 'sans') {
    giftObject.fontId = payload.fontId;
  }
  if (cleanPhrase && cleanPhrase.toLowerCase() !== 'i love you') {
    giftObject.phrase = cleanPhrase;
    if (Array.isArray(payload.translations) && payload.translations.length === 120) {
      giftObject.translations = payload.translations;
    }
  }
  if (payload.to?.trim()) giftObject.to = payload.to.trim();
  if (payload.from?.trim()) giftObject.from = payload.from.trim();
  if (payload.note?.trim()) giftObject.note = payload.note.trim();

  return giftObject;
}

export function isAiStudioPreviewHost(hostname = '') {
  return /^ais-(dev|pre)-/i.test(hostname) || /aistudio\.google\.com/i.test(hostname);
}

/**
 * 2. Generate a shareable URL by appending ?gift=<encoded> to
 * window.location.origin + window.location.pathname on deployed domains
 * (avoiding Google AI Studio preview hostnames).
 */
export async function generateGiftShareLink(giftData) {
  const compact = buildCompactGiftPayload(giftData);
  const encoded = await gzipEncodeBase64Url(compact);
  const params = new URLSearchParams();
  params.set('gift', encoded);

  const isPreview = isAiStudioPreviewHost(window.location.hostname);
  const basePath = isPreview
    ? window.location.pathname
    : `${window.location.origin}${window.location.pathname}`;
  return `${basePath}?${params.toString()}`;
}

/**
 * Generate the shareable link and copy it to the user's clipboard.
 */
export async function copyGiftShareLink(giftData) {
  const url = await generateGiftShareLink(giftData);
  let copied = false;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied && typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      copied = document.execCommand('copy');
      document.body.removeChild(textarea);
    } catch {
      copied = false;
    }
  }

  return { url, copied };
}

export async function buildGiftShareUrl(payload) {
  return generateGiftShareLink(payload);
}

/**
 * 3. On page load, inspect ?gift= (or legacy parameters), decode safely,
 * and recover gracefully if the URL payload was corrupted or tampered with.
 */
export async function parseGiftFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const giftParam = params.get('gift');

  if (giftParam !== null) {
    try {
      const rawObj = await decodeAnyGiftPayload(giftParam);
      return sanitizeGiftObject(rawObj);
    } catch {
      return {
        hasGiftParams: false,
        isCorrupted: true,
        error: 'This gift link appears damaged or tampered with. Showing the default flower instead.',
      };
    }
  }

  // Backward compatibility for earlier multi-parameter links (?f=...&p=...#g=...)
  const f = params.get('f');
  const p = params.get('p');
  const c = params.get('c');
  const fn = params.get('fn');
  const b = params.get('b');
  const m = params.get('m');
  const to = params.get('to');
  const from = params.get('from');
  const n = params.get('n');

  const hasLegacyParams = Boolean(
    f || p || c || fn || b || m || to || from || n || window.location.hash.startsWith('#g=')
  );
  if (!hasLegacyParams) {
    return { hasGiftParams: false };
  }

  let legacyTranslations;
  const hash = window.location.hash;
  if (hash.startsWith('#g=')) {
    try {
      if (typeof DecompressionStream !== 'undefined') {
        const bytes = base64UrlToBytes(hash.slice(3));
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        const decompressed = await new Response(stream).text();
        const phrases = JSON.parse(decompressed);
        if (Array.isArray(phrases) && phrases.length === 120) {
          legacyTranslations = phrases;
        }
      }
    } catch {
      // Ignore malformed legacy hash and still load remaining valid params
    }
  }

  try {
    return sanitizeGiftObject({
      species: f,
      paletteId: p,
      customHex: c,
      fontId: fn,
      bloom: b !== null && !Number.isNaN(parseFloat(b)) ? parseFloat(b) : undefined,
      phrase: m,
      to,
      from,
      note: n,
      translations: legacyTranslations,
    });
  } catch {
    return {
      hasGiftParams: false,
      isCorrupted: true,
      error: 'This gift link appears damaged or tampered with. Showing the default flower instead.',
    };
  }
}
