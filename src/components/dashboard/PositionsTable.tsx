import React from 'react';
import { PaperPosition } from '../../types/trading';
import { ShieldCheck, Target, XCircle, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface PositionsTableProps {
  positions: PaperPosition[];
  onClosePosition: (id: string) => void;
  onCloseAll: () => void;
}

export const PositionsTable: React.FC<PositionsTableProps> = ({
  positions,
  onClosePosition,
  onCloseAll,
}) => {
  return (
    <div id="positions-table-container" className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-white">ACTIVE POSITIONS</span>
          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-mono font-medium text-zinc-300">
            {positions.length}
          </span>
        </div>
        {positions.length > 0 && (
          <button
            id="close-all-positions-btn"
            onClick={onCloseAll}
            className="flex items-center gap-1 text-xs font-medium text-rose-400 hover:text-rose-300 transition-colors"
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Close All</span>
          </button>
        )}
      </div>

      <div className="mt-3 overflow-x-auto">
        {positions.length === 0 ? (
          <div className="flex h-28 items-center justify-center text-xs text-zinc-500 font-mono">
            No open paper positions. Signals will trigger entries automatically when conditions match.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-zinc-800/80 text-[11px] text-zinc-500">
                <th className="pb-2 font-medium">PAIR / SIDE</th>
                <th className="pb-2 font-medium">QTY / VALUE</th>
                <th className="pb-2 font-medium">ENTRY PRICE</th>
                <th className="pb-2 font-medium">MARK PRICE</th>
                <th className="pb-2 font-medium">TARGETS (SL / TP)</th>
                <th className="pb-2 font-medium">UNREALIZED P&L</th>
                <th className="pb-2 font-medium text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900">
              {positions.map((pos) => {
                const isPositive = pos.unrealizedPnl >= 0;
                return (
                  <tr key={pos.id} className="hover:bg-zinc-900/50 transition-colors">
                    <td className="py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-white">{pos.symbol}</span>
                        <span
                          className={`flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            pos.side === 'LONG'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {pos.side === 'LONG' ? (
                            <ArrowUpRight className="h-2.5 w-2.5" />
                          ) : (
                            <ArrowDownRight className="h-2.5 w-2.5" />
                          )}
                          {pos.side}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5">
                      <div className="text-zinc-200 font-semibold">{pos.quantity}</div>
                      <div className="text-[10px] text-zinc-500">${pos.costBasis.toFixed(2)}</div>
                    </td>
                    <td className="py-2.5 text-zinc-300">${pos.entryPrice.toFixed(2)}</td>
                    <td className="py-2.5 text-white font-medium">${pos.currentPrice.toFixed(2)}</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="text-rose-400">SL: ${pos.stopLoss.toFixed(2)}</span>
                        <span className="text-emerald-400">TP: ${pos.takeProfit.toFixed(2)}</span>
                      </div>
                    </td>
                    <td className="py-2.5">
                      <div className={`font-bold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isPositive ? '+' : ''}
                        ${pos.unrealizedPnl.toFixed(2)}
                      </div>
                      <div className={`text-[10px] ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isPositive ? '+' : ''}
                        {pos.unrealizedPnlPct.toFixed(2)}%
                      </div>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        id={`close-pos-${pos.id}`}
                        onClick={() => onClosePosition(pos.id)}
                        className="rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:border-rose-600 hover:bg-rose-950/60 hover:text-rose-300 transition-colors"
                      >
                        Close
                      </button>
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
