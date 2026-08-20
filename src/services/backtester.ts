import {
  OHLCV,
  StrategyParams,
  RiskParams,
  BacktestResult,
  EquityCurvePoint,
} from '../types/trading';
import { evaluateStrategy } from './strategy';
import { RiskManager } from './riskManager';
import { PaperBroker } from './paperBroker';

/**
 * Runs a deterministic walk-forward backtest across historical OHLCV candles
 * strictly preventing lookahead bias.
 */
export function runBacktest(
  symbol: string,
  timeframe: string,
  candles: OHLCV[],
  strategyParams: StrategyParams,
  riskParams: RiskParams
): BacktestResult {
  if (candles.length < 60) {
    throw new Error('Backtester requires at least 60 historical candles to evaluate strategy.');
  }

  const broker = new PaperBroker(riskParams.startingBalance, riskParams);
  const riskManager = new RiskManager(riskParams);
  const equityCurve: EquityCurvePoint[] = [];

  const minWarmup = Math.max(
    strategyParams.emaTrendPeriod,
    strategyParams.macdSlow + strategyParams.macdSignal,
    50
  );

  let peakEquity = riskParams.startingBalance;
  let maxDrawdownPct = 0;
  const equityReturns: number[] = [];

  // Iterate chronologically through candles
  for (let i = minWarmup; i < candles.length; i++) {
    const historicalSlice = candles.slice(0, i + 1);
    const currentCandle = candles[i];
    const currentPrice = currentCandle.close;

    // 1. Process price tick for active open positions (SL/TP check)
    broker.onPriceTick(symbol, currentPrice, currentCandle.timestamp);

    // 2. Evaluate strategy on historical slice only (no future leak)
    const signal = evaluateStrategy(symbol, historicalSlice, strategyParams);

    const account = broker.getAccount();
    const openPositions = broker.getOpenPositions();

    // 3. Signal evaluation
    if (signal.type === 'BUY' && signal.confidence >= strategyParams.minConfidenceThreshold) {
      const riskCheck = riskManager.evaluateTradeRisk(signal, account, openPositions);
      if (riskCheck.isApproved && riskCheck.calculatedQuantity > 0) {
        broker.openPosition(
          signal,
          riskCheck.calculatedQuantity,
          riskCheck.calculatedStopLoss,
          riskCheck.calculatedTakeProfit
        );
      }
    } else if (signal.type === 'SELL' && openPositions.length > 0) {
      // Signal flip exit
      const longPos = openPositions.find((p) => p.symbol === symbol && p.side === 'LONG');
      if (longPos) {
        broker.closePositionManually(longPos.id, currentPrice, 'SIGNAL_FLIP');
      }
    }

    // 4. Record equity curve snapshot
    const currentAccount = broker.getAccount();
    if (currentAccount.equity > peakEquity) {
      peakEquity = currentAccount.equity;
    }
    const currentDd =
      peakEquity > 0 ? ((peakEquity - currentAccount.equity) / peakEquity) * 100 : 0;
    if (currentDd > maxDrawdownPct) {
      maxDrawdownPct = currentDd;
    }

    if (equityCurve.length > 0) {
      const prevEq = equityCurve[equityCurve.length - 1].equity;
      equityReturns.push((currentAccount.equity - prevEq) / prevEq);
    }

    equityCurve.push({
      timestamp: currentCandle.timestamp,
      equity: Math.round(currentAccount.equity * 100) / 100,
      balance: Math.round(currentAccount.balance * 100) / 100,
      drawdownPct: Math.round(currentDd * 100) / 100,
      price: currentPrice,
    });
  }

  // Force close any remaining open positions at the final bar price
  const finalPrice = candles[candles.length - 1].close;
  broker.closeAllPositions(finalPrice);

  const finalAccount = broker.getAccount();
  const trades = broker.getTradeHistory();

  const netProfit = finalAccount.totalRealizedPnl;
  const netProfitPct = (netProfit / riskParams.startingBalance) * 100;

  // Calculate Sharpe Ratio (assuming 0% risk free rate for simplicity)
  let sharpeRatio = 0;
  if (equityReturns.length > 1) {
    const meanReturn = equityReturns.reduce((a, b) => a + b, 0) / equityReturns.length;
    const variance =
      equityReturns.reduce((a, b) => a + Math.pow(b - meanReturn, 2), 0) /
      (equityReturns.length - 1);
    const stdDev = Math.sqrt(variance);
    // Annualize based on timeframe (approx 365 periods)
    if (stdDev > 0) {
      sharpeRatio = (meanReturn / stdDev) * Math.sqrt(365);
    }
  }

  // Average trade metrics
  let totalWinAmount = 0;
  let totalLossAmount = 0;
  trades.forEach((t) => {
    if (t.realizedPnl > 0) totalWinAmount += t.realizedPnl;
    else totalLossAmount += Math.abs(t.realizedPnl);
  });

  const avgWinPnl =
    finalAccount.winningTrades > 0 ? totalWinAmount / finalAccount.winningTrades : 0;
  const avgLossPnl =
    finalAccount.losingTrades > 0 ? totalLossAmount / finalAccount.losingTrades : 0;
  const riskRewardRatio = avgLossPnl > 0 ? avgWinPnl / avgLossPnl : 0;
  const avgTradePnl = trades.length > 0 ? netProfit / trades.length : 0;

  return {
    symbol,
    timeframe,
    periodStart: candles[0].timestamp,
    periodEnd: candles[candles.length - 1].timestamp,
    candlesEvaluated: candles.length,
    startingBalance: riskParams.startingBalance,
    endingBalance: Math.round(finalAccount.balance * 100) / 100,
    netProfit: Math.round(netProfit * 100) / 100,
    netProfitPct: Math.round(netProfitPct * 100) / 100,
    totalTrades: trades.length,
    winningTrades: finalAccount.winningTrades,
    losingTrades: finalAccount.losingTrades,
    winRate: Math.round(finalAccount.winRate * 100) / 100,
    profitFactor: Math.round(finalAccount.profitFactor * 100) / 100,
    maxDrawdownPct: Math.round(maxDrawdownPct * 100) / 100,
    sharpeRatio: Math.round(sharpeRatio * 100) / 100,
    avgTradePnl: Math.round(avgTradePnl * 100) / 100,
    avgWinPnl: Math.round(avgWinPnl * 100) / 100,
    avgLossPnl: Math.round(avgLossPnl * 100) / 100,
    riskRewardRatio: Math.round(riskRewardRatio * 100) / 100,
    trades,
    equityCurve,
  };
}
