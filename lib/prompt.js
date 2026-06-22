import { checkbox, confirm, number } from "@inquirer/prompts";
import { DEFAULT_MAX_AGE_HOURS, EXCHANGES } from "./constants.js";

const EXCHANGE_OPTIONS = Object.entries(EXCHANGES).map(([value, name]) => ({
  value,
  name,
}));

export async function runInteractivePrompt() {
  const accepted = await confirm({
    message:
      "BETA tool. DYOR. Not financial advice. If you trade: ONLY SMALL money. Accept and continue?",
    default: false,
  });

  if (!accepted) {
    console.log("Cancelled. No data was scanned.");
    process.exit(0);
  }

  const exchanges = await checkbox({
    message: "Select exchanges (Space = toggle, Enter = confirm)",
    choices: EXCHANGE_OPTIONS,
    required: true,
    default: EXCHANGE_OPTIONS.map((option) => option.value),
  });

  const maxAgeHours = await number({
    message: "Listing age window (hours)",
    default: DEFAULT_MAX_AGE_HOURS,
    min: 1,
    max: 168,
    step: 1,
    required: true,
  });

  const exchangeLabels = exchanges.map((name) => EXCHANGES[name]).join(", ");
  const proceed = await confirm({
    message: `Scan ${exchangeLabels} for listings in the last ${maxAgeHours}h?`,
    default: true,
  });

  if (!proceed) {
    console.log("Cancelled.");
    process.exit(0);
  }

  return {
    exchanges: new Set(exchanges),
    maxAgeHours,
    json: false,
    verifyKlines: false,
    noAi: false,
    help: false,
    interactive: true,
  };
}
