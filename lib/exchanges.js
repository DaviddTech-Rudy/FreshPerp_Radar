import axios from "axios";

async function mapPool(items, concurrency, mapper) {
  const results = new Array(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await mapper(items[current], current);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () =>
    worker()
  );
  await Promise.all(workers);
  return results;
}

export async function fetchBybitLinearUsdtPerps() {
  const instruments = [];
  let cursor = "";

  do {
    const { data } = await axios.get(
      "https://api.bybit.com/v5/market/instruments-info",
      {
        params: {
          category: "linear",
          limit: 1000,
          ...(cursor ? { cursor } : {}),
        },
        timeout: 30_000,
      }
    );

    if (data.retCode !== 0) {
      throw new Error(`Bybit API error: ${data.retMsg}`);
    }

    instruments.push(...data.result.list);
    cursor = data.result.nextPageCursor || "";
  } while (cursor);

  return instruments
    .filter(
      (item) =>
        item.contractType === "LinearPerpetual" &&
        item.quoteCoin === "USDT" &&
        ["Trading", "PreLaunch"].includes(item.status)
    )
    .map((item) => ({
      exchange: "bybit",
      symbol: item.symbol,
      base: item.baseCoin,
      quote: item.quoteCoin,
      status: item.status,
      listedAt: Number(item.launchTime),
      source: "launchTime",
    }));
}

export async function fetchOkxLinearUsdtPerps() {
  const { data } = await axios.get(
    "https://www.okx.com/api/v5/public/instruments",
    {
      params: { instType: "SWAP" },
      timeout: 30_000,
    }
  );

  if (data.code !== "0") {
    throw new Error(`OKX API error: ${data.msg}`);
  }

  return data.data
    .filter(
      (item) =>
        item.ctType === "linear" &&
        item.settleCcy === "USDT" &&
        ["live", "preopen"].includes(item.state)
    )
    .map((item) => {
      const preMkt = item.preMktSwTime ? Number(item.preMktSwTime) : 0;
      const listTime = Number(item.listTime);
      const listedAt = preMkt > listTime ? preMkt : listTime;

      return {
        exchange: "okx",
        symbol: item.instId,
        base: item.instFamily?.split("-")[0] ?? "",
        quote: "USDT",
        status: item.state,
        listedAt,
        source: preMkt > listTime ? "preMktSwTime" : "listTime",
      };
    });
}

export async function fetchBinanceLinearUsdtPerps() {
  const { data } = await axios.get(
    "https://fapi.binance.com/fapi/v1/exchangeInfo",
    { timeout: 30_000 }
  );

  return data.symbols
    .filter(
      (item) =>
        item.contractType === "PERPETUAL" &&
        item.quoteAsset === "USDT" &&
        item.status === "TRADING"
    )
    .map((item) => ({
      exchange: "binance",
      symbol: item.symbol,
      base: item.baseAsset,
      quote: item.quoteAsset,
      status: item.status,
      listedAt: item.onboardDate,
      source: "onboardDate",
    }));
}

async function fetchFirstKlineTime(contract) {
  const { exchange, symbol } = contract;

  try {
    if (exchange === "bybit") {
      const { data } = await axios.get("https://api.bybit.com/v5/market/kline", {
        params: {
          category: "linear",
          symbol,
          interval: "60",
          limit: 1,
          start: 0,
        },
        timeout: 15_000,
      });

      if (data.retCode !== 0 || !data.result?.list?.length) {
        return null;
      }

      return Number(data.result.list[0][0]);
    }

    if (exchange === "okx") {
      const { data } = await axios.get(
        "https://www.okx.com/api/v5/market/candles",
        {
          params: {
            instId: symbol,
            bar: "1H",
            limit: 1,
          },
          timeout: 15_000,
        }
      );

      if (data.code !== "0" || !data.data?.length) {
        return null;
      }

      return Number(data.data[data.data.length - 1][0]);
    }

    if (exchange === "binance") {
      const { data } = await axios.get(
        "https://fapi.binance.com/fapi/v1/klines",
        {
          params: {
            symbol,
            interval: "1h",
            limit: 1,
            startTime: 0,
          },
          timeout: 15_000,
        }
      );

      if (!Array.isArray(data) || data.length === 0) {
        return null;
      }

      return Number(data[0][0]);
    }
  } catch {
    return null;
  }

  return null;
}

export async function verifyWithKlines(contracts, concurrency = 20) {
  return mapPool(contracts, concurrency, async (contract) => {
    const klineTime = await fetchFirstKlineTime(contract);
    if (!klineTime) {
      return contract;
    }

    return {
      ...contract,
      listedAt: Math.min(contract.listedAt, klineTime),
      source: `${contract.source}+kline`,
    };
  });
}

export async function fetchExchangeContracts(exchange) {
  switch (exchange) {
    case "bybit":
      return fetchBybitLinearUsdtPerps();
    case "okx":
      return fetchOkxLinearUsdtPerps();
    case "binance":
      return fetchBinanceLinearUsdtPerps();
    default:
      throw new Error(`Unsupported exchange: ${exchange}`);
  }
}

export function filterRecent(contracts, maxAgeMs, now) {
  return contracts
    .filter((item) => Number.isFinite(item.listedAt) && item.listedAt > 0)
    .map((item) => ({
      ...item,
      ageMs: now - item.listedAt,
    }))
    .filter((item) => item.ageMs >= 0 && item.ageMs <= maxAgeMs)
    .sort((a, b) => b.listedAt - a.listedAt);
}
