import { EXCHANGES } from "./constants.js";

export function formatAge(ms) {
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }

  return `${hours}h ${minutes}m`;
}

export function formatUtc(ts) {
  return new Date(ts).toISOString().replace("T", " ").replace(".000Z", " UTC");
}

export function printTable(rows) {
  if (rows.length === 0) {
    console.log("No new listings found in the selected window.");
    return;
  }

  const headers = ["Exchange", "Symbol", "Base", "Status", "Listed (UTC)", "Age"];
  const data = rows.map((row) => [
    EXCHANGES[row.exchange],
    row.symbol,
    row.base,
    row.status,
    formatUtc(row.listedAt),
    formatAge(row.ageMs),
  ]);

  const widths = headers.map((header, i) =>
    Math.max(header.length, ...data.map((row) => String(row[i]).length))
  );

  const line = widths.map((w) => "-".repeat(w)).join("  ");
  const formatRow = (row) =>
    row.map((cell, i) => String(cell).padEnd(widths[i])).join("  ");

  console.log(formatRow(headers));
  console.log(line);
  for (const row of data) {
    console.log(formatRow(row));
  }

  console.log(`\n${rows.length} contract(s) listed within the window.`);
}

function formatDirection(direction) {
  const labels = {
    bullish: "bullish",
    bearish: "bearish",
    neutral: "neutral",
  };
  return labels[direction] ?? direction;
}

function formatPotentialX(value) {
  if (value == null || !Number.isFinite(value)) {
    return "?";
  }
  const rounded = Math.round(value * 10) / 10;
  return rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1);
}

export function printAssessments(assessments) {
  if (!assessments.length) {
    return;
  }

  console.log("\n--- BETA Educational Readout (NOT financial advice) ---");
  console.log("DYOR. ~Xx-in-Yh values are LLM guesses. Use SMALL size if you trade.\n");

  for (const item of assessments) {
    const exchangeLabel = EXCHANGES[item.exchange] ?? item.exchange;
    const score = item.score ?? "?";
    const direction = formatDirection(item.direction);
    const potentialX = formatPotentialX(item.potentialX);
    const potentialHours = item.potentialHours ?? "?";
    const pattern = item.pattern ?? item.rating ?? "unknown";

    console.log(`${item.symbol} (${exchangeLabel})`);
    console.log(
      `  ~${potentialX}x potential in ${potentialHours}h  (${item.confidence} confidence)`
    );
    console.log(`  Pattern: ${pattern}  |  Score: ${score}/100  |  Direction: ${direction}`);
    console.log(`  [BETA / DYOR / LLM guess - not a buy/sell recommendation]`);
    console.log(`  ${item.summary}`);
    if (item.signals?.length) {
      console.log(`  Signals: ${item.signals.join(", ")}`);
    }
    console.log();
  }
}
