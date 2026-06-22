# FreshPerp Radar (BETA)

**Educational research CLI** that scans **newly listed USDT linear perpetuals** on **Bybit**, **OKX**, and **Binance**, then optionally runs an **LLM readout** with score, direction, and `~Xx in Yh` estimates.

> **BETA / DYOR / NOT FINANCIAL ADVICE**  
> This tool can be wrong. LLM output can be wrong. New perp listings are extremely risky.  
> **If you choose to trade anything: use ONLY a SMALL amount of money you can afford to lose.**

Project name is also stored in [`projectname.txt`](projectname.txt).

---

## What it does

1. Fetches all USDT linear perp contracts from selected exchanges
2. Filters listings newer than your hour window (default **20h**)
3. Shows a table of new symbols
4. (Optional) Fetches early ticker + kline data and asks OpenAI for an **educational** pattern readout:
   - `~Xx potential in Yh`
   - Score `1-100`
   - Direction (`bullish` / `bearish` / `neutral`)
   - Pattern label + signals

All multiplier/time estimates are **LLM guesses**, not guarantees.

---

## Requirements

- **Node.js 18+**
- **npm**
- **OpenAI API key** (only needed for AI readout; scan works without it)

---

## Setup

```bash
git clone <your-repo-url>
cd freshperp-radar
npm install
```

Create your env file:

```bash
copy .env.example .env
```

Edit `.env`:

```env
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4o-mini
```

`.env` is gitignored. **Never commit your real API key.**

---

## How to run

### Interactive mode (recommended)

Arrow keys + **Space** to toggle exchanges, set hours, confirm beta disclaimer:

```bash
npm start
```

or:

```bash
node new-listings.js
```

### Non-interactive examples

```bash
# All exchanges, last 20 hours
node new-listings.js --hours 20

# Specific exchanges only
node new-listings.js --exchange bybit,okx --hours 20

# Skip AI readout
node new-listings.js --no-ai

# JSON output
node new-listings.js --json

# Help
node new-listings.js --help
```

---

## CLI flags

| Flag | Description |
|------|-------------|
| `--hours <n>` | Max listing age in hours (default: 20) |
| `--exchange <list>` | `bybit`, `okx`, `binance` (comma-separated) |
| `--no-ai` | Skip OpenAI analysis |
| `--json` | Machine-readable output |
| `--verify-klines` | Cross-check listing time via first 1h kline |
| `-h`, `--help` | Show help |

---

## Disclaimer (read this)

**FreshPerp Radar is BETA software for education and research only.**

- Not financial, investment, tax, or legal advice
- Not a signal service, not a recommendation to buy/sell/leverage
- Exchange data and AI analysis may be delayed, incomplete, or incorrect
- New listings can be scams, low liquidity, or highly manipulated
- **DYOR** — verify every symbol and contract yourself
- **If you trade: use ONLY SMALL amounts.** Seriously small.

By using this tool you accept full responsibility for your own decisions.

---

## Project structure

```
freshperp-radar/
  new-listings.js      # Entry point
  projectname.txt      # Project display name
  lib/
    exchanges.js       # Exchange API fetchers
    scan.js            # Scan orchestration
    market.js          # Ticker + kline enrichment
    analyze.js         # OpenAI analysis
    prompt.js          # Interactive menu
    disclaimer.js      # Beta / DYOR banners
    format.js          # Table + output formatting
```

---

## License

Use at your own risk. No warranty. BETA.
