import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { dbService } from './src/server/db';
import { analyzeMarketWithAI } from './src/server/geminiAdvisor';
import { DEFAULT_STRATEGY_PARAMS, evaluateStrategy } from './src/services/strategy';
import { DEFAULT_RISK_PARAMS, RiskManager } from './src/services/riskManager';
import { PaperBroker } from './src/services/paperBroker';
import { generateHistoricalCandles } from './src/services/marketData';
import { OHLCV, StrategyParams, RiskParams, StrategySignal } from './src/types/trading';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Server-side Engine State
let isBotRunning = true;
let isAutoTradeEnabled = true;
let isEmergencyStop = false;
let currentSymbol = 'BTC/USDT';
let currentTimeframe = '15m';
let strategyParams: StrategyParams = { ...DEFAULT_STRATEGY_PARAMS };
let riskParams: RiskParams = { ...DEFAULT_RISK_PARAMS };

const broker = new PaperBroker(riskParams.startingBalance, riskParams);
const riskManager = new RiskManager(riskParams);

// ==========================================
// API ROUTES
// ==========================================

// Health Check
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'online',
    service: 'APEX Paper Trading Core API',
    mode: 'PAPER_TRADING_ONLY',
    timestamp: Date.now(),
    uptime: process.uptime(),
  });
});

// Bot Status & Controls
app.get('/api/v1/bot/status', (req: Request, res: Response) => {
  const account = broker.getAccount();
  const positions = broker.getOpenPositions();
  const trades = broker.getTradeHistory();

  res.json({
    isRunning: isBotRunning,
    autoTrade: isAutoTradeEnabled,
    emergencyStop: isEmergencyStop,
    activeSymbol: currentSymbol,
    activeTimeframe: currentTimeframe,
    uptimeSeconds: Math.round(process.uptime()),
    openPositionsCount: positions.length,
    totalTradesCount: trades.length,
    accountSummary: {
      balance: account.balance,
      equity: account.equity,
      unrealizedPnl: account.totalUnrealizedPnl,
      realizedPnl: account.totalRealizedPnl,
      winRate: account.winRate,
      maxDrawdownPct: account.maxDrawdownPct,
    },
  });
});

app.post('/api/v1/bot/start', (req: Request, res: Response) => {
  isBotRunning = true;
  dbService.addLog('INFO', 'Bot live execution resumed via API.');
  res.json({ status: 'success', message: 'Bot started', isRunning: true });
});

app.post('/api/v1/bot/stop', (req: Request, res: Response) => {
  isBotRunning = false;
  dbService.addLog('INFO', 'Bot live execution paused via API.');
  res.json({ status: 'success', message: 'Bot paused', isRunning: false });
});

app.post('/api/v1/bot/toggle-auto-trade', (req: Request, res: Response) => {
  isAutoTradeEnabled = !isAutoTradeEnabled;
  dbService.addLog('INFO', `Auto-Trade toggled to ${isAutoTradeEnabled ? 'ENABLED' : 'DISABLED'}`);
  res.json({ status: 'success', autoTrade: isAutoTradeEnabled });
});

app.post('/api/v1/bot/kill-switch', (req: Request, res: Response) => {
  isEmergencyStop = !isEmergencyStop;
  riskParams.emergencyStopEnabled = isEmergencyStop;
  riskManager.updateParams(riskParams);

  let closedCount = 0;
  if (isEmergencyStop) {
    const candles = generateHistoricalCandles(currentSymbol, currentTimeframe, 5);
    const lastPrice = candles.length > 0 ? candles[candles.length - 1].close : 65000;
    const closed = broker.closeAllPositions(lastPrice);
    closedCount = closed.length;
    dbService.addLog('ERROR', `EMERGENCY KILL SWITCH ENGAGED: Liquidated ${closedCount} positions.`);
  } else {
    dbService.addLog('INFO', 'Emergency Kill Switch disengaged.');
  }

  res.json({
    status: 'success',
    emergencyStop: isEmergencyStop,
    closedPositions: closedCount,
    message: isEmergencyStop ? 'EMERGENCY KILL SWITCH ENGAGED' : 'Kill switch reset',
  });
});

// Account Routes
app.get('/api/v1/account', (req: Request, res: Response) => {
  res.json(broker.getAccount());
});

app.post('/api/v1/account/reset', (req: Request, res: Response) => {
  const startingBalance = Number(req.query.starting_balance) || riskParams.startingBalance || 10000;
  broker.resetAccount(startingBalance);
  dbService.clearAll();
  dbService.addLog('WARN', `Account reset to $${startingBalance.toLocaleString()} USDT`);
  res.json(broker.getAccount());
});

// Positions Routes
app.get('/api/v1/positions', (req: Request, res: Response) => {
  res.json(broker.getOpenPositions());
});

app.post('/api/v1/positions/close', (req: Request, res: Response) => {
  const { positionId, currentPrice } = req.body;
  if (!positionId) {
    return res.status(400).json({ error: 'positionId is required' });
  }

  const price = Number(currentPrice) || (generateHistoricalCandles(currentSymbol, currentTimeframe, 2)[1]?.close || 65000);
  const closed = broker.closePositionManually(positionId, price, 'MANUAL_CLOSE');

  if (!closed) {
    return res.status(404).json({ error: 'Position not found or already closed' });
  }

  dbService.addTrade(closed);
  dbService.removePosition(positionId);
  dbService.addLog('ORDER', `Manual close executed for ${closed.symbol} @ $${closed.exitPrice.toFixed(2)} (PnL: $${closed.realizedPnl.toFixed(2)})`);

  res.json({ status: 'success', trade: closed, account: broker.getAccount() });
});

app.post('/api/v1/positions/close-all', (req: Request, res: Response) => {
  const candles = generateHistoricalCandles(currentSymbol, currentTimeframe, 5);
  const lastPrice = candles.length > 0 ? candles[candles.length - 1].close : 65000;
  const closed = broker.closeAllPositions(lastPrice);

  closed.forEach((t) => {
    dbService.addTrade(t);
  });
  dbService.setPositions([]);
  dbService.addLog('WARN', `Closed all ${closed.length} open positions.`);

  res.json({ status: 'success', closedCount: closed.length, account: broker.getAccount() });
});

// Trades History
app.get('/api/v1/trades', (req: Request, res: Response) => {
  res.json(broker.getTradeHistory());
});

// Manual / Automated Trade Execution Endpoint
app.post('/api/v1/trade/open', (req: Request, res: Response) => {
  const { symbol, side, price, confidence, summary } = req.body;
  const targetSymbol = symbol || currentSymbol;
  const tradeSide = side === 'SELL' ? 'SELL' : 'BUY';

  const candles = generateHistoricalCandles(targetSymbol, currentTimeframe, 50);
  const signal = evaluateStrategy(targetSymbol, candles, strategyParams);

  if (confidence) signal.confidence = Number(confidence);
  if (price) signal.price = Number(price);
  if (summary) signal.summary = summary;
  signal.type = tradeSide;

  const account = broker.getAccount();
  const openPositions = broker.getOpenPositions();

  const riskCheck = riskManager.evaluateTradeRisk(signal, account, openPositions);
  if (!riskCheck.isApproved) {
    return res.status(400).json({
      status: 'rejected',
      reason: riskCheck.rejectReason,
    });
  }

  const pos = broker.openPosition(
    signal,
    riskCheck.calculatedQuantity,
    riskCheck.calculatedStopLoss,
    riskCheck.calculatedTakeProfit
  );

  if (!pos) {
    return res.status(400).json({ status: 'error', reason: 'Insufficient balance or execution failure' });
  }

  riskManager.recordTradeExecution(targetSymbol);
  dbService.addPosition(pos);
  dbService.addLog('ORDER', `Opened ${pos.side} ${pos.quantity} ${pos.symbol} @ $${pos.entryPrice.toFixed(2)} (Cost: $${pos.costBasis.toFixed(2)})`);

  res.json({
    status: 'success',
    position: pos,
    account: broker.getAccount(),
  });
});

// Market Data & Signals
app.get('/api/v1/market/klines', async (req: Request, res: Response) => {
  const symbol = (req.query.symbol as string) || currentSymbol;
  const interval = (req.query.interval as string) || currentTimeframe;
  const limit = Math.min(500, Math.max(20, Number(req.query.limit) || 150));

  try {
    const formatted = symbol.replace('/', '').toUpperCase();
    const url = `https://api.binance.com/api/v3/klines?symbol=${formatted}&interval=${interval}&limit=${limit}`;
    const fetchRes = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });

    if (!fetchRes.ok) {
      // Fallback to internal deterministic candle generator if Binance API is unreachable
      const generated = generateHistoricalCandles(symbol, interval, limit);
      return res.json(generated);
    }

    const data = await fetchRes.json();
    const ohlcv: OHLCV[] = data.map((item: any) => ({
      timestamp: item[0],
      open: parseFloat(item[1]),
      high: parseFloat(item[2]),
      low: parseFloat(item[3]),
      close: parseFloat(item[4]),
      volume: parseFloat(item[5]),
    }));

    res.json(ohlcv);
  } catch (err) {
    const fallback = generateHistoricalCandles(symbol, interval, limit);
    res.json(fallback);
  }
});

app.post('/api/v1/market/signal', (req: Request, res: Response) => {
  const symbol = (req.query.symbol as string) || currentSymbol;
  const timeframe = (req.query.interval as string) || currentTimeframe;
  const candles = generateHistoricalCandles(symbol, timeframe, 100);
  const signal = evaluateStrategy(symbol, candles, strategyParams);
  res.json(signal);
});

// Settings
app.get('/api/v1/settings/strategy', (req: Request, res: Response) => {
  res.json(strategyParams);
});

app.post('/api/v1/settings/strategy', (req: Request, res: Response) => {
  strategyParams = { ...strategyParams, ...req.body };
  res.json(strategyParams);
});

app.get('/api/v1/settings/risk', (req: Request, res: Response) => {
  res.json(riskParams);
});

app.post('/api/v1/settings/risk', (req: Request, res: Response) => {
  riskParams = { ...riskParams, ...req.body };
  riskManager.updateParams(riskParams);
  res.json(riskParams);
});

// AI Market Analysis Route (Gemini powered)
app.post('/api/v1/ai/analyze', async (req: Request, res: Response) => {
  try {
    const symbol = (req.body.symbol as string) || currentSymbol;
    const timeframe = (req.body.timeframe as string) || currentTimeframe;
    const candles: OHLCV[] = req.body.candles || generateHistoricalCandles(symbol, timeframe, 60);
    const signal: StrategySignal | null = req.body.signal || evaluateStrategy(symbol, candles, strategyParams);

    const analysis = await analyzeMarketWithAI(
      symbol,
      timeframe,
      candles,
      signal,
      broker.getAccount(),
      broker.getOpenPositions()
    );

    res.json(analysis);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'AI Analysis failed' });
  }
});

// Supabase Status & Configuration
app.get('/api/v1/supabase/status', async (req: Request, res: Response) => {
  const status = dbService.getSupabaseStatus();
  const testRes = status.configured ? await dbService.testSupabaseConnection() : { success: false, message: 'Not configured' };
  res.json({
    ...status,
    connectionTest: testRes,
  });
});

app.post('/api/v1/supabase/config', (req: Request, res: Response) => {
  const { url, key } = req.body;
  if (!url || !key) {
    return res.status(400).json({ error: 'Supabase URL and Key are required.' });
  }

  const result = dbService.initSupabase(url, key);
  res.json(result);
});

app.post('/api/v1/supabase/sync', async (req: Request, res: Response) => {
  const result = await dbService.syncToSupabase();
  res.json(result);
});

// Logs Endpoint
app.get('/api/v1/logs', (req: Request, res: Response) => {
  res.json(dbService.getLogs());
});

// ==========================================
// VITE & STATIC SERVING INTEGRATION
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[APEX Core] Server running on http://0.0.0.0:${PORT}`);
    console.log(`[APEX Core] REST API available at http://0.0.0.0:${PORT}/api/v1`);
  });
}

startServer();
