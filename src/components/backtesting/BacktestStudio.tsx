import React, { useState } from 'react';
import {
  OHLCV,
  StrategyParams,
  RiskParams,
  BacktestResult,
} from '../../types/trading';
import { runBacktest } from '../../services/backtester';
import { generateHistoricalCandles } from '../../services/marketData';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Play,
  TrendingUp,
  TrendingDown,
  Award,
  ShieldAlert,
  Percent,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';

interface BacktestStudioProps {
  symbol: string;
  strategyParams: StrategyParams;
  riskParams: RiskParams;
}

export const BacktestStudio: React.FC<BacktestStudioProps> = ({
  symbol,
  strategyParams,
  riskParams,
}) => {
  const [timeframe, setTimeframe] = useState<string>('15m');
  const [candleCount, setCandleCount] = useState<number>(300);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [result, setResult] = useState<BacktestResult | null>(null);

  const handleRunBacktest = () => {
    setIsRunning(true);
    setTimeout(() => {
      try {
        const historicalCandles = generateHistoricalCandles(symbol, timeframe, candleCount);
        const res = runBacktest(symbol, timeframe, historicalCandles, strategyParams, riskParams);
        setResult(res);
      } catch (err) {
        console.error('Backtest error:', err);
      } finally {
        setIsRunning(false);
      }
    }, 250);
  };

  const isNetPositive = result ? result.netProfit >= 0 : false;

  return (
    <div id="backtest-studio" className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-400">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-white">HISTORICAL STRATEGY BACKTESTER</span>
              <span className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[9px] font-bold text-purple-300 border border-purple-500/20">
                WALK-FORWARD
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Evaluates current parameter confluence across historical OHLCV data
            </p>
          </div>
        </div>

        {/* Backtest Parameters & Trigger */}
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1">
            <span className="text-zinc-500 text-[11px]">TF:</span>
            {['5m', '15m', '1h', '4h', '1d'].map((tf) => (
              <button
                key={tf}
                id={`backtest-tf-${tf}`}
                onClick={() => setTimeframe(tf)}
                className={`px-1.5 py-0.5 rounded text-[11px] ${
                  timeframe === tf
                    ? 'bg-zinc-800 text-purple-300 font-bold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1">
            <span className="text-zinc-500 text-[11px]">Bars:</span>
            {[150, 300, 500].map((bars) => (
              <button
                key={bars}
                id={`backtest-bars-${bars}`}
                onClick={() => setCandleCount(bars)}
                className={`px-1.5 py-0.5 rounded text-[11px] ${
                  candleCount === bars
                    ? 'bg-zinc-800 text-purple-300 font-bold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {bars}
              </button>
            ))}
          </div>

          <button
            id="run-backtest-btn"
            disabled={isRunning}
            onClick={handleRunBacktest}
            className="flex items-center gap-1.5 rounded-lg bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-purple-500 disabled:opacity-50 transition-colors"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{isRunning ? 'SIMULATING...' : 'RUN BACKTEST'}</span>
          </button>
        </div>
      </div>

      {/* Results Container */}
      {!result ? (
        <div className="flex h-64 flex-col items-center justify-center text-center p-6 text-zinc-500">
          <Layers className="h-10 w-10 text-zinc-700 mb-2" />
          <p className="font-mono text-sm text-zinc-400">No active backtest run</p>
          <p className="text-xs text-zinc-500 max-w-md mt-1">
            Select timeframe and historical candle depth above, then click &quot;Run Backtest&quot; to evaluate this strategy model.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Performance Scorecard Banner */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 font-mono">
            {/* Net Profit */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <span className="text-[10px] text-zinc-500 block">Total Net Return</span>
              <div
                className={`text-lg font-bold ${
                  isNetPositive ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isNetPositive ? '+' : ''}${result.netProfit.toFixed(2)}
              </div>
              <div className={`text-[10px] ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isNetPositive ? '+' : ''}{result.netProfitPct.toFixed(2)}% ROI
              </div>
            </div>

            {/* Win Rate */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <span className="text-[10px] text-zinc-500 block">Win Rate</span>
              <div className="text-lg font-bold text-white">{result.winRate.toFixed(1)}%</div>
              <div className="text-[10px] text-zinc-400">
                <span className="text-emerald-400">{result.winningTrades}W</span> /{' '}
                <span className="text-rose-400">{result.losingTrades}L</span> ({result.totalTrades} trades)
              </div>
            </div>

            {/* Profit Factor */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <span className="text-[10px] text-zinc-500 block">Profit Factor</span>
              <div className="text-lg font-bold text-cyan-400">
                {result.profitFactor > 99 ? '∞' : result.profitFactor.toFixed(2)}
              </div>
              <div className="text-[10px] text-zinc-500">Gross wins / losses</div>
            </div>

            {/* Max Drawdown */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <span className="text-[10px] text-zinc-500 block">Max Drawdown</span>
              <div className="text-lg font-bold text-rose-400">{result.maxDrawdownPct.toFixed(2)}%</div>
              <div className="text-[10px] text-zinc-500">Peak to trough</div>
            </div>

            {/* Sharpe Ratio */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <span className="text-[10px] text-zinc-500 block">Sharpe Ratio</span>
              <div className="text-lg font-bold text-purple-300">{result.sharpeRatio.toFixed(2)}</div>
              <div className="text-[10px] text-zinc-500">Risk-adjusted return</div>
            </div>

            {/* Capital Delta */}
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
              <span className="text-[10px] text-zinc-500 block">Capital End</span>
              <div className="text-lg font-bold text-white">${result.endingBalance.toFixed(2)}</div>
              <div className="text-[10px] text-zinc-500">From ${result.startingBalance.toFixed(0)}</div>
            </div>
          </div>

          {/* Equity Curve Chart */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
            <div className="flex items-center justify-between text-xs font-mono text-zinc-400 pb-2">
              <span>BACKTEST SIMULATED EQUITY CURVE</span>
              <span>{result.candlesEvaluated} Candles Evaluated</span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={result.equityCurve}
                  margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="equityGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.6} />
                  <XAxis
                    dataKey="timestamp"
                    stroke="#71717a"
                    fontSize={10}
                    tickFormatter={(val) =>
                      new Date(val).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    }
                  />
                  <YAxis
                    stroke="#71717a"
                    fontSize={10}
                    tickFormatter={(val) => `$${val.toLocaleString()}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181b',
                      borderColor: '#3f3f46',
                      borderRadius: '0.5rem',
                      fontSize: '12px',
                    }}
                    formatter={(val: any) => [`$${Number(val).toFixed(2)}`, 'EQUITY']}
                  />
                  <Area
                    type="monotone"
                    dataKey="equity"
                    stroke="#c084fc"
                    strokeWidth={2}
                    fill="url(#equityGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Executed Backtest Trades Table */}
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
            <span className="text-xs font-mono font-bold text-zinc-300 block mb-2">
              SIMULATED TRADE EXECUTIONS ({result.trades.length})
            </span>
            <div className="max-h-48 overflow-y-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-zinc-800 text-[10px] text-zinc-500">
                    <th className="pb-1">SIDE</th>
                    <th className="pb-1">ENTRY</th>
                    <th className="pb-1">EXIT</th>
                    <th className="pb-1">REASON</th>
                    <th className="pb-1 text-right">P&L ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900">
                  {result.trades.map((t) => {
                    const isWin = t.realizedPnl >= 0;
                    return (
                      <tr key={t.id} className="hover:bg-zinc-900/80">
                        <td className="py-1.5">
                          <span
                            className={`rounded px-1 text-[9px] font-bold ${
                              t.side === 'LONG'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {t.side}
                          </span>
                        </td>
                        <td className="py-1.5 text-zinc-300">${t.entryPrice.toFixed(2)}</td>
                        <td className="py-1.5 text-zinc-300">${t.exitPrice.toFixed(2)}</td>
                        <td className="py-1.5 text-[10px] text-zinc-400">{t.exitReason}</td>
                        <td
                          className={`py-1.5 text-right font-bold ${
                            isWin ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isWin ? '+' : ''}${t.realizedPnl.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
