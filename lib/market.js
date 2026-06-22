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

function summarizeKlines(candles) {
  if (!candles.length) {
    return {
      candleCount: 0,
      openPrice: null,
      lastPrice: null,
      highSinceListing: null,
      lowSinceListing: null,
      priceChangeSinceListingPct: null,
      highLowRangePct: null,
      totalVolume: null,
    };
  }

  const opens = candles.map((c) => c.open);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);

  const openPrice = opens[0];
  const lastPrice = closes[closes.length - 1];
  const highSinceListing = Math.max(...highs);
  const lowSinceListing = Math.min(...lows);
  const totalVolume = volumes.reduce((sum, value) => sum + value, 0);

  const priceChangeSinceListingPct =
    openPrice > 0 ? ((lastPrice - openPrice) / openPrice) * 100 : null;
  const highLowRangePct =
    lowSinceListing > 0
      ? ((highSinceListing - lowSinceListing) / lowSinceListing) * 100
      : null;

  return {
    candleCount: candles.length,
    openPrice,
    lastPrice,
    highSinceListing,
    lowSinceListing,
    priceChangeSinceListingPct: round(priceChangeSinceListingPct),
    highLowRangePct: round(highLowRangePct),
    totalVolume: round(totalVolume),
  };
}

function round(value) {
  if (value == null || !Number.isFinite(value)) {
    return null;
  }
  return Math.round(value * 100) / 100;
}

async function fetchBybitKlines(symbol, listedAt) {
  const { data } = await axios.get("https://api.bybit.com/v5/market/kline", {
    params: {
      category: "linear",
      symbol,
      interval: "60",
      start: listedAt,
      limit: 200,
    },
    timeout: 15_000,
  });

  if (data.retCode !== 0 || !data.result?.list?.length) {
    return [];
  }

  return data.result.list
    .map((row) => ({
      time: Number(row[0]),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    }))
    .reverse();
}

async function fetchOkxKlines(symbol, listedAt) {
  const { data } = await axios.get("https://www.okx.com/api/v5/market/candles", {
    params: {
      instId: symbol,
      bar: "1H",
      after: listedAt,
      limit: 200,
    },
    timeout: 15_000,
  });

  if (data.code !== "0" || !data.data?.length) {
    return [];
  }

  return data.data
    .map((row) => ({
      time: Number(row[0]),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    }))
    .reverse();
}

async function fetchBinanceKlines(symbol, listedAt) {
  const { data } = await axios.get("https://fapi.binance.com/fapi/v1/klines", {
    params: {
      symbol,
      interval: "1h",
      startTime: listedAt,
      limit: 200,
    },
    timeout: 15_000,
  });

  if (!Array.isArray(data) || data.length === 0) {
    return [];
  }

  return data.map((row) => ({
    time: Number(row[0]),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5]),
  }));
}

async function fetchBybitTicker(symbol) {
  const { data } = await axios.get("https://api.bybit.com/v5/market/tickers", {
    params: { category: "linear", symbol },
    timeout: 15_000,
  });

  if (data.retCode !== 0 || !data.result?.list?.length) {
    return null;
  }

  const ticker = data.result.list[0];
  return {
    lastPrice: Number(ticker.lastPrice),
    volume24h: Number(ticker.turnover24h),
    priceChange24hPct: Number(ticker.price24hPcnt) * 100,
    openInterest: Number(ticker.openInterestValue),
  };
}

async function fetchOkxTicker(symbol) {
  const { data } = await axios.get("https://www.okx.com/api/v5/market/ticker", {
    params: { instId: symbol },
    timeout: 15_000,
  });

  if (data.code !== "0" || !data.data?.length) {
    return null;
  }

  const ticker = data.data[0];
  const open24h = Number(ticker.open24h);
  const last = Number(ticker.last);
  const priceChange24hPct =
    open24h > 0 ? ((last - open24h) / open24h) * 100 : null;

  return {
    lastPrice: last,
    volume24h: Number(ticker.volCcy24h),
    priceChange24hPct: round(priceChange24hPct),
    openInterest: Number(ticker.oiCcy),
  };
}

async function fetchBinanceTicker(symbol) {
  const { data } = await axios.get(
    "https://fapi.binance.com/fapi/v1/ticker/24hr",
    {
      params: { symbol },
      timeout: 15_000,
    }
  );

  return {
    lastPrice: Number(data.lastPrice),
    volume24h: Number(data.quoteVolume),
    priceChange24hPct: Number(data.priceChangePercent),
    openInterest: null,
  };
}

async function fetchMarketSnapshot(listing) {
  const { exchange, symbol, listedAt, ageMs } = listing;

  let ticker = null;
  let candles = [];

  try {
    if (exchange === "bybit") {
      [ticker, candles] = await Promise.all([
        fetchBybitTicker(symbol),
        fetchBybitKlines(symbol, listedAt),
      ]);
    } else if (exchange === "okx") {
      [ticker, candles] = await Promise.all([
        fetchOkxTicker(symbol),
        fetchOkxKlines(symbol, listedAt),
      ]);
    } else if (exchange === "binance") {
      [ticker, candles] = await Promise.all([
        fetchBinanceTicker(symbol),
        fetchBinanceKlines(symbol, listedAt),
      ]);
    }
  } catch {
    // Return partial snapshot below.
  }

  const klineSummary = summarizeKlines(candles);

  return {
    exchange,
    symbol,
    base: listing.base,
    status: listing.status,
    listedAt,
    listingAgeHours: round(ageMs / (60 * 60 * 1000)),
    ticker,
    ...klineSummary,
  };
}

export async function enrichListings(listings, concurrency = 10) {
  return mapPool(listings, concurrency, fetchMarketSnapshot);
}
