import {
  calculateRSI,
  calculateEMA,
  calculateMACD,
  calculateATR,
  calculateBollingerBands,
} from '../services/indicators';
import { evaluateStrategy, DEFAULT_STRATEGY_PARAMS } from '../services/strategy';
import { RiskManager, DEFAULT_RISK_PARAMS } from '../services/riskManager';
import { PaperBroker } from '../services/paperBroker';
import { generateHistoricalCandles } from '../services/marketData';
import { runBacktest } from '../services/backtester';
import { OHLCV, StrategySignal } from '../types/trading';

export function runAllTests(): { name: string; passed: boolean; message?: string }[] {
  const results: { name: string; passed: boolean; message?: string }[] = [];

  // Test 1: EMA Calculation
  try {
    const prices = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
    const ema3 = calculateEMA(prices, 3);
    const lastEma = ema3[ema3.length - 1];
    if (lastEma !== undefined && lastEma > 18 && lastEma < 20) {
      results.push({ name: 'EMA Calculation', passed: true });
    } else {
      results.push({ name: 'EMA Calculation', passed: false, message: `Expected ~19, got ${lastEma}` });
    }
  } catch (err: any) {
    results.push({ name: 'EMA Calculation', passed: false, message: err.message });
  }

  // Test 2: RSI Calculation Boundary (0 - 100)
  try {
    const candles = generateHistoricalCandles('BTC/USDT', '15m', 100);
    const closes = candles.map((c) => c.close);
    const rsi = calculateRSI(closes, 14);
    const validRsi = rsi.filter((v): v is number => v !== undefined);
    const allInRange = validRsi.every((v) => v >= 0 && v <= 100);
    if (validRsi.length > 0 && allInRange) {
      results.push({ name: 'RSI Boundaries (0-100)', passed: true });
    } else {
      results.push({ name: 'RSI Boundaries (0-100)', passed: false, message: 'RSI values out of range' });
    }
  } catch (err: any) {
    results.push({ name: 'RSI Boundaries (0-100)', passed: false, message: err.message });
  }

  // Test 3: MACD Histogram Relationship (MACD Line - Signal = Histogram)
  try {
    const closes = Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 5) * 10);
    const macd = calculateMACD(closes, 12, 26, 9);
    let macdMathValid = true;
    for (let i = 0; i < closes.length; i++) {
      if (macd.macdLine[i] !== undefined && macd.signalLine[i] !== undefined && macd.histogram[i] !== undefined) {
        const expectedHist = macd.macdLine[i]! - macd.signalLine[i]!;
        if (Math.abs(expectedHist - macd.histogram[i]!) > 0.0001) {
          macdMathValid = false;
          break;
        }
      }
    }
    results.push({ name: 'MACD Mathematical Consistency', passed: macdMathValid });
  } catch (err: any) {
    results.push({ name: 'MACD Mathematical Consistency', passed: false, message: err.message });
  }

  // Test 4: Risk Sizing Calculation
  try {
    const riskManager = new RiskManager({
      ...DEFAULT_RISK_PARAMS,
      startingBalance: 10000,
      maxRiskPerTradePct: 2.0, // $200 risk
    });

    const dummySignal: StrategySignal = {
      symbol: 'BTC/USDT',
      timestamp: Date.now(),
      type: 'BUY',
      confidence: 75,
      price: 60000,
      summary: 'Test buy',
      indicators: {},
      breakdown: [],
      suggestedStopLoss: 58000, // $2,000 risk per unit -> Qty should be 200 / 2000 = 0.1 BTC
      suggestedTakeProfit: 64000,
    };

    const mockAccount = {
      startingBalance: 10000,
      balance: 10000,
      equity: 10000,
      totalRealizedPnl: 0,
      totalRealizedPnlPct: 0,
      totalUnrealizedPnl: 0,
      totalFeesPaid: 0,
      winRate: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      profitFactor: 1,
      maxDrawdownPct: 0,
      peakEquity: 10000,
    };

    const check = riskManager.evaluateTradeRisk(dummySignal, mockAccount, []);
    const isQtyCorrect = Math.abs(check.calculatedQuantity - 0.1) < 0.01;

    results.push({
      name: 'Risk Manager Position Sizing',
      passed: check.isApproved && isQtyCorrect,
      message: check.isApproved ? undefined : check.rejectReason,
    });
  } catch (err: any) {
    results.push({ name: 'Risk Manager Position Sizing', passed: false, message: err.message });
  }

  // Test 5: Paper Broker Execution & P&L
  try {
    const broker = new PaperBroker(10000, {
      ...DEFAULT_RISK_PARAMS,
      slippagePct: 0,
      takerFeePct: 0,
    });

    const signal: StrategySignal = {
      symbol: 'BTC/USDT',
      timestamp: Date.now(),
      type: 'BUY',
      confidence: 80,
      price: 50000,
      summary: 'Buy signal',
      indicators: {},
      breakdown: [],
      suggestedStopLoss: 48000,
      suggestedTakeProfit: 55000,
    };

    // Open position: 0.1 BTC @ $50,000 = $5,000 cost
    const pos = broker.openPosition(signal, 0.1, 48000, 55000);
    const tickResult = broker.onPriceTick('BTC/USDT', 55000); // Hits Take Profit!

    const trade = broker.getTradeHistory()[0];
    const expectedPnl = (55000 - 50000) * 0.1; // +$500
    const passed = pos !== null && trade && Math.abs(trade.realizedPnl - expectedPnl) < 1;

    results.push({
      name: 'Paper Broker TP Execution & Realized P&L',
      passed,
      message: trade ? `PnL: $${trade.realizedPnl}` : 'No trade executed',
    });
  } catch (err: any) {
    results.push({ name: 'Paper Broker TP Execution & Realized P&L', passed: false, message: err.message });
  }

  // Test 6: Walk-Forward Backtester
  try {
    const candles = generateHistoricalCandles('BTC/USDT', '15m', 150);
    const res = runBacktest('BTC/USDT', '15m', candles, DEFAULT_STRATEGY_PARAMS, DEFAULT_RISK_PARAMS);
    const passed = res.candlesEvaluated === 150 && res.equityCurve.length > 0;
    results.push({
      name: 'Historical Backtester Execution',
      passed,
      message: `Trades: ${res.totalTrades}, Return: ${res.netProfitPct}%`,
    });
  } catch (err: any) {
    results.push({ name: 'Historical Backtester Execution', passed: false, message: err.message });
  }

  return results;
}
