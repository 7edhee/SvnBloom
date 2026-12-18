import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { translatePhraseTo120Languages } from './src/server/translateService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/translate', async (req, res) => {
    try {
      const phrase = typeof req.body?.phrase === 'string' ? req.body.phrase : '';
      if (!phrase.trim()) {
        return res.status(400).json({ error: 'Please enter a phrase to translate.' });
      }
      const translations = await translatePhraseTo120Languages(phrase);
      return res.json({ phrase: phrase.trim(), translations });
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number(err.statusCode)
          : 500;
      const message =
        err instanceof Error ? err.message : 'Translation request failed.';
      console.error('[/api/translate error]', err);
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
