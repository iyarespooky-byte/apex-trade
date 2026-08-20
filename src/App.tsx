import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  OHLCV,
  StrategyParams,
  RiskParams,
  StrategySignal,
  PaperPosition,
  PaperTradeRecord,
  VirtualAccount,
} from './types/trading';
import { DEFAULT_STRATEGY_PARAMS, evaluateStrategy } from './services/strategy';
import { DEFAULT_RISK_PARAMS, RiskManager } from './services/riskManager';
import { PaperBroker } from './services/paperBroker';
import {
  generateHistoricalCandles,
  generateNextTickCandle,
} from './services/marketData';
import { HeaderBar } from './components/dashboard/HeaderBar';
import { MetricsGrid } from './components/dashboard/MetricsGrid';
import { TradingChart } from './components/dashboard/TradingChart';
import { SignalWidget } from './components/dashboard/SignalWidget';
import { PositionsTable } from './components/dashboard/PositionsTable';
import { TradeHistoryTable } from './components/dashboard/TradeHistoryTable';
import { StrategyAndRiskControls } from './components/settings/StrategyAndRiskControls';
import { BacktestStudio } from './components/backtesting/BacktestStudio';
import { DiagnosticsModal } from './components/modals/DiagnosticsModal';
import {
  Activity,
  Sliders,
  History,
  Terminal,
} from 'lucide-react';

export default function App() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'SETTINGS' | 'BACKTEST'>('DASHBOARD');

  // Market & Engine State
  const [symbol, setSymbol] = useState<string>('BTC/USDT');
  const [timeframe, setTimeframe] = useState<string>('15m');
  const [candles, setCandles] = useState<OHLCV[]>(() =>
    generateHistoricalCandles('BTC/USDT', '15m', 150)
  );

  // Strategy & Risk Parameters
  const [strategyParams, setStrategyParams] = useState<StrategyParams>(DEFAULT_STRATEGY_PARAMS);
  const [riskParams, setRiskParams] = useState<RiskParams>(DEFAULT_RISK_PARAMS);

  // Execution & Broker State
  const brokerRef = useRef<PaperBroker>(new PaperBroker(10000, DEFAULT_RISK_PARAMS));
  const riskManagerRef = useRef<RiskManager>(new RiskManager(DEFAULT_RISK_PARAMS));

  const [account, setAccount] = useState<VirtualAccount>(() => brokerRef.current.getAccount());
  const [openPositions, setOpenPositions] = useState<PaperPosition[]>([]);
  const [tradeHistory, setTradeHistory] = useState<PaperTradeRecord[]>([]);
  const [currentSignal, setCurrentSignal] = useState<StrategySignal | null>(null);

  // Bot automation state
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [autoTrade, setAutoTrade] = useState<boolean>(true);
  const [emergencyStop, setEmergencyStop] = useState<boolean>(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState<boolean>(false);

  // Activity Logs
  const [logs, setLogs] = useState<{ id: string; time: string; msg: string; type: string }>([
    {
      id: 'init-1',
      time: new Date().toLocaleTimeString(),
      msg: 'APEX Alpha Trading Core initialized with $10,000 portfolio balance.',
      type: 'INFO',
    },
    {
      id: 'init-2',
      time: new Date().toLocaleTimeString(),
      msg: 'Multi-factor Confluence Algorithm active: EMA, RSI, MACD & ATR Trailing Stop.',
      type: 'INFO',
    },
  ]);

  const addLog = useCallback((msg: string, type: 'INFO' | 'ORDER' | 'SIGNAL' | 'WARN' | 'ERROR' = 'INFO') => {
    setLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random()}`,
        time: new Date().toLocaleTimeString(),
        msg,
        type,
      },
      ...prev.slice(0, 40),
    ]);
  }, []);

  // Update risk manager params whenever risk params change
  useEffect(() => {
    riskManagerRef.current.updateParams(riskParams);
  }, [riskParams]);

  // Handle symbol or timeframe change
  const handleSelectSymbol = (newSymbol: string) => {
    setSymbol(newSymbol);
    const newCandles = generateHistoricalCandles(newSymbol, timeframe, 150);
    setCandles(newCandles);
    addLog(`Switched active pair to ${newSymbol}`, 'INFO');
  };

  const handleSelectTimeframe = (newTf: string) => {
    setTimeframe(newTf);
    const newCandles = generateHistoricalCandles(symbol, newTf, 150);
    setCandles(newCandles);
    addLog(`Switched timeframe to ${newTf}`, 'INFO');
  };

  // Reset Virtual Account
  const handleResetBalance = () => {
    brokerRef.current.resetAccount(riskParams.startingBalance);
    setAccount(brokerRef.current.getAccount());
    setOpenPositions([]);
    setTradeHistory([]);
    addLog(`Virtual balance reset to $${riskParams.startingBalance.toLocaleString()} USDT.`, 'WARN');
  };

  // Emergency Kill Switch
  const handleEmergencyStop = () => {
    const isNowStopped = !emergencyStop;
    setEmergencyStop(isNowStopped);
    const updatedRisk = { ...riskParams, emergencyStopEnabled: isNowStopped };
    setRiskParams(updatedRisk);
    riskManagerRef.current.updateParams(updatedRisk);

    if (isNowStopped) {
      // Immediately close all open positions
      const currentPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
      const closed = brokerRef.current.closeAllPositions(currentPrice);
      setOpenPositions([]);
      setTradeHistory(brokerRef.current.getTradeHistory());
      setAccount(brokerRef.current.getAccount());
      addLog(`EMERGENCY KILL SWITCH TRIPPED: Closed ${closed.length} active positions. Bot halted.`, 'ERROR');
    } else {
      addLog('Emergency Kill Switch disengaged. Trading resumed.', 'INFO');
    }
  };

  // Manual Position Close
  const handleClosePosition = (id: string) => {
    const currentPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
    const closed = brokerRef.current.closePositionManually(id, currentPrice, 'MANUAL_CLOSE');
    if (closed) {
      setOpenPositions(brokerRef.current.getOpenPositions());
      setTradeHistory(brokerRef.current.getTradeHistory());
      setAccount(brokerRef.current.getAccount());
      addLog(`Manual close executed for ${closed.symbol}: Net PnL $${closed.realizedPnl.toFixed(2)}`, 'ORDER');
    }
  };

  // Manual Simulate Buy / Sell button
  const handleManualTrade = (type: 'BUY' | 'SELL') => {
    if (!currentSignal || emergencyStop) return;
    const simulatedSignal: StrategySignal = {
      ...currentSignal,
      type,
      confidence: 85,
    };

    const riskCheck = riskManagerRef.current.evaluateTradeRisk(
      simulatedSignal,
      account,
      openPositions
    );

    if (riskCheck.isApproved) {
      const pos = brokerRef.current.openPosition(
        simulatedSignal,
        riskCheck.calculatedQuantity,
        riskCheck.calculatedStopLoss,
        riskCheck.calculatedTakeProfit
      );
      if (pos) {
        riskManagerRef.current.recordTradeExecution(symbol);
        setOpenPositions(brokerRef.current.getOpenPositions());
        setAccount(brokerRef.current.getAccount());
        addLog(
          `Manual ${type} order filled: ${pos.quantity} ${symbol} @ $${pos.entryPrice.toFixed(2)} (Cost: $${pos.costBasis.toFixed(2)})`,
          'ORDER'
        );
      }
    } else {
      addLog(`Order rejected by Risk Manager: ${riskCheck.rejectReason}`, 'WARN');
    }
  };

  // Main Live Trading & Tick Loop
  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setCandles((prev) => {
        if (prev.length === 0) return prev;
        const last = prev[prev.length - 1];
        const { updatedCandles, ticker } = generateNextTickCandle(last, timeframe);
        const nextCandles = updatedCandles(prev);

        // 1. Process broker tick for SL/TP triggers
        const tickRes = brokerRef.current.onPriceTick(symbol, ticker.price, ticker.timestamp);
        if (tickRes.closedTrades.length > 0) {
          tickRes.closedTrades.forEach((t) => {
            addLog(
              `Position closed via ${t.exitReason}: ${t.symbol} @ $${t.exitPrice.toFixed(2)} (PnL: $${t.realizedPnl.toFixed(2)})`,
              t.realizedPnl >= 0 ? 'ORDER' : 'WARN'
            );
          });
          setTradeHistory(brokerRef.current.getTradeHistory());
        }

        // 2. Evaluate Strategy Signal
        const signal = evaluateStrategy(symbol, nextCandles, strategyParams);
        setCurrentSignal(signal);

        // 3. Automated Execution Engine
        const currentAccount = brokerRef.current.getAccount();
        const currentPositions = brokerRef.current.getOpenPositions();

        if (
          autoTrade &&
          !emergencyStop &&
          signal.type === 'BUY' &&
          signal.confidence >= strategyParams.minConfidenceThreshold
        ) {
          const riskCheck = riskManagerRef.current.evaluateTradeRisk(
            signal,
            currentAccount,
            currentPositions
          );

          if (riskCheck.isApproved && riskCheck.calculatedQuantity > 0) {
            const pos = brokerRef.current.openPosition(
              signal,
              riskCheck.calculatedQuantity,
              riskCheck.calculatedStopLoss,
              riskCheck.calculatedTakeProfit
            );
            if (pos) {
              riskManagerRef.current.recordTradeExecution(symbol);
              addLog(
                `[AUTO-EXECUTE] ${signal.type} ${pos.quantity} ${symbol} @ $${pos.entryPrice.toFixed(2)} | SL: $${pos.stopLoss.toFixed(2)} TP: $${pos.takeProfit.toFixed(2)} (Conf: ${signal.confidence}%)`,
                'ORDER'
              );
            }
          }
        }

        // Update state
        setOpenPositions(brokerRef.current.getOpenPositions());
        setAccount(brokerRef.current.getAccount());

        return nextCandles;
      });
    }, 1500); // 1.5s live tick interval

    return () => clearInterval(interval);
  }, [isRunning, autoTrade, emergencyStop, symbol, timeframe, strategyParams, addLog]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* Top Navigation & Status Bar */}
      <HeaderBar
        isRunning={isRunning}
        onToggleRun={() => {
          setIsRunning(!isRunning);
          addLog(isRunning ? 'Engine paused.' : 'Engine started live tick processing.', 'INFO');
        }}
        autoTrade={autoTrade}
        onToggleAutoTrade={() => {
          setAutoTrade(!autoTrade);
          addLog(`Auto-execution mode set to ${!autoTrade ? 'ACTIVE' : 'OFF'}`, 'INFO');
        }}
        emergencyStop={emergencyStop}
        onEmergencyStop={handleEmergencyStop}
        selectedSymbol={symbol}
        onSelectSymbol={handleSelectSymbol}
        selectedTimeframe={timeframe}
        onSelectTimeframe={handleSelectTimeframe}
        onResetBalance={handleResetBalance}
        onRunDiagnostics={() => setDiagnosticsOpen(true)}
        diagnosticsOpen={diagnosticsOpen}
      />

      {/* Main Container */}
      <main className="flex-1 px-4 py-4 sm:px-6 space-y-4 max-w-[1600px] mx-auto w-full">
        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
          <div className="flex items-center gap-2">
            <button
              id="tab-dashboard"
              onClick={() => setActiveTab('DASHBOARD')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                activeTab === 'DASHBOARD'
                  ? 'bg-zinc-800 text-emerald-400 border border-zinc-700 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>LIVE TRADING DESK</span>
            </button>

            <button
              id="tab-settings"
              onClick={() => setActiveTab('SETTINGS')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                activeTab === 'SETTINGS'
                  ? 'bg-zinc-800 text-emerald-400 border border-zinc-700 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>STRATEGY & RISK RULES</span>
            </button>

            <button
              id="tab-backtest"
              onClick={() => setActiveTab('BACKTEST')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                activeTab === 'BACKTEST'
                  ? 'bg-zinc-800 text-purple-400 border border-zinc-700 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>HISTORICAL BACKTESTER</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-zinc-500">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500"></span>
            <span>BACKEND TRADING CORE ACTIVE</span>
          </div>
        </div>

        {/* Telemetry Grid (Always visible for fast account overview) */}
        <MetricsGrid account={account} />

        {/* Dynamic Tab Content */}
        {activeTab === 'DASHBOARD' && (
          <div className="space-y-4">
            {/* Upper Section: Chart + Confluence Signal Widget */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <TradingChart
                  candles={candles}
                  symbol={symbol}
                  openPositions={openPositions}
                />
              </div>
              <div className="lg:col-span-1">
                <SignalWidget
                  signal={currentSignal}
                  minConfidenceThreshold={strategyParams.minConfidenceThreshold}
                  onExecuteManualTrade={handleManualTrade}
                  canExecuteTrade={!emergencyStop && openPositions.length < riskParams.maxOpenPositions}
                  symbol={symbol}
                  timeframe={timeframe}
                />
              </div>
            </div>

            {/* Lower Section: Active Positions + Closed Trade Ledger */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <PositionsTable
                positions={openPositions}
                onClosePosition={handleClosePosition}
                onCloseAll={() => {
                  const currentPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
                  brokerRef.current.closeAllPositions(currentPrice);
                  setOpenPositions([]);
                  setTradeHistory(brokerRef.current.getTradeHistory());
                  setAccount(brokerRef.current.getAccount());
                  addLog('All active positions closed manually.', 'WARN');
                }}
              />

              <TradeHistoryTable trades={tradeHistory} />
            </div>

            {/* Activity Stream Terminal Log */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2 mb-2 text-zinc-400">
                <div className="flex items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-bold text-white">ENGINE EVENT & EXECUTION LOGS</span>
                </div>
                <span className="text-[10px] text-zinc-500">{logs.length} events logged</span>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                {logs.map((l) => (
                  <div key={l.id} className="flex items-start gap-2 text-[11px]">
                    <span className="text-zinc-500 shrink-0">[{l.time}]</span>
                    <span
                      className={`font-bold shrink-0 ${
                        l.type === 'ORDER'
                          ? 'text-cyan-400'
                          : l.type === 'WARN'
                          ? 'text-amber-400'
                          : l.type === 'ERROR'
                          ? 'text-rose-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      [{l.type}]
                    </span>
                    <span className="text-zinc-300">{l.msg}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'SETTINGS' && (
          <StrategyAndRiskControls
            strategyParams={strategyParams}
            onUpdateStrategy={setStrategyParams}
            riskParams={riskParams}
            onUpdateRisk={setRiskParams}
          />
        )}

        {activeTab === 'BACKTEST' && (
          <BacktestStudio
            symbol={symbol}
            strategyParams={strategyParams}
            riskParams={riskParams}
          />
        )}
      </main>

      {/* Diagnostics / Test Suite Modal */}
      <DiagnosticsModal
        isOpen={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
      />

      {/* Footer Disclaimer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 px-6 py-3 text-center text-xs text-zinc-500 font-mono">
        PAPER TRADING PROTOCOL • SIMULATED ASSETS ONLY • NO REAL CURRENCY OR LIVE EXCHANGE ACCOUNTS CONNECTED
      </footer>
    </div>
  );
}
