export type SignalType = 'BUY' | 'SELL' | 'HOLD';

export interface OHLCV {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IndicatorValues {
  rsi?: number;
  emaFast?: number;
  emaSlow?: number;
  emaTrend?: number;
  macdLine?: number;
  macdSignal?: number;
  macdHist?: number;
  bbUpper?: number;
  bbMiddle?: number;
  bbLower?: number;
  atr?: number;
  volumeSma?: number;
}

export interface SignalIndicatorCheck {
  name: string;
  verdict: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  description: string;
  weight: number;
  contributionScore: number;
}

export interface StrategySignal {
  symbol: string;
  timestamp: number;
  type: SignalType;
  confidence: number; // 0 to 100
  price: number;
  summary: string;
  indicators: IndicatorValues;
  breakdown: SignalIndicatorCheck[];
  suggestedStopLoss: number;
  suggestedTakeProfit: number;
}

export interface StrategyParams {
  rsiPeriod: number;
  rsiOversold: number;
  rsiOverbought: number;
  emaFastPeriod: number;
  emaSlowPeriod: number;
  emaTrendPeriod: number;
  macdFast: number;
  macdSlow: number;
  macdSignal: number;
  atrPeriod: number;
  atrMultiplierSL: number;
  atrMultiplierTP: number;
  minConfidenceThreshold: number; // e.g. 60%
}

export interface RiskParams {
  startingBalance: number;
  maxRiskPerTradePct: number; // e.g. 2.0%
  maxOpenPositions: number; // e.g. 3
  stopLossPct: number; // e.g. 2.5%
  takeProfitPct: number; // e.g. 5.0%
  maxDrawdownLimitPct: number; // e.g. 15% (emergency pause if hit)
  slippagePct: number; // e.g. 0.05%
  makerFeePct: number; // e.g. 0.02%
  takerFeePct: number; // e.g. 0.075%
  emergencyStopEnabled: boolean;
}

export interface PaperPosition {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  currentPrice: number;
  quantity: number;
  costBasis: number;
  stopLoss: number;
  takeProfit: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  entryTime: number;
  signalConfidence: number;
  entryReason: string;
}

export interface PaperTradeRecord {
  id: string;
  positionId: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  costBasis: number;
  feePaid: number;
  realizedPnl: number;
  realizedPnlPct: number;
  entryTime: number;
  exitTime: number;
  exitReason: 'STOP_LOSS' | 'TAKE_PROFIT' | 'SIGNAL_FLIP' | 'MANUAL_CLOSE' | 'EMERGENCY_STOP' | 'TIME_EXIT';
  signalConfidence: number;
}

export interface VirtualAccount {
  startingBalance: number;
  balance: number; // cash balance
  equity: number; // balance + unrealized PnL
  totalRealizedPnl: number;
  totalRealizedPnlPct: number;
  totalUnrealizedPnl: number;
  totalFeesPaid: number;
  winRate: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  profitFactor: number;
  maxDrawdownPct: number;
  peakEquity: number;
}

export interface BacktestRequest {
  symbol: string;
  timeframe: '1m' | '5m' | '15m' | '1h' | '4h' | '1d';
  days: number;
  strategyParams: StrategyParams;
  riskParams: RiskParams;
}

export interface EquityCurvePoint {
  timestamp: number;
  equity: number;
  balance: number;
  drawdownPct: number;
  price: number;
}

export interface BacktestResult {
  symbol: string;
  timeframe: string;
  periodStart: number;
  periodEnd: number;
  candlesEvaluated: number;
  startingBalance: number;
  endingBalance: number;
  netProfit: number;
  netProfitPct: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  profitFactor: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  avgTradePnl: number;
  avgWinPnl: number;
  avgLossPnl: number;
  riskRewardRatio: number;
  trades: PaperTradeRecord[];
  equityCurve: EquityCurvePoint[];
}

export interface BotState {
  isRunning: boolean;
  isPaused: boolean;
  lastTickTime: number;
  selectedSymbol: string;
  selectedTimeframe: string;
  autoTradeEnabled: boolean;
  lastSignal?: StrategySignal;
  logs: BotLog[];
}

export interface BotLog {
  id: string;
  timestamp: number;
  type: 'INFO' | 'SIGNAL' | 'ORDER' | 'RISK' | 'WARN' | 'ERROR';
  message: string;
}
