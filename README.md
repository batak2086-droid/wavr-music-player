# wavr — Full-Length Indian & Global Music Web Player

A sleek dark-glass music streaming web player (inspired by `wavr` & Spotify) built with **React + Vite**, featuring **full-length Indian & global song playback** (no 30-second previews), synced lyrics, custom playlists, and a mobile-first 5-orb glass navigation dock.

## Features
- **Full-Length Streaming (Zero API Keys Required):**
  - **JioSaavn Public API** (`saavn.sumit.co` with automatic failover mirror `jiosavan-api-with-playlist.vercel.app`) — Bollywood, Hindi, Punjabi, Tamil, Telugu, Marathi & Desi Hip-Hop in **320kbps** (switchable to `160kbps` / `96kbps`).
  - **Audius API** — Full-length global indie, electronic & underground tracks with stream mirror fallback.
  - **LRCLIB** — Time-synced LRC lyrics (click any line to seek, plus live `-3s` to `+3s` **Lyrics Offset**).
- **wavr Obsidian & Champagne-Gold Glass UI:**
  - Italic serif `wavr` wordmark, obsidian `#070706` canvas, `#e3d5b8` champagne-gold accents.
  - Home carousels: `REPLAY'26`, `INDIA'S BIGGEST HITS` blurred-glass hero cards, `COSY SEASON` circular gold-ringed mix cards with track-count badges & overlapping preview avatars, and full-bleed nostalgic shelves.
  - Mobile floating glass pill mini-player + 5-orb circular glass bottom dock.
  - Frosted glass Action Sheet (`Share`, `Upgrade quality`, `Start radio`, `Play next`, `Add to queue`, `Download`, `Open album/artist`, `Song Info`, `Sleep timer`, `Lyrics offset`).
  - Dedicated **Settings** screen with live search filter, lock screen player toggle, audio quality selector, and keyboard shortcuts guide.
- **Full Library & Persistence (`localStorage`):**
  - Liked Songs, Recently Played, custom playlists (create/edit/delete, cover color themes, 4-tile artwork mosaic, inline quick-add song search, sort & filter), followed artists, saved albums, and recent searches.
- **Player Engine:** Shuffle, repeat (`off` / `all` / `one`), playback speed (`0.75x`–`2x`), seek with buffered indicator, queue reordering, working **Sleep Timer**, **Start Radio**, OS **Media Session** lock-screen controls, and keyboard shortcuts (`Space`, `←/→`, `Shift+←/→`, `M`, `L`, `S`, `R`, `Q`, `F`, `/`, `Ctrl+K`).

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
node serve.mjs
```

## Deploy to Vercel
Configured with `vercel.json` for SPA routing and immutable asset caching.
```bash
npx vercel --prod
```
