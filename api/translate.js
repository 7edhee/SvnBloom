import { translatePhraseTo120Languages } from '../src/server/translateService.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const parsedBody =
      typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const phrase = typeof parsedBody.phrase === 'string' ? parsedBody.phrase : '';

    if (!phrase.trim()) {
      return res.status(400).json({ error: 'Please enter a phrase to translate.' });
    }

    const translations = await translatePhraseTo120Languages(phrase);
    return res.status(200).json({ phrase: phrase.trim(), translations });
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number(err.statusCode)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Translation request failed.';
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      error: message,
    });
  }
}
