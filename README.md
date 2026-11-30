# Audible 🏈 — NFL + College Football Intelligence

A standalone web app (Next.js) with:

- **Audible Chat** — a Claude-powered football analyst. Ask anything about the NFL or college football; it pulls real data through tools, writes insight, and draws charts and shows player/team images inline.
- **NFL Data** — sortable browser for nflverse player season/weekly stats, team stats, and schedules/results (2018+; schedules 1999+).
- **College Data** — AP/Coaches/CFP rankings, scoreboard, standings, news (ESPN), plus team/player/advanced stats, SP+/Elo, recruiting and more via CollegeFootballData.com (needs a free key).
- **Library** — star any chart or answer in the chat; they're saved to `library.json` in your data folder.

## Run it

```bash
cp .env.example .env.local     # then add ANTHROPIC_API_KEY (required for chat)
npm install
npm run dev                    # http://localhost:3000
```

Production: `npm run build && npm start`. Deploys as-is to Vercel/Render/Fly. **If you host it publicly, set `ACCESS_TOKEN` in `.env.local`** so only people with the token can use the chat (otherwise anyone with the URL can spend your Anthropic key). Note the Library and dataset cache write to `DATA_DIR` (default `./data`) — on serverless hosts that disk is ephemeral, so use a host with a persistent disk (or a VPS) if you want a permanent library.

Defaults to Claude Opus 5.5 with high effort. For a cheaper/faster bot set `CLAUDE_MODEL=claude-sonnet-5-5` (and optionally `CLAUDE_EFFORT=medium`) in `.env.local`.

## Data sources — what works and what needs what

| Source | Status | Needs |
|---|---|---|
| **nflverse** (stats, schedules, EPA, CPOE…) | ✅ built in, free | nothing |
| **ESPN public endpoints** (live scores, standings, rankings, news) | ✅ built in, free; unofficial so may change | nothing |
| **CollegeFootballData.com** | ✅ built in | free API key → `CFBD_API_KEY` |
| **Pro Football Reference** | ❌ not scraped — its terms restrict automated scraping/rate-limit aggressively. nflverse covers most of the same stats; PFR has no public API. | — |
| **PFF** | ❌ no public API; grades are a paid, licensed product. If you have a PFF Edge/enterprise export (CSV), it can be added as a data source. | PFF subscription + export |
| **X / Twitter** | ❌ not included — API is paid (starting ~$200/mo). Can be added behind a key. | X API key |
| **StatMuse** | ❌ no public API; ToS prohibits scraping. | — |

The chatbot is told to say plainly when something (e.g. PFF grades) isn't available instead of guessing.

## Project layout

```
app/api/chat      Claude tool-use loop, streamed to the browser (SSE)
app/api/nfl|cfb   data endpoints behind the two data tabs
app/api/library   saved charts/analyses -> DATA_DIR/library.json
lib/tools.ts      the tools Claude can call (query_nfl_data, espn_live, query_cfb_data, show_chart, show_image)
lib/nfl.ts        nflverse CSV loader with 6h disk cache in DATA_DIR/cache
components/       Chart (zero-dependency SVG), tabs
```

`DATA_DIR` can point at your `NFL-NCAA data` folder to keep everything together.
