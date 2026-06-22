#!/usr/bin/env node

import "dotenv/config";
import { analyzeListings } from "./lib/analyze.js";
import {
  DEFAULT_MAX_AGE_HOURS,
  EXCHANGES,
} from "./lib/constants.js";
import {
  printAiDisclaimer,
  printClosingDisclaimer,
  printStartupDisclaimer,
} from "./lib/disclaimer.js";
import { printAssessments, printTable } from "./lib/format.js";
import { enrichListings } from "./lib/market.js";
import { runInteractivePrompt } from "./lib/prompt.js";
import { buildJsonOutput, logScanProgress, runScan } from "./lib/scan.js";

function parseArgs(argv) {
  const opts = {
    maxAgeHours: DEFAULT_MAX_AGE_HOURS,
    exchanges: new Set(Object.keys(EXCHANGES)),
    json: false,
    verifyKlines: false,
    noAi: false,
    help: false,
    interactive: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--help" || arg === "-h") {
      opts.help = true;
      continue;
    }

    if (arg === "--json") {
      opts.json = true;
      continue;
    }

    if (arg === "--verify-klines") {
      opts.verifyKlines = true;
      continue;
    }

    if (arg === "--no-ai") {
      opts.noAi = true;
      continue;
    }

    if (arg === "--hours") {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error("--hours must be a positive number");
      }
      opts.maxAgeHours = value;
      continue;
    }

    if (arg === "--exchange" || arg === "--exchanges") {
      const value = argv[++i];
      if (!value) {
        throw new Error(`${arg} requires a comma-separated list`);
      }
      const names = value
        .split(",")
        .map((name) => name.trim().toLowerCase())
        .filter(Boolean);

      if (names.length === 0) {
        throw new Error(`${arg} requires at least one exchange`);
      }

      for (const name of names) {
        if (!EXCHANGES[name]) {
          throw new Error(`Unknown exchange "${name}". Use: bybit, okx, binance`);
        }
      }

      opts.exchanges = new Set(names);
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return opts;
}

function printHelp() {
  console.log(`Usage: node new-listings.js [options]

Find USDT-margined linear perpetuals listed within the last N hours.

Interactive mode runs when no flags are passed (arrow keys + space).

Options:
  --hours <n>              Max listing age in hours (default: ${DEFAULT_MAX_AGE_HOURS})
  --exchange <list>        Comma-separated: bybit, okx, binance (default: all)
  --verify-klines          Cross-check listing time via first 1h kline (slower)
  --no-ai                  Skip OpenAI educational readout
  --json                   Output JSON instead of a table
  -h, --help               Show this help
`);
}

async function resolveOptions(argv) {
  if (argv.length === 0) {
    printStartupDisclaimer();
    return runInteractivePrompt();
  }

  printStartupDisclaimer();
  return parseArgs(argv);
}

async function runAiAnalysis(recent, opts) {
  if (opts.noAi) {
    console.error("\nAI readout skipped (--no-ai).");
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("\nAI readout skipped (OPENAI_API_KEY not set in .env).");
    return;
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  printAiDisclaimer();
  console.error(`Fetching market data for ${recent.length} listing(s)...`);
  const snapshots = await enrichListings(recent);

  console.error("Running educational AI analysis...");
  const assessments = await analyzeListings(snapshots, { apiKey, model });
  printAssessments(assessments);
  printClosingDisclaimer();
}

async function main() {
  let opts;

  try {
    opts = await resolveOptions(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }

  if (opts.help) {
    printHelp();
    return;
  }

  const selected = [...opts.exchanges];
  const scanResult = await runScan({
    exchanges: opts.exchanges,
    maxAgeHours: opts.maxAgeHours,
    verifyKlines: opts.verifyKlines,
  });

  if (opts.json) {
    console.log(JSON.stringify(buildJsonOutput(scanResult), null, 2));
    return;
  }

  logScanProgress(scanResult, selected);
  printTable(scanResult.recent);

  if (scanResult.recent.length > 0) {
    await runAiAnalysis(scanResult.recent, opts);
  } else {
    printClosingDisclaimer();
  }
}

main().catch((error) => {
  console.error("Fatal:", error.message);
  process.exit(1);
});
