# Long-Tail Watch 👀

A friendly watchlist + big-movers alert feed for retail users following **long-tail Solana coins** — plain language, no jargon, real [CoinGecko](https://www.coingecko.com/) data.

Built for the Superteam Earn track **"Long Tail: Consumer Apps with CoinGecko Data"** (CoinGecko hackathon, deadline 15 Dec 2026).

**Live demo:** https://tehojah89.github.io/long-tail-watch/

## What it does

- **Browse & search 80 long-tail Solana coins** (under $1B market cap; stablecoins, wrapped assets and tokenised treasuries excluded), with price, today's and this week's move, total value, amount traded, and a 7-day sparkline on every card.
- **★ Watchlist** — star any coin; your list is saved in your browser (localStorage, nothing is sent anywhere) and can be shared as a link, e.g. `?watch=bonk,dogwifcoin`.
- **🔔 Big-movers alert feed** — coins that moved **±10% or more in 24 hours**, plus coins with **unusually busy trading** (24h volume ≥ 25% of the coin's whole value), each explained in one plain-language paragraph generated only from the real numbers.
- **Plain-language coin cards** — tap any coin for a card that says what happened today/this week, how much traded, and what "market cap" means, with a link to CoinGecko.
- **🌊 Trending Solana pools** — live DEX pool activity from CoinGecko's on-chain API.
- Filters (All / Big movers / Busy trading / My watchlist) and sorting (size, biggest move, gainers, most traded, best week).

Every number on the page comes from `docs/data/data.json`, generated from the live CoinGecko API. No prices or volumes are fabricated. The page shows **"Data: CoinGecko"** attribution and the snapshot timestamp.

## Screenshots

![Home and big-movers alert feed](docs/screenshots/home-big-movers.png)

![Browse coins with watchlist stars](docs/screenshots/browse-watchlist.png)

![Plain-language coin card](docs/screenshots/coin-card.png)

## Quick start

```bash
git clone https://github.com/tehojah89/long-tail-watch.git
cd long-tail-watch
# No dependencies to install — plain Node.js 18+ is enough.
npm run fetch     # fetch fresh CoinGecko data -> docs/data/data.json
npm run serve     # serve locally at http://localhost:8080
```

## Setup

1. **Node.js 18+** (built-in `fetch`; no npm packages needed).
2. **(Optional) CoinGecko API key.** The fetch script works keyless on the free Demo host, but a key raises rate limits and unlocks the on-chain trending-pools endpoint:
   ```bash
   cp .env.example .env   # placeholder format — never commit a real key
   export COINGECKO_PRO_API_KEY=your_key_here   # Pro/Analyst key
   # or: export COINGECKO_API_KEY=your_key_here # free Demo key
   ```
   Keys are read from environment variables only and are never written to any file.
3. **Re-run `npm run fetch`** for a fresh snapshot. The committed snapshot was generated 12 Dec 2026.

## How CoinGecko API is used

| Endpoint | Purpose |
|---|---|
| `GET /coins/markets?category=solana-ecosystem&sparkline=true&price_change_percentage=24h,7d` (6 pages × 100) | Scans 600 Solana-ecosystem coins: price, market cap, 24h/7d change, volume, 24h high/low, all-time-high distance, and the 7-day sparkline series. |
| `GET /coins/{id}/market_chart?days=7&interval=daily` | 7-day daily price history for the 8 biggest movers (detail-card verification series). |
| `GET /onchain/networks/solana/trending_pools` | Trending DEX pools on Solana (price, 24h volume/change) for the "Trending on Solana exchanges" section. Requires an API key; skipped cleanly without one. |

With a Pro/Analyst key the script uses the Pro host (`pro-api.coingecko.com/api/v3`) with the `x-cg-pro-api-key` header; with a Demo key or no key it uses `api.coingecko.com/api/v3`.

**How the long tail is picked:** from the 600-coin category scan, stablecoins/wrapped/tokenised-treasury assets and coins over $1B market cap are excluded; the app shows the 50 largest remaining coins plus the 30 biggest 24h movers from the wider scan, so the alert feed reflects the whole long tail, not just its top end. "Big mover" = |24h change| ≥ 10%. "Busy trading" = 24h volume ≥ 25% of market cap. Both definitions are shown on the page.

## How Solana is used

The whole universe is Solana: coins come from CoinGecko's `solana-ecosystem` category, the trending-pools section is live Solana DEX activity from the on-chain API, and the product answers a Solana-native question — *"which small Solana coins just moved, and should I care?"* — for everyday holders, not traders.

## Project structure

```
scripts/fetch-data.mjs   fetches CoinGecko data -> docs/data/data.json
docs/index.html          app shell
docs/app.js              renders data.json; watchlist in localStorage
docs/styles.css          styling
docs/data/data.json      generated snapshot (re-run fetch to refresh)
docs/screenshots/        README screenshots (1280×720)
```

## Deploy

Static site in `docs/` — GitHub Pages serves it directly (Settings → Pages → Deploy from branch → `main`, folder `/docs`).

## Attribution

Data: [CoinGecko](https://www.coingecko.com/). Not financial advice. This project is not affiliated with CoinGecko or Superteam.

## License

MIT — see [LICENSE](LICENSE).
