import React from 'react';
import { PaperTradeRecord } from '../../types/trading';
import { ArrowUpRight, ArrowDownRight, CheckCircle2, AlertTriangle, Shield, Clock } from 'lucide-react';

interface TradeHistoryTableProps {
  trades: PaperTradeRecord[];
}

export const TradeHistoryTable: React.FC<TradeHistoryTableProps> = ({ trades }) => {
  const getExitReasonBadge = (reason: PaperTradeRecord['exitReason']) => {
    switch (reason) {
      case 'TAKE_PROFIT':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="h-2.5 w-2.5" /> TP TRIGGER
          </span>
        );
      case 'STOP_LOSS':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-bold text-rose-400 border border-rose-500/30">
            <AlertTriangle className="h-2.5 w-2.5" /> SL TRIGGER
          </span>
        );
      case 'SIGNAL_FLIP':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-400 border border-amber-500/30">
            <Shield className="h-2.5 w-2.5" /> SIGNAL REVERSAL
          </span>
        );
      case 'EMERGENCY_STOP':
        return (
          <span className="inline-flex items-center gap-1 rounded bg-red-600/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300 border border-red-500/40">
            EMERGENCY HALT
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
            MANUAL
          </span>
        );
    }
  };

  return (
    <div id="trade-history-container" className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-white">TRADE LEDGER & AUDIT TRAIL</span>
          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-mono font-medium text-zinc-400">
            {trades.length} Closed
          </span>
        </div>
        <span className="text-[11px] text-zinc-500 font-mono">Simulated Exchange Fills</span>
      </div>

      <div className="mt-3 overflow-x-auto">
        {trades.length === 0 ? (
          <div className="flex h-24 items-center justify-center text-xs text-zinc-500 font-mono">
            No trade history recorded yet. Executed paper orders will appear in this ledger.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-zinc-800/80 text-[11px] text-zinc-500">
                <th className="pb-2 font-medium">PAIR / SIDE</th>
                <th className="pb-2 font-medium">QTY</th>
                <th className="pb-2 font-medium">ENTRY & EXIT</th>
                <th className="pb-2 font-medium">EXIT REASON</th>
                <th className="pb-2 font-medium">FEES</th>
                <th className="pb-2 font-medium text-right">NET REALIZED P&L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900">
              {trades.map((trade) => {
                const isPositive = trade.realizedPnl >= 0;
                const exitTimeFormatted = new Date(trade.exitTime).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });
                return (
                  <tr key={trade.id} className="hover:bg-zinc-900/50 transition-colors">
                    <td className="py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-white">{trade.symbol}</span>
                        <span
                          className={`flex items-center rounded px-1 py-0.5 text-[9px] font-bold ${
                            trade.side === 'LONG'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {trade.side}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-500">{exitTimeFormatted}</div>
                    </td>
                    <td className="py-2.5 text-zinc-300 font-medium">{trade.quantity}</td>
                    <td className="py-2.5">
                      <div className="text-zinc-300">
                        In: ${trade.entryPrice.toFixed(2)} → Out: ${trade.exitPrice.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        Cost: ${trade.costBasis.toFixed(2)}
                      </div>
                    </td>
                    <td className="py-2.5">{getExitReasonBadge(trade.exitReason)}</td>
                    <td className="py-2.5 text-zinc-400">${trade.feePaid.toFixed(2)}</td>
                    <td className="py-2.5 text-right">
                      <div
                        className={`font-bold ${
                          isPositive ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        ${trade.realizedPnl.toFixed(2)}
                      </div>
                      <div
                        className={`text-[10px] ${
                          isPositive ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {trade.realizedPnlPct.toFixed(2)}%
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
