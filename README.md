# Typographic 3D Flower

An interactive 3D Three.js botanical sculpture crafted from **25,000 phrase instances across 120 world languages** on a pure `#000000` canvas. Built entirely in **JavaScript/JSX** with React 19, Three.js, Vite, Tailwind CSS, and Express.

Customize the flower species, sentence, petal colors, typography, and bloom openness, then share it as a serverless personalized gift link with an animated unboxing reveal.

---

## Features

- **6 Procedural 3D Flower Models** (`src/three/flowerBuilder.js`):
  - **Rose**, **Lotus**, **Tulip**, **Sakura**, **Sunflower**, and **Bouquet**
  - Assembled from `25,000` instanced text phrases spanning `120` languages (`src/data/languages.js`)
- **Click-Any-Word Language Inspector**:
  - Click any phrase directly on the 3D flower to spotlight that language, inspect its native script, and locate it inside the 120-language code window
- **Live 120-Language Auto-Translation**:
  - Enter any custom sentence via the **Text** button (or inside the **Share Gift** modal) to translate it into all 120 languages and re-sculpt the flower
  - Primary keyless client translation via Google Translate's `gtx` endpoint with automatic chunk splitting (`< 4,000` chars) and rate-limit (`429`) detection
  - Automatic server fallback to `POST /api/translate` (Gemini via `@google/genai`) when the keyless endpoint is blocked or rate-limited
- **Style Studio** (`src/components/StyleStudioBar.jsx`):
  - 4 curated palettes (**2am Rose**, **Crimson Velvet**, **Moonlight Ivory**, **Golden Hour**) plus a custom hex petal color picker (`deriveCustomPalette`)
  - 4 3D font families (**Modern Sans**, **Editorial Serif**, **Handwritten**, **Code Mono**) rendered into a 2D texture atlas (`4096×4096` or `2048×2048`)
  - Adjustable bloom openness slider
- **Serverless Personalized Gift Links & Unboxing** (`src/utils/giftLink.js`, `src/components/GiftUnboxingOverlay.jsx`):
  - Encodes recipient name, sender name, dedication note, species, palette/custom hex, font, bloom, phrase, and translations directly into the URL (`?gift=...`) using UTF-8 safe Base64URL with automatic gzip compression (`CompressionStream`) for larger payloads
  - No database required — recipients automatically see an unboxing reveal screen and gracefully fall back with a warning banner if a link is damaged or tampered with
  - Supports legacy query parameters (`f`, `p`, `c`, `fn`, `b`, `m`, `to`, `from`, `n`, and `#g=`)
- **Camera, Audio & Export**:
  - Orbit controls with camera presets (**Full Bloom**, **Macro Petal**, **Side Profile**, and **Overhead** defined in `CAMERA_PRESETS`)
  - Optional procedural Web Audio ambient chimes (`src/audio/ambientChimes.js`), muted until toggled on
  - Auto-collapsing 120-language code window after assembly completes (pins open when interacted with)
  - High-resolution PNG snapshot download
  - Press **`H`** to toggle Zen/Cinema mode (hide/show controls)

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, Three.js, Lucide React
- **Backend / API:** Node.js, Express 4, `@google/genai`, `dotenv`
- **Language:** Pure JavaScript (`.js` / `.jsx`) — no TypeScript
- **Syntax Checking:** `esbuild`

---

## Project Structure

```text
.
├── api/
│   └── translate.js                 # Vercel serverless handler for POST /api/translate
├── public/                          # Static assets
├── src/
│   ├── audio/
│   │   └── ambientChimes.js         # Procedural Web Audio chime engine
│   ├── components/
│   │   ├── FlowerCanvas.jsx         # Three.js scene, camera presets, raycasting, snapshot
│   │   ├── GiftShareModal.jsx       # Gift personalization & share link generator modal
│   │   ├── GiftUnboxingOverlay.jsx  # Recipient gift reveal screen
│   │   ├── LanguageCodeWindow.jsx   # Collapsible 120-language code inspector
│   │   ├── StyleStudioBar.jsx       # Palettes, custom hex picker, fonts & bloom slider
│   │   └── TextChangerBar.jsx       # Live sentence changer & 120-language translator UI
│   ├── data/
│   │   └── languages.js             # 120 world languages, ISO/gtx codes & TOTAL_PHRASE_INSTANCES
│   ├── server/
│   │   └── translateService.js      # Server-side Gemini 120-language translation service
│   ├── three/
│   │   ├── flowerBuilder.js         # Procedural geometry builders for all 6 species
│   │   ├── flowerShader.js          # Palettes, custom color derivation & shader logic
│   │   └── textAtlas.js             # Dynamic multi-font canvas texture atlas generator
│   ├── utils/
│   │   ├── giftLink.js              # UTF-8 Base64URL / gzip ?gift= link encoder & decoder
│   │   └── translateClient.js       # Chunked Google Translate gtx client + /api/translate fallback
│   ├── App.jsx                      # Main app state, HUD, controls dock & gift loader
│   ├── index.css                    # Tailwind CSS entry & global styles
│   └── main.jsx                     # React root mount
├── .env.example                     # Environment variable template
├── index.html                       # HTML entry point
├── package.json                     # Scripts & dependencies
├── server.js                        # Express server + Vite dev middleware + /api routes
├── vercel.json                      # Vercel SPA & API deployment configuration
└── vite.config.js                   # Vite configuration
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables (optional, for server-side fallback)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables the `POST /api/translate` Gemini fallback when the keyless Google Translate `gtx` endpoint is rate-limited or unavailable. |
| `APP_URL` | Optional | Public URL where the app is hosted. |
| `PORT` | Optional | Server port (defaults to `3000`). |

### 3. Run the development server

```bash
npm run dev
```

Starts Express (`server.js`) with Vite middleware at `http://localhost:3000`.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Runs `node server.js` with Vite middleware in development mode |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm start` | Serves `dist/` and `/api/*` routes in production via `node server.js` |
| `npm run preview` | Previews the static `dist/` build via Vite |
| `npm run lint` | Runs an `esbuild` syntax check across all `.js` and `.jsx` files |
| `npm run clean` | Removes the `dist/` directory |

---

## API Endpoints

When running via `server.js` (or Vercel with `api/translate.js`):

- **`GET /api/health`** — Returns `{ "ok": true }`.
- **`POST /api/translate`** — Accepts `{ "phrase": "..." }` (max `16kb` body on Express) and returns `{ "phrase": "...", "translations": [{ "index", "language", "phrase" }, ...] }` across all 120 languages using `gemini-4-hydrogen` with in-memory caching (up to 60 entries).

---

## Translation & Gift Link Details

### Translation Flow (`src/utils/translateClient.js`)
1. Exact `"I love you"` returns the built-in 120-language dataset immediately.
2. Previously translated phrases are served from an in-memory `Map` cache on the client.
3. Otherwise, `translateSentenceTo120` sends requests to `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={code}&dt=t&q={encodedText}` with a concurrency pool of 10 workers.
   - `splitTextIntoChunks` splits long strings under `4,000` characters (`maxChars = 3800`) at newline, sentence, or space boundaries and rejoins translated chunks in order.
   - Responses are parsed safely with `data[0].map((part) => (Array.isArray(part) ? part[0] ?? '' : '')).join('')`.
4. If the keyless endpoint fails or returns HTTP `429`, it automatically falls back to `POST /api/translate`.

### Gift Link Format (`src/utils/giftLink.js`)
- `encodeGiftData(giftData)` / `decodeGiftData(encodedString)` convert JSON gift objects to/from UTF-8 safe Base64URL (preserving emojis and international scripts).
- Payloads `>= 700` characters are compressed with browser `CompressionStream('gzip')` and prefixed with `z.` when smaller than plain Base64URL.
- `parseGiftFromUrl()` validates species, font, palette/hex, and payload length (`<= 24,000` chars) on page load and shows a dismissible warning banner if corrupted.

---

## Deployment

### Node.js / Express
```bash
npm run build
NODE_ENV=production npm start
```

### Vercel
This repository includes `vercel.json` and `api/translate.js`:
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Rewrites:** Routes non-`/api/*` requests to `/index.html` while keeping `POST /api/translate` active as a serverless function
- Add `GEMINI_API_KEY` in your Vercel project environment variables if you want the server-side translation fallback enabled.
