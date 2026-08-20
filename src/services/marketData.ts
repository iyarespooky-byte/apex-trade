import { OHLCV } from '../types/trading';

export interface MarketTicker {
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  change24hPct: number;
  timestamp: number;
}

export const SUPPORTED_SYMBOLS = [
  { symbol: 'BTC/USDT', name: 'Bitcoin', basePrice: 67450 },
  { symbol: 'ETH/USDT', name: 'Ethereum', basePrice: 3480 },
  { symbol: 'SOL/USDT', name: 'Solana', basePrice: 148.5 },
];

/**
 * Generates realistic historical OHLCV data using a geometric Brownian motion
 * with mean-reversion drift, cyclical volatility regimes, and volume surges.
 */
export function generateHistoricalCandles(
  symbol: string = 'BTC/USDT',
  timeframe: string = '15m',
  candleCount: number = 250
): OHLCV[] {
  const symbolConfig = SUPPORTED_SYMBOLS.find((s) => s.symbol === symbol) || SUPPORTED_SYMBOLS[0];
  const now = Date.now();

  const timeframeMinutes: Record<string, number> = {
    '1m': 1,
    '5m': 5,
    '15m': 15,
    '1h': 60,
    '4h': 240,
    '1d': 1440,
  };
  const intervalMs = (timeframeMinutes[timeframe] || 15) * 60 * 1000;

  const candles: OHLCV[] = [];
  let currentPrice = symbolConfig.basePrice * (0.92 + Math.random() * 0.05);
  const startTime = now - candleCount * intervalMs;

  for (let i = 0; i < candleCount; i++) {
    const timestamp = startTime + i * intervalMs;
    // Micro-regimes: cyclical trend modulation
    const cycle = Math.sin(i / 18) * 0.003;
    const volatility = 0.006 + Math.abs(Math.sin(i / 10)) * 0.008;
    const randomShock = (Math.random() - 0.49) * volatility;
    const drift = cycle + randomShock;

    const open = currentPrice;
    const close = Math.max(10, open * (1 + drift));
    const wickHigh = Math.max(open, close) * (1 + Math.random() * volatility * 0.8);
    const wickLow = Math.min(open, close) * (1 - Math.random() * volatility * 0.8);

    const baseVol = symbol === 'BTC/USDT' ? 450 : 2500;
    const volumeMultiplier = 1 + Math.abs(drift) * 80 + Math.random() * 0.5;
    const volume = Math.round(baseVol * volumeMultiplier);

    candles.push({
      timestamp,
      open: Math.round(open * 100) / 100,
      high: Math.round(wickHigh * 100) / 100,
      low: Math.round(wickLow * 100) / 100,
      close: Math.round(close * 100) / 100,
      volume,
    });

    currentPrice = close;
  }

  return candles;
}

/**
 * Creates the next real-time streaming tick candle
 */
export function generateNextTickCandle(
  prevCandle: OHLCV,
  timeframe: string = '15m'
): { updatedCandles: (existing: OHLCV[]) => OHLCV[]; ticker: MarketTicker } {
  const timeframeMinutes: Record<string, number> = {
    '1m': 1,
    '5m': 5,
    '15m': 15,
    '1h': 60,
    '4h': 240,
    '1d': 1440,
  };
  const intervalMs = (timeframeMinutes[timeframe] || 15) * 60 * 1000;
  const now = Date.now();

  const volatility = 0.0025;
  const delta = (Math.random() - 0.495) * volatility;
  const newPrice = Math.max(1, prevCandle.close * (1 + delta));
  const roundedPrice = Math.round(newPrice * 100) / 100;

  const isNewBar = now - prevCandle.timestamp >= intervalMs;

  const ticker: MarketTicker = {
    symbol: 'BTC/USDT',
    price: roundedPrice,
    bid: Math.round((roundedPrice - 1.5) * 100) / 100,
    ask: Math.round((roundedPrice + 1.5) * 100) / 100,
    high24h: Math.round(roundedPrice * 1.035 * 100) / 100,
    low24h: Math.round(roundedPrice * 0.965 * 100) / 100,
    volume24h: 34215,
    change24hPct: Math.round(((roundedPrice - prevCandle.open) / prevCandle.open) * 10000) / 100,
    timestamp: now,
  };

  const updatedCandles = (existing: OHLCV[]): OHLCV[] => {
    if (existing.length === 0) return [prevCandle];
    const copy = [...existing];
    const last = { ...copy[copy.length - 1] };

    if (isNewBar) {
      // Start new candle
      copy.push({
        timestamp: now,
        open: last.close,
        high: Math.max(last.close, roundedPrice),
        low: Math.min(last.close, roundedPrice),
        close: roundedPrice,
        volume: Math.round(15 + Math.random() * 30),
      });
      // Maintain maximum window of 300 candles in memory
      if (copy.length > 300) copy.shift();
    } else {
      // Update active candle in place
      last.high = Math.max(last.high, roundedPrice);
      last.low = Math.min(last.low, roundedPrice);
      last.close = roundedPrice;
      last.volume += Math.round(5 + Math.random() * 10);
      copy[copy.length - 1] = last;
    }
    return copy;
  };

  return { updatedCandles, ticker };
}
