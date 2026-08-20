import React, { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  PauseCircle,
  ShieldCheck,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  Bot,
  Sparkles,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { StrategySignal } from '../../types/trading';

interface SignalWidgetProps {
  signal: StrategySignal | null;
  minConfidenceThreshold: number;
  onExecuteManualTrade: (type: 'BUY' | 'SELL') => void;
  canExecuteTrade: boolean;
  symbol?: string;
  timeframe?: string;
}

export const SignalWidget: React.FC<SignalWidgetProps> = ({
  signal,
  minConfidenceThreshold,
  onExecuteManualTrade,
  canExecuteTrade,
  symbol = 'BTC/USDT',
  timeframe = '15m',
}) => {
  const [activeTab, setActiveTab] = useState<'RULES' | 'AI_ANALYST'>('RULES');
  const [aiAnalysis, setAiAnalysis] = useState<{
    insights: string;
    recommendation: string;
    riskScore: number;
    keyFactors: string[];
    suggestedAction: string;
  } | null>(null);
  const [loadingAi, setLoadingAi] = useState<boolean>(false);

  const fetchAiAnalysis = React.useCallback(async () => {
    try {
      setLoadingAi(true);
      const res = await fetch('/api/v1/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol, timeframe, signal }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiAnalysis(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAi(false);
    }
  }, [symbol, timeframe, signal]);

  React.useEffect(() => {
    if (!aiAnalysis) {
      fetchAiAnalysis();
    }
  }, [symbol, timeframe]);

  if (!signal) {
    return (
      <div id="signal-widget" className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
        <div className="flex h-48 items-center justify-center text-zinc-500 text-sm font-mono">
          Awaiting market ticks...
        </div>
      </div>
    );
  }

  const isBuy = signal.type === 'BUY';
  const isSell = signal.type === 'SELL';
  const isHold = signal.type === 'HOLD';

  const riskReward =
    Math.abs(signal.price - signal.suggestedStopLoss) > 0
      ? (
          Math.abs(signal.suggestedTakeProfit - signal.price) /
          Math.abs(signal.price - signal.suggestedStopLoss)
        ).toFixed(2)
      : '0.00';

  return (
    <div id="signal-widget" className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-zinc-300">
            CONFLUENCE ENGINE & AI
          </span>
        </div>

        {/* Tab switch between Rule Confluence and Gemini AI */}
        <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
          <button
            onClick={() => setActiveTab('RULES')}
            className={`px-2 py-0.5 text-[10px] font-mono rounded font-medium transition-colors ${
              activeTab === 'RULES' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            RULES ({signal.breakdown.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('AI_ANALYST');
              if (!aiAnalysis) fetchAiAnalysis();
            }}
            className={`flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono rounded font-medium transition-colors ${
              activeTab === 'AI_ANALYST' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Sparkles className="h-2.5 w-2.5 text-emerald-400" />
            <span>AI ANALYST</span>
          </button>
        </div>
      </div>

      {/* Signal Verdict Box */}
      <div className="mt-3 flex items-center justify-between rounded-lg bg-zinc-900/80 p-3 border border-zinc-800">
        <div className="flex items-center gap-3">
          {isBuy && (
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shrink-0">
              <TrendingUp className="h-6 w-6" />
            </div>
          )}
          {isSell && (
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/40 shrink-0">
              <TrendingDown className="h-6 w-6" />
            </div>
          )}
          {isHold && (
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-zinc-800 text-zinc-400 border border-zinc-700 shrink-0">
              <PauseCircle className="h-6 w-6" />
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <span
                className={`font-mono text-xl font-black tracking-tight ${
                  isBuy ? 'text-emerald-400' : isSell ? 'text-rose-400' : 'text-zinc-300'
                }`}
              >
                {signal.type}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-bold ${
                  isBuy
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : isSell
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {signal.confidence}% CONFIDENCE
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-400 line-clamp-1">{signal.summary}</p>
          </div>
        </div>
      </div>

      {/* Suggested Target Rules */}
      <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-lg bg-zinc-900/40 p-2 border border-zinc-800/60 font-mono text-xs">
        <div>
          <span className="text-[10px] text-zinc-500 flex items-center gap-1">
            <Target className="h-2.5 w-2.5 text-emerald-400" /> TP Target
          </span>
          <div className="font-bold text-emerald-400 text-xs mt-0.5">
            ${signal.suggestedTakeProfit.toFixed(2)}
          </div>
        </div>
        <div>
          <span className="text-[10px] text-zinc-500 flex items-center gap-1">
            <ShieldCheck className="h-2.5 w-2.5 text-rose-400" /> Stop Loss
          </span>
          <div className="font-bold text-rose-400 text-xs mt-0.5">
            ${signal.suggestedStopLoss.toFixed(2)}
          </div>
        </div>
        <div>
          <span className="text-[10px] text-zinc-500">R:R Ratio</span>
          <div className="font-bold text-zinc-200 text-xs mt-0.5">1 : {riskReward}</div>
        </div>
      </div>

      {/* Tab Content: Technical Rules vs AI Market Analyst */}
      {activeTab === 'RULES' ? (
        <div className="mt-2.5 flex-1">
          <span className="text-[10px] font-mono font-medium text-zinc-500 mb-1 block">
            CONFLUENCE METRICS ({signal.breakdown.length} RULES)
          </span>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {signal.breakdown.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between rounded bg-zinc-900/60 p-1.5 text-xs border border-zinc-800/40"
              >
                <div className="flex-1 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-medium text-zinc-200">{item.name}</span>
                    <span
                      className={`rounded px-1 text-[9px] font-mono font-bold ${
                        item.verdict === 'BULLISH'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : item.verdict === 'BEARISH'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {item.verdict}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5 leading-tight">{item.description}</p>
                </div>
                <span className="font-mono text-[9px] font-semibold text-zinc-500 shrink-0">
                  Wt: {item.weight}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-2.5 flex-1 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-medium text-zinc-400 flex items-center gap-1">
              <Bot className="h-3 w-3 text-emerald-400" />
              <span>AI COPILOT RATIONALE</span>
            </span>
            <button
              onClick={fetchAiAnalysis}
              disabled={loadingAi}
              className="text-[10px] font-mono text-zinc-400 hover:text-emerald-400 flex items-center gap-1"
            >
              <RefreshCw className={`h-2.5 w-2.5 ${loadingAi ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loadingAi ? (
            <div className="flex h-32 items-center justify-center text-xs text-zinc-500 font-mono">
              <RefreshCw className="h-4 w-4 animate-spin text-emerald-400 mr-2" />
              Generating market insight...
            </div>
          ) : aiAnalysis ? (
            <div className="rounded-lg bg-zinc-900/60 border border-zinc-800 p-2.5 space-y-2 text-xs font-mono max-h-36 overflow-y-auto">
              <p className="text-[11px] text-zinc-300 leading-relaxed">{aiAnalysis.insights}</p>
              <div className="pt-1 border-t border-zinc-800 flex items-center justify-between text-[10px]">
                <span className="text-zinc-400">Risk Assessment:</span>
                <span className="text-amber-400 font-bold">{aiAnalysis.riskScore} / 10</span>
              </div>
              <div className="text-[10px] text-emerald-400 bg-emerald-950/40 p-1.5 rounded border border-emerald-900/50">
                Action: {aiAnalysis.suggestedAction}
              </div>
            </div>
          ) : (
            <div className="p-4 text-center text-zinc-500 text-xs font-mono">
              Click Refresh to evaluate with AI
            </div>
          )}
        </div>
      )}

      {/* Manual Quick Execution Buttons */}
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-800 pt-3">
        <button
          id="manual-buy-btn"
          disabled={!canExecuteTrade}
          onClick={() => onExecuteManualTrade('BUY')}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-mono"
        >
          <ArrowUpRight className="h-4 w-4" />
          <span>SIMULATE BUY</span>
        </button>

        <button
          id="manual-sell-btn"
          disabled={!canExecuteTrade}
          onClick={() => onExecuteManualTrade('SELL')}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-mono"
        >
          <ArrowDownRight className="h-4 w-4" />
          <span>SIMULATE SELL</span>
        </button>
      </div>
    </div>
  );
};
