import { EXCHANGES, HOUR_MS } from "./constants.js";
import {
  fetchExchangeContracts,
  filterRecent,
  verifyWithKlines,
} from "./exchanges.js";
import { formatAge, formatUtc } from "./format.js";

export async function runScan({ exchanges, maxAgeHours, verifyKlines }) {
  const now = Date.now();
  const maxAgeMs = maxAgeHours * HOUR_MS;
  const selected = [...exchanges];

  const startedAt = Date.now();
  const results = await Promise.all(
    selected.map(async (exchange) => {
      const contracts = await fetchExchangeContracts(exchange);
      return { exchange, total: contracts.length, contracts };
    })
  );

  let allContracts = results.flatMap((result) => result.contracts);

  if (verifyKlines) {
    allContracts = await verifyWithKlines(allContracts);
  }

  const recent = filterRecent(allContracts, maxAgeMs, now);
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);

  return {
    now,
    maxAgeHours,
    elapsed,
    results,
    recent,
  };
}

export function buildJsonOutput(scanResult) {
  const { now, maxAgeHours, elapsed, results, recent } = scanResult;

  return {
    scannedAt: new Date(now).toISOString(),
    maxAgeHours,
    elapsedSeconds: Number(elapsed),
    totals: Object.fromEntries(
      results.map((result) => [result.exchange, result.total])
    ),
    count: recent.length,
    listings: recent.map((row) => ({
      exchange: row.exchange,
      symbol: row.symbol,
      base: row.base,
      status: row.status,
      listedAt: row.listedAt,
      listedAtUtc: formatUtc(row.listedAt),
      ageMs: row.ageMs,
      age: formatAge(row.ageMs),
      source: row.source,
    })),
  };
}

export function logScanProgress(scanResult, selected) {
  console.error(
    `Scanning ${selected.map((name) => EXCHANGES[name]).join(", ")} for USDT linear perps listed in the last ${scanResult.maxAgeHours}h...\n`
  );

  for (const result of scanResult.results) {
    console.error(
      `  ${EXCHANGES[result.exchange]}: ${result.total} USDT linear perps scanned`
    );
  }
  console.error(`  Done in ${scanResult.elapsed}s\n`);
}
