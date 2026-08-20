import { OHLCV, IndicatorValues } from '../types/trading';

/**
 * Calculates Simple Moving Average (SMA) series
 */
export function calculateSMA(data: number[], period: number): (number | undefined)[] {
  const result: (number | undefined)[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      result.push(undefined);
      continue;
    }
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += data[i - j];
    }
    result.push(sum / period);
  }
  return result;
}

/**
 * Calculates Exponential Moving Average (EMA) series
 */
export function calculateEMA(data: number[], period: number): (number | undefined)[] {
  const result: (number | undefined)[] = [];
  const multiplier = 2 / (period + 1);

  let initialSum = 0;
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      initialSum += data[i];
      result.push(undefined);
      continue;
    }
    if (i === period - 1) {
      initialSum += data[i];
      const initialSma = initialSum / period;
      result.push(initialSma);
      continue;
    }

    const prevEma = result[i - 1]!;
    const currentEma = (data[i] - prevEma) * multiplier + prevEma;
    result.push(currentEma);
  }
  return result;
}

/**
 * Calculates Relative Strength Index (RSI) using Wilder's Smoothing
 */
export function calculateRSI(closes: number[], period: number = 14): (number | undefined)[] {
  const result: (number | undefined)[] = [];
  if (closes.length < period + 1) {
    return closes.map(() => undefined);
  }

  const gains: number[] = [];
  const losses: number[] = [];

  for (let i = 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    gains.push(diff > 0 ? diff : 0);
    losses.push(diff < 0 ? Math.abs(diff) : 0);
  }

  // First RSI value at index = period
  result.push(undefined); // index 0 (no diff)
  for (let i = 1; i < period; i++) {
    result.push(undefined);
  }

  let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

  let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  let rsi = avgLoss === 0 ? 100 : 100 - (100 / (1 + rs));
  result.push(rsi);

  // Subsequent Wilder's smoothed values
  for (let i = period; i < gains.length; i++) {
    avgGain = (avgGain * (period - 1) + gains[i]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[i]) / period;

    rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsi = avgLoss === 0 ? 100 : 100 - (100 / (1 + rs));
    result.push(rsi);
  }

  return result;
}

/**
 * Calculates Moving Average Convergence Divergence (MACD)
 */
export function calculateMACD(
  closes: number[],
  fastPeriod: number = 12,
  slowPeriod: number = 26,
  signalPeriod: number = 9
): {
  macdLine: (number | undefined)[];
  signalLine: (number | undefined)[];
  histogram: (number | undefined)[];
} {
  const emaFast = calculateEMA(closes, fastPeriod);
  const emaSlow = calculateEMA(closes, slowPeriod);

  const macdLine: (number | undefined)[] = [];
  for (let i = 0; i < closes.length; i++) {
    if (emaFast[i] === undefined || emaSlow[i] === undefined) {
      macdLine.push(undefined);
    } else {
      macdLine.push(emaFast[i]! - emaSlow[i]!);
    }
  }

  // Calculate Signal line (EMA of MACD line)
  // Strip initial undefined values to compute signal line EMA correctly
  const validMacdIndices: number[] = [];
  const validMacdValues: number[] = [];
  macdLine.forEach((val, idx) => {
    if (val !== undefined) {
      validMacdIndices.push(idx);
      validMacdValues.push(val);
    }
  });

  const signalEmaValues = calculateEMA(validMacdValues, signalPeriod);
  const signalLine: (number | undefined)[] = new Array(closes.length).fill(undefined);
  const histogram: (number | undefined)[] = new Array(closes.length).fill(undefined);

  for (let i = 0; i < validMacdIndices.length; i++) {
    const originalIdx = validMacdIndices[i];
    const sigVal = signalEmaValues[i];
    signalLine[originalIdx] = sigVal;
    if (sigVal !== undefined && macdLine[originalIdx] !== undefined) {
      histogram[originalIdx] = macdLine[originalIdx]! - sigVal;
    }
  }

  return { macdLine, signalLine, histogram };
}

/**
 * Calculates Bollinger Bands (Upper, Middle/SMA, Lower)
 */
export function calculateBollingerBands(
  closes: number[],
  period: number = 20,
  stdDevMultiplier: number = 2
): {
  upper: (number | undefined)[];
  middle: (number | undefined)[];
  lower: (number | undefined)[];
} {
  const middle = calculateSMA(closes, period);
  const upper: (number | undefined)[] = [];
  const lower: (number | undefined)[] = [];

  for (let i = 0; i < closes.length; i++) {
    if (middle[i] === undefined || i < period - 1) {
      upper.push(undefined);
      lower.push(undefined);
      continue;
    }

    // Calculate standard deviation over past `period` bars
    let sumDiffSq = 0;
    for (let j = 0; j < period; j++) {
      const diff = closes[i - j] - middle[i]!;
      sumDiffSq += diff * diff;
    }
    const variance = sumDiffSq / period;
    const stdDev = Math.sqrt(variance);

    upper.push(middle[i]! + stdDevMultiplier * stdDev);
    lower.push(middle[i]! - stdDevMultiplier * stdDev);
  }

  return { upper, middle, lower };
}

/**
 * Calculates Average True Range (ATR) for volatility and dynamic SL/TP
 */
export function calculateATR(candles: OHLCV[], period: number = 14): (number | undefined)[] {
  const result: (number | undefined)[] = [];
  if (candles.length === 0) return result;

  const trueRanges: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    if (i === 0) {
      trueRanges.push(candles[i].high - candles[i].low);
      continue;
    }
    const highLow = candles[i].high - candles[i].low;
    const highClosePrev = Math.abs(candles[i].high - candles[i - 1].close);
    const lowClosePrev = Math.abs(candles[i].low - candles[i - 1].close);
    const tr = Math.max(highLow, highClosePrev, lowClosePrev);
    trueRanges.push(tr);
  }

  // Initial ATR = SMA of True Ranges
  let currentAtr = 0;
  for (let i = 0; i < trueRanges.length; i++) {
    if (i < period - 1) {
      result.push(undefined);
      continue;
    }
    if (i === period - 1) {
      const sum = trueRanges.slice(0, period).reduce((a, b) => a + b, 0);
      currentAtr = sum / period;
      result.push(currentAtr);
      continue;
    }

    // Wilder's smoothing for ATR
    currentAtr = (currentAtr * (period - 1) + trueRanges[i]) / period;
    result.push(currentAtr);
  }

  return result;
}

/**
 * Comprehensive indicator evaluation for the most recent candle bar
 */
export function computeLatestIndicators(candles: OHLCV[]): IndicatorValues {
  if (candles.length < 30) {
    return {};
  }

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);

  const rsiSeries = calculateRSI(closes, 14);
  const emaFastSeries = calculateEMA(closes, 9);
  const emaSlowSeries = calculateEMA(closes, 21);
  const emaTrendSeries = calculateEMA(closes, 50);
  const macdData = calculateMACD(closes, 12, 26, 9);
  const bbData = calculateBollingerBands(closes, 20, 2);
  const atrSeries = calculateATR(candles, 14);
  const volumeSmaSeries = calculateSMA(volumes, 20);

  const lastIdx = candles.length - 1;

  return {
    rsi: rsiSeries[lastIdx],
    emaFast: emaFastSeries[lastIdx],
    emaSlow: emaSlowSeries[lastIdx],
    emaTrend: emaTrendSeries[lastIdx],
    macdLine: macdData.macdLine[lastIdx],
    macdSignal: macdData.signalLine[lastIdx],
    macdHist: macdData.histogram[lastIdx],
    bbUpper: bbData.upper[lastIdx],
    bbMiddle: bbData.middle[lastIdx],
    bbLower: bbData.lower[lastIdx],
    atr: atrSeries[lastIdx],
    volumeSma: volumeSmaSeries[lastIdx],
  };
}
