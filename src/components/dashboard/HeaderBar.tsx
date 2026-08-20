import React from 'react';
import {
  Play,
  Square,
  AlertOctagon,
  RotateCcw,
  ShieldCheck,
  Zap,
  Activity,
  Radio,
  CheckCircle2,
} from 'lucide-react';
import { SUPPORTED_SYMBOLS } from '../../services/marketData';

interface HeaderBarProps {
  isRunning: boolean;
  onToggleRun: () => void;
  autoTrade: boolean;
  onToggleAutoTrade: () => void;
  emergencyStop: boolean;
  onEmergencyStop: () => void;
  selectedSymbol: string;
  onSelectSymbol: (sym: string) => void;
  selectedTimeframe: string;
  onSelectTimeframe: (tf: string) => void;
  onResetBalance: () => void;
  onRunDiagnostics: () => void;
  diagnosticsOpen: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  isRunning,
  onToggleRun,
  autoTrade,
  onToggleAutoTrade,
  emergencyStop,
  onEmergencyStop,
  selectedSymbol,
  onSelectSymbol,
  selectedTimeframe,
  onSelectTimeframe,
  onResetBalance,
  onRunDiagnostics,
}) => {
  const timeframes = ['1m', '5m', '15m', '1h', '4h', '1d'];

  return (
    <header id="dashboard-header" className="border-b border-zinc-800 bg-zinc-950 px-4 py-3 sm:px-6 sticky top-0 z-40 backdrop-blur-md bg-zinc-950/95">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Brand & Market Selector */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/10 border border-emerald-500/30 text-emerald-400 shadow-sm shadow-emerald-500/10">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-extrabold tracking-tight text-white">
                APEX ALPHA
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold tracking-wider text-emerald-400 border border-emerald-500/30 font-mono flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                QUANT ENGINE v3.8
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 font-mono flex items-center gap-1.5">
              <span>Algorithmic Confluence Execution</span>
              <span className="text-zinc-600">•</span>
              <span className="text-emerald-400 font-medium">Ultra-Low Latency</span>
            </p>
          </div>

          <div className="h-6 w-px bg-zinc-800 hidden sm:block mx-1" />

          {/* Symbol Select */}
          <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-1">
            {SUPPORTED_SYMBOLS.map((s) => (
              <button
                key={s.symbol}
                id={`symbol-btn-${s.symbol.replace('/', '-')}`}
                onClick={() => onSelectSymbol(s.symbol)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-all ${
                  selectedSymbol === s.symbol
                    ? 'bg-zinc-800 text-emerald-400 font-bold shadow-sm border border-zinc-700/80'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {s.symbol}
              </button>
            ))}
          </div>

          {/* Timeframe Select */}
          <div className="hidden md:flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-1">
            {timeframes.map((tf) => (
              <button
                key={tf}
                id={`timeframe-btn-${tf}`}
                onClick={() => onSelectTimeframe(tf)}
                className={`px-2 py-0.5 text-xs font-mono rounded transition-colors ${
                  selectedTimeframe === tf
                    ? 'bg-zinc-800 text-white font-bold border border-zinc-700/50'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* Controls & Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Feed Status Badge */}
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800 text-[11px] font-mono text-zinc-400">
            <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
            <span className="text-zinc-300 font-semibold">FEED:</span>
            <span className="text-emerald-400 font-bold">CONNECTED</span>
          </div>

          {/* Bot State Toggle */}
          <button
            id="toggle-bot-btn"
            onClick={onToggleRun}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold tracking-wide transition-all border shadow-sm font-mono ${
              isRunning
                ? 'bg-emerald-950/80 border-emerald-600/80 text-emerald-300 hover:bg-emerald-900 shadow-emerald-950/40'
                : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {isRunning ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                </span>
                <span>BOT ACTIVE</span>
                <Square className="h-3.5 w-3.5 ml-0.5 opacity-70" />
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                <span>START ENGINE</span>
              </>
            )}
          </button>

          {/* Auto Trade Toggle */}
          <button
            id="toggle-autotrade-btn"
            onClick={onToggleAutoTrade}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold border transition-colors font-mono ${
              autoTrade
                ? 'bg-cyan-950/70 border-cyan-600/80 text-cyan-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
            title="When active, orders execute automatically on valid high-confidence signals"
          >
            <Activity className="h-3.5 w-3.5" />
            <span>AUTO-EXECUTE: {autoTrade ? 'ON' : 'OFF'}</span>
          </button>

          {/* Diagnostics Test Button */}
          <button
            id="diagnostics-btn"
            onClick={onRunDiagnostics}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800 transition-colors font-mono"
            title="Run Unit & Risk Integrity Tests"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
            <span>VERIFY ALGO</span>
          </button>

          {/* Reset Account */}
          <button
            id="reset-balance-btn"
            onClick={onResetBalance}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 transition-colors font-mono"
            title="Reset Portfolio Balance"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>RESET</span>
          </button>

          {/* Emergency Kill Switch */}
          <button
            id="emergency-stop-btn"
            onClick={onEmergencyStop}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all border font-mono ${
              emergencyStop
                ? 'bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-950/50 animate-pulse'
                : 'bg-rose-950/40 border-rose-900/60 text-rose-300 hover:bg-rose-900/60'
            }`}
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            <span>{emergencyStop ? 'HALTED' : 'KILL SWITCH'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
