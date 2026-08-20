import {
  OHLCV,
  StrategyParams,
  StrategySignal,
  SignalType,
  SignalIndicatorCheck,
} from '../types/trading';
import {
  calculateRSI,
  calculateEMA,
  calculateMACD,
  calculateBollingerBands,
  calculateATR,
  calculateSMA,
} from './indicators';

export const DEFAULT_STRATEGY_PARAMS: StrategyParams = {
  rsiPeriod: 14,
  rsiOversold: 30,
  rsiOverbought: 70,
  emaFastPeriod: 9,
  emaSlowPeriod: 21,
  emaTrendPeriod: 50,
  macdFast: 12,
  macdSlow: 26,
  macdSignal: 9,
  atrPeriod: 14,
  atrMultiplierSL: 1.5,
  atrMultiplierTP: 3.0,
  minConfidenceThreshold: 60,
};

/**
 * Strategy Engine: Analyzes OHLCV data using confluence of indicators
 * to produce a strict BUY, SELL, or HOLD signal with explainable confidence.
 */
export function evaluateStrategy(
  symbol: string,
  candles: OHLCV[],
  params: StrategyParams = DEFAULT_STRATEGY_PARAMS
): StrategySignal {
  if (candles.length < 50) {
    const currentPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
    return {
      symbol,
      timestamp: Date.now(),
      type: 'HOLD',
      confidence: 0,
      price: currentPrice,
      summary: 'Insufficient historical data (need at least 50 candle periods)',
      indicators: {},
      breakdown: [],
      suggestedStopLoss: currentPrice * 0.98,
      suggestedTakeProfit: currentPrice * 1.04,
    };
  }

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const lastIdx = candles.length - 1;
  const prevIdx = lastIdx - 1;
  const currentPrice = closes[lastIdx];
  const currentCandle = candles[lastIdx];

  // 1. Calculate technical indicator time series
  const rsiSeries = calculateRSI(closes, params.rsiPeriod);
  const emaFastSeries = calculateEMA(closes, params.emaFastPeriod);
  const emaSlowSeries = calculateEMA(closes, params.emaSlowPeriod);
  const emaTrendSeries = calculateEMA(closes, params.emaTrendPeriod);
  const macdData = calculateMACD(closes, params.macdFast, params.macdSlow, params.macdSignal);
  const bbData = calculateBollingerBands(closes, 20, 2);
  const atrSeries = calculateATR(candles, params.atrPeriod);
  const volumeSmaSeries = calculateSMA(volumes, 20);

  const rsiCurrent = rsiSeries[lastIdx] ?? 50;
  const rsiPrev = rsiSeries[prevIdx] ?? 50;

  const emaFast = emaFastSeries[lastIdx] ?? currentPrice;
  const emaSlow = emaSlowSeries[lastIdx] ?? currentPrice;
  const emaTrend = emaTrendSeries[lastIdx] ?? currentPrice;
  const emaFastPrev = emaFastSeries[prevIdx] ?? currentPrice;
  const emaSlowPrev = emaSlowSeries[prevIdx] ?? currentPrice;

  const macdLine = macdData.macdLine[lastIdx] ?? 0;
  const macdSignal = macdData.signalLine[lastIdx] ?? 0;
  const macdHist = macdData.histogram[lastIdx] ?? 0;
  const macdHistPrev = macdData.histogram[prevIdx] ?? 0;

  const bbUpper = bbData.upper[lastIdx] ?? currentPrice * 1.02;
  const bbMiddle = bbData.middle[lastIdx] ?? currentPrice;
  const bbLower = bbData.lower[lastIdx] ?? currentPrice * 0.98;

  const atr = atrSeries[lastIdx] ?? currentPrice * 0.015;
  const currentVolume = currentCandle.volume;
  const avgVolume = volumeSmaSeries[lastIdx] ?? currentVolume;

  const breakdown: SignalIndicatorCheck[] = [];

  let bullishWeight = 0;
  let bearishWeight = 0;
  const maxPossibleWeight = 100;

  // --- CHECK 1: RSI (Weight: 25) ---
  const rsiWeight = 25;
  if (rsiCurrent <= params.rsiOversold) {
    bullishWeight += rsiWeight;
    breakdown.push({
      name: 'RSI Oversold',
      verdict: 'BULLISH',
      description: `RSI is at ${rsiCurrent.toFixed(1)} (<= ${params.rsiOversold}), indicating deep oversold conditions prime for a bounce.`,
      weight: rsiWeight,
      contributionScore: +rsiWeight,
    });
  } else if (rsiCurrent >= params.rsiOverbought) {
    bearishWeight += rsiWeight;
    breakdown.push({
      name: 'RSI Overbought',
      verdict: 'BEARISH',
      description: `RSI is at ${rsiCurrent.toFixed(1)} (>= ${params.rsiOverbought}), indicating overheated conditions vulnerable to rejection.`,
      weight: rsiWeight,
      contributionScore: -rsiWeight,
    });
  } else if (rsiCurrent > 50 && rsiCurrent > rsiPrev) {
    bullishWeight += rsiWeight * 0.5;
    breakdown.push({
      name: 'RSI Momentum',
      verdict: 'BULLISH',
      description: `RSI at ${rsiCurrent.toFixed(1)} is in the upper bull half and expanding upwards.`,
      weight: rsiWeight,
      contributionScore: +(rsiWeight * 0.5),
    });
  } else if (rsiCurrent < 50 && rsiCurrent < rsiPrev) {
    bearishWeight += rsiWeight * 0.5;
    breakdown.push({
      name: 'RSI Momentum',
      verdict: 'BEARISH',
      description: `RSI at ${rsiCurrent.toFixed(1)} is in the lower bear half and drifting downwards.`,
      weight: rsiWeight,
      contributionScore: -(rsiWeight * 0.5),
    });
  } else {
    breakdown.push({
      name: 'RSI Neutral',
      verdict: 'NEUTRAL',
      description: `RSI at ${rsiCurrent.toFixed(1)} is balanced within the neutral band.`,
      weight: rsiWeight,
      contributionScore: 0,
    });
  }

  // --- CHECK 2: EMA Alignment & Cross (Weight: 30) ---
  const emaWeight = 30;
  const isGoldenCross = emaFastPrev <= emaSlowPrev && emaFast > emaSlow;
  const isDeathCross = emaFastPrev >= emaSlowPrev && emaFast < emaSlow;
  const isBullishEmaStack = emaFast > emaSlow && currentPrice > emaTrend;
  const isBearishEmaStack = emaFast < emaSlow && currentPrice < emaTrend;

  if (isGoldenCross) {
    bullishWeight += emaWeight;
    breakdown.push({
      name: 'EMA Fast/Slow Golden Cross',
      verdict: 'BULLISH',
      description: `Fast EMA(${params.emaFastPeriod}) crossed above Slow EMA(${params.emaSlowPeriod}) at ${emaFast.toFixed(2)}. Strong bullish momentum shift.`,
      weight: emaWeight,
      contributionScore: +emaWeight,
    });
  } else if (isDeathCross) {
    bearishWeight += emaWeight;
    breakdown.push({
      name: 'EMA Fast/Slow Death Cross',
      verdict: 'BEARISH',
      description: `Fast EMA(${params.emaFastPeriod}) crossed below Slow EMA(${params.emaSlowPeriod}) at ${emaFast.toFixed(2)}. Strong bearish momentum shift.`,
      weight: emaWeight,
      contributionScore: -emaWeight,
    });
  } else if (isBullishEmaStack) {
    bullishWeight += emaWeight * 0.7;
    breakdown.push({
      name: 'EMA Trend Alignment',
      verdict: 'BULLISH',
      description: `Price ($${currentPrice.toFixed(2)}) is above EMA(${params.emaTrendPeriod}) with Fast EMA leading above Slow EMA.`,
      weight: emaWeight,
      contributionScore: +(emaWeight * 0.7),
    });
  } else if (isBearishEmaStack) {
    bearishWeight += emaWeight * 0.7;
    breakdown.push({
      name: 'EMA Trend Alignment',
      verdict: 'BEARISH',
      description: `Price ($${currentPrice.toFixed(2)}) is below EMA(${params.emaTrendPeriod}) with Fast EMA trailing below Slow EMA.`,
      weight: emaWeight,
      contributionScore: -(emaWeight * 0.7),
    });
  } else {
    breakdown.push({
      name: 'EMA Trend',
      verdict: 'NEUTRAL',
      description: `Moving averages are consolidating without a directional trend.`,
      weight: emaWeight,
      contributionScore: 0,
    });
  }

  // --- CHECK 3: MACD Convergence / Divergence (Weight: 25) ---
  const macdWeight = 25;
  if (macdLine > macdSignal && macdHist > 0 && macdHist > macdHistPrev) {
    bullishWeight += macdWeight;
    breakdown.push({
      name: 'MACD Bullish Expansion',
      verdict: 'BULLISH',
      description: `MACD line is above Signal with expanding green histogram (+${macdHist.toFixed(2)}).`,
      weight: macdWeight,
      contributionScore: +macdWeight,
    });
  } else if (macdLine < macdSignal && macdHist < 0 && macdHist < macdHistPrev) {
    bearishWeight += macdWeight;
    breakdown.push({
      name: 'MACD Bearish Expansion',
      verdict: 'BEARISH',
      description: `MACD line is below Signal with expanding red histogram (${macdHist.toFixed(2)}).`,
      weight: macdWeight,
      contributionScore: -macdWeight,
    });
  } else if (macdLine > macdSignal) {
    bullishWeight += macdWeight * 0.5;
    breakdown.push({
      name: 'MACD Positive Bias',
      verdict: 'BULLISH',
      description: `MACD line (+${macdLine.toFixed(2)}) remains above Signal line.`,
      weight: macdWeight,
      contributionScore: +(macdWeight * 0.5),
    });
  } else if (macdLine < macdSignal) {
    bearishWeight += macdWeight * 0.5;
    breakdown.push({
      name: 'MACD Negative Bias',
      verdict: 'BEARISH',
      description: `MACD line (${macdLine.toFixed(2)}) remains below Signal line.`,
      weight: macdWeight,
      contributionScore: -(macdWeight * 0.5),
    });
  } else {
    breakdown.push({
      name: 'MACD Equilibrium',
      verdict: 'NEUTRAL',
      description: `MACD is flat near baseline.`,
      weight: macdWeight,
      contributionScore: 0,
    });
  }

  // --- CHECK 4: Bollinger Bands & Volatility (Weight: 10) ---
  const bbWeight = 10;
  if (currentPrice <= bbLower) {
    bullishWeight += bbWeight;
    breakdown.push({
      name: 'Bollinger Band Support',
      verdict: 'BULLISH',
      description: `Price tested lower Bollinger Band ($${bbLower.toFixed(2)}), suggesting mean-reversion upside.`,
      weight: bbWeight,
      contributionScore: +bbWeight,
    });
  } else if (currentPrice >= bbUpper) {
    bearishWeight += bbWeight;
    breakdown.push({
      name: 'Bollinger Band Resistance',
      verdict: 'BEARISH',
      description: `Price tested upper Bollinger Band ($${bbUpper.toFixed(2)}), suggesting mean-reversion downside.`,
      weight: bbWeight,
      contributionScore: -bbWeight,
    });
  } else {
    breakdown.push({
      name: 'Bollinger Mid-Channel',
      verdict: 'NEUTRAL',
      description: `Price is trading comfortably inside Bollinger Bands ($${bbLower.toFixed(2)} - $${bbUpper.toFixed(2)}).`,
      weight: bbWeight,
      contributionScore: 0,
    });
  }

  // --- CHECK 5: Volume Confirmation (Weight: 10) ---
  const volWeight = 10;
  const isHighVolume = currentVolume > avgVolume * 1.2;
  if (isHighVolume && bullishWeight > bearishWeight) {
    bullishWeight += volWeight;
    breakdown.push({
      name: 'Volume Spike Confirmation',
      verdict: 'BULLISH',
      description: `Volume is ${(currentVolume / avgVolume).toFixed(1)}x the 20-period average, validating bullish pressure.`,
      weight: volWeight,
      contributionScore: +volWeight,
    });
  } else if (isHighVolume && bearishWeight > bullishWeight) {
    bearishWeight += volWeight;
    breakdown.push({
      name: 'Volume Spike Confirmation',
      verdict: 'BEARISH',
      description: `Volume is ${(currentVolume / avgVolume).toFixed(1)}x the 20-period average, validating bearish sell pressure.`,
      weight: volWeight,
      contributionScore: -volWeight,
    });
  } else {
    breakdown.push({
      name: 'Volume Level',
      verdict: 'NEUTRAL',
      description: `Volume is within normal statistical baseline.`,
      weight: volWeight,
      contributionScore: 0,
    });
  }

  // Normalize scores to 0 - 100
  const normalizedBullish = Math.min(100, Math.round((bullishWeight / maxPossibleWeight) * 100));
  const normalizedBearish = Math.min(100, Math.round((bearishWeight / maxPossibleWeight) * 100));

  let finalType: SignalType = 'HOLD';
  let finalConfidence = 0;
  let summary = '';

  if (
    normalizedBullish >= params.minConfidenceThreshold &&
    normalizedBullish > normalizedBearish + 15
  ) {
    finalType = 'BUY';
    finalConfidence = normalizedBullish;
    summary = `Bullish confluence confirmed at ${finalConfidence}% confidence. Indicators show strong momentum and positive trend alignment.`;
  } else if (
    normalizedBearish >= params.minConfidenceThreshold &&
    normalizedBearish > normalizedBullish + 15
  ) {
    finalType = 'SELL';
    finalConfidence = normalizedBearish;
    summary = `Bearish confluence confirmed at ${finalConfidence}% confidence. Indicators signal downside risk and overbought/exhaustion conditions.`;
  } else {
    finalType = 'HOLD';
    finalConfidence = Math.max(normalizedBullish, normalizedBearish);
    summary = `Market in consolidation or conflicting signals (Bull: ${normalizedBullish}%, Bear: ${normalizedBearish}%). Minimum confidence threshold of ${params.minConfidenceThreshold}% not met.`;
  }

  // Dynamic ATR-based Stop-Loss & Take-Profit targets
  const suggestedStopLoss =
    finalType === 'BUY'
      ? Math.max(0, currentPrice - atr * params.atrMultiplierSL)
      : currentPrice + atr * params.atrMultiplierSL;

  const suggestedTakeProfit =
    finalType === 'BUY'
      ? currentPrice + atr * params.atrMultiplierTP
      : Math.max(0, currentPrice - atr * params.atrMultiplierTP);

  return {
    symbol,
    timestamp: currentCandle.timestamp,
    type: finalType,
    confidence: finalConfidence,
    price: currentPrice,
    summary,
    indicators: {
      rsi: rsiCurrent,
      emaFast,
      emaSlow,
      emaTrend,
      macdLine,
      macdSignal,
      macdHist,
      bbUpper,
      bbMiddle,
      bbLower,
      atr,
      volumeSma: avgVolume,
    },
    breakdown,
    suggestedStopLoss,
    suggestedTakeProfit,
  };
}
