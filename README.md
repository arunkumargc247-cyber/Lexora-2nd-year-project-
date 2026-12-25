# LEXORA

An offline-first local reading and vocabulary companion for **TXT**, **PDF**, and **EPUB** books, built with React, TypeScript, Vite, and Tailwind CSS.

## Features

- **Local Library (`IndexedDB`)**: Import `.pdf`, `.epub`, and `.txt` files (up to 50 MB) via file picker or drag-and-drop with empty-file rejection and SHA-256 duplicate detection. Includes a built-in public-domain sample short story (*The Story of an Hour* by Kate Chopin).
- **TXT Reader**: Georgia typography, dark/sepia/light reading themes, adjustable font size and line height, and automatic scroll/progress restoration.
- **PDF Reader (`pdfjs-dist`)**: Page-by-page canvas rendering with HiDPI (`devicePixelRatio`) support, aligned selectable text layer, page input (`n / total`), zoom controls, fit-to-width, and saved page/zoom per book. Detects password-protected, corrupted, and image-only (scanned) PDFs.
- **EPUB Reader (`epubjs`)**: Paginated reading flow, Table of Contents drawer with active chapter highlighting, keyboard arrow and mobile swipe navigation, iframe theme & font-size injection, cached `locations` in IndexedDB, CFI position restoration, and friendly errors for corrupted or DRM-protected files.
- **Word Lookup & Pronunciation**: Select 1–3 words in any TXT, PDF, or EPUB book to view definitions, phonetics, examples, synonyms, antonyms, and the containing sentence (*"In this sentence"*). Plays dictionary audio when available or falls back to browser `speechSynthesis` with configurable auto-play, speech rate, and voice.
- **Multi-Language Translation**: Translate the selected word and its first English definition into Kannada, Hindi, Tamil, Telugu, Malayalam, Spanish, French, German, or Japanese via MyMemory, with memory + `localStorage` caching, in-flight deduplication, request cancellation, and retry handling.
- **Vocabulary Vault & Flashcards**: Save words with context, translations, book location, and personal notes. Search (debounced), filter by source book/language/review status, sort, edit notes, delete with confirmation, export/import JSON backups, and practice with flashcard review (`All`, `Learning`, `New`).
- **Reading Stats & Streak Engine**: Tracks active reading time (only while visible and active within 60s), daily/weekly SVG reading charts, distinct words looked up, daily goals (`5` reading minutes or `5` distinct words), automatic 1-day streak freezes, and optional in-app midnight reminders.

## Tech Stack

- **UI & Routing**: React 19, TypeScript, React Router (`react-router-dom`), Tailwind CSS v4, `lucide-react`
- **Storage**: IndexedDB via `localforage`, `localStorage` for user preferences & translation cache
- **Document Engines**: `pdfjs-dist` (PDF), `epubjs` (EPUB)
- **Tooling & Testing**: Vite 8, Vitest, `oxlint`

## Setup

```bash
git clone https://github.com/YOUR-USERNAME/lexora.git
cd lexora
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser.

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle into `dist/` |
| `npm run lint` | Run `oxlint` across the codebase |
| `npm test` | Run Vitest unit tests (`vitest run`) |
| `npm run preview` | Preview the production `dist/` build locally |

## Usage

1. Go to **Library** (`/library`) to open the sample story or upload your own `.txt`, `.pdf`, or `.epub` books.
2. Open any book to read, customize theme/font controls, and track progress automatically.
3. Highlight a word (up to 3 words) inside the book to look up its English meaning, hear pronunciation, translate it, and save it to your **Vocabulary Vault** (`/vault`).
4. Review saved words with flashcards in `/vault`, inspect charts and counts in **Stats** (`/stats`), and configure defaults or export/import JSON backups in **Settings** (`/settings`).

## Privacy & External APIs

- Your uploaded books, reading progress, personal notes, vocabulary vault, reading stats, and streak history stay **locally on your device** in IndexedDB and `localStorage`. LEXORA has no backend server or user accounts.
- When you look up a word, the selected word is sent to **dictionaryapi.dev** (`https://api.dictionaryapi.dev`).
- When translation is enabled (any non-English target language), the selected word and its first English definition are sent to **MyMemory** (`https://api.mymemory.translated.net`).

## Known Limitations

- **DRM / Encrypted Files**: Password-protected PDFs and DRM-protected EPUBs cannot be opened.
- **Scanned PDFs**: Image-only PDFs without an embedded text layer cannot provide selectable words for lookup (a notice banner is shown).
- **MyMemory Free Tier**: MyMemory enforces an unauthenticated daily request limit (`429`); cached translations continue to work offline.
- **Browser Storage**: Data is stored per browser profile on your device. Clearing browser site data deletes books and saved vocabulary unless exported via Settings.
- **Single-Chunk Bundle Size**: `pdfjs-dist` and `epubjs` are bundled with the app, so Vite warns about chunks larger than 500 kB during build.

## Deployment

LEXORA is a static Single-Page Application (SPA):

1. Build the production bundle:
   ```bash
   npm run build
   ```
2. Deploy the generated `dist/` directory to any static host (Vercel, Netlify, Cloudflare Pages, or GitHub Pages).
3. Configure SPA fallback rewrites so client routes (`/library`, `/vault`, `/stats`, `/settings`, `/read/:id`) serve `index.html`.
