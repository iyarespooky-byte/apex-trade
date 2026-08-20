import React from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Percent,
  Award,
  ShieldAlert,
} from 'lucide-react';
import { VirtualAccount } from '../../types/trading';

interface MetricsGridProps {
  account: VirtualAccount;
}

export const MetricsGrid: React.FC<MetricsGridProps> = ({ account }) => {
  const isRealizedPositive = account.totalRealizedPnl >= 0;
  const isUnrealizedPositive = account.totalUnrealizedPnl >= 0;

  return (
    <div id="metrics-grid" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {/* Metric 1: Portfolio Equity */}
      <div id="metric-equity" className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Total Equity</span>
          <Wallet className="h-3.5 w-3.5 text-zinc-400" />
        </div>
        <div className="mt-1 font-mono text-xl font-bold tracking-tight text-white">
          ${account.equity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500">
          Cash: ${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
      </div>

      {/* Metric 2: Realized P&L */}
      <div id="metric-realized-pnl" className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Realized P&L</span>
          {isRealizedPositive ? (
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
          )}
        </div>
        <div
          className={`mt-1 font-mono text-xl font-bold tracking-tight ${
            isRealizedPositive ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {isRealizedPositive ? '+' : ''}
          ${account.totalRealizedPnl.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-400 font-mono">
          <span className={isRealizedPositive ? 'text-emerald-400' : 'text-rose-400'}>
            {isRealizedPositive ? '+' : ''}
            {account.totalRealizedPnlPct.toFixed(2)}%
          </span>{' '}
          net ROI
        </div>
      </div>

      {/* Metric 3: Unrealized P&L */}
      <div id="metric-unrealized-pnl" className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Unrealized P&L</span>
          <DollarSign className="h-3.5 w-3.5 text-zinc-400" />
        </div>
        <div
          className={`mt-1 font-mono text-xl font-bold tracking-tight ${
            account.totalUnrealizedPnl === 0
              ? 'text-zinc-300'
              : isUnrealizedPositive
              ? 'text-emerald-400'
              : 'text-rose-400'
          }`}
        >
          {account.totalUnrealizedPnl > 0 ? '+' : ''}
          ${account.totalUnrealizedPnl.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500">Mark-to-market live</div>
      </div>

      {/* Metric 4: Win Rate */}
      <div id="metric-winrate" className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Win Rate</span>
          <Award className="h-3.5 w-3.5 text-amber-400" />
        </div>
        <div className="mt-1 font-mono text-xl font-bold tracking-tight text-white">
          {account.winRate.toFixed(1)}%
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-400">
          <span className="text-emerald-400">{account.winningTrades}W</span> /{' '}
          <span className="text-rose-400">{account.losingTrades}L</span> ({account.totalTrades} trades)
        </div>
      </div>

      {/* Metric 5: Profit Factor */}
      <div id="metric-profit-factor" className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Profit Factor</span>
          <Percent className="h-3.5 w-3.5 text-cyan-400" />
        </div>
        <div className="mt-1 font-mono text-xl font-bold tracking-tight text-white">
          {account.profitFactor > 99 ? '∞' : account.profitFactor.toFixed(2)}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500">Gross wins / losses</div>
      </div>

      {/* Metric 6: Max Drawdown */}
      <div id="metric-drawdown" className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 backdrop-blur">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Max Drawdown</span>
          <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
        </div>
        <div className="mt-1 font-mono text-xl font-bold tracking-tight text-zinc-200">
          {account.maxDrawdownPct.toFixed(2)}%
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500">Peak: ${account.peakEquity.toFixed(0)}</div>
      </div>
    </div>
  );
};
