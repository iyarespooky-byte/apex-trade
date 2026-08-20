import React from 'react';
import { StrategyParams, RiskParams } from '../../types/trading';
import { Sliders, Shield, RotateCcw } from 'lucide-react';
import { DEFAULT_STRATEGY_PARAMS } from '../../services/strategy';
import { DEFAULT_RISK_PARAMS } from '../../services/riskManager';

interface ControlsProps {
  strategyParams: StrategyParams;
  onUpdateStrategy: (params: StrategyParams) => void;
  riskParams: RiskParams;
  onUpdateRisk: (params: RiskParams) => void;
}

export const StrategyAndRiskControls: React.FC<ControlsProps> = ({
  strategyParams,
  onUpdateStrategy,
  riskParams,
  onUpdateRisk,
}) => {
  const handleReset = () => {
    onUpdateStrategy(DEFAULT_STRATEGY_PARAMS);
    onUpdateRisk(DEFAULT_RISK_PARAMS);
  };

  return (
    <div id="strategy-risk-controls" className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-emerald-400" />
          <span className="font-mono text-sm font-bold text-white">STRATEGY & RISK PARAMETERS</span>
        </div>
        <button
          id="reset-params-btn"
          onClick={handleReset}
          className="flex items-center gap-1 text-[11px] font-mono text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Defaults</span>
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
        {/* Column 1: Strategy Parameters */}
        <div className="space-y-3.5">
          <div className="text-zinc-300 font-semibold flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-emerald-400">
            <span>Indicator Thresholds</span>
          </div>

          {/* RSI Controls */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">RSI Period</label>
              <input
                type="number"
                min="2"
                max="50"
                value={strategyParams.rsiPeriod}
                onChange={(e) =>
                  onUpdateStrategy({ ...strategyParams, rsiPeriod: Number(e.target.value) || 14 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Oversold (&lt;)</label>
              <input
                type="number"
                min="10"
                max="45"
                value={strategyParams.rsiOversold}
                onChange={(e) =>
                  onUpdateStrategy({ ...strategyParams, rsiOversold: Number(e.target.value) || 30 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-emerald-400 font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Overbought (&gt;)</label>
              <input
                type="number"
                min="55"
                max="90"
                value={strategyParams.rsiOverbought}
                onChange={(e) =>
                  onUpdateStrategy({ ...strategyParams, rsiOverbought: Number(e.target.value) || 70 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-rose-400 font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* EMA Controls */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Fast EMA</label>
              <input
                type="number"
                min="3"
                max="30"
                value={strategyParams.emaFastPeriod}
                onChange={(e) =>
                  onUpdateStrategy({ ...strategyParams, emaFastPeriod: Number(e.target.value) || 9 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-amber-300 font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Slow EMA</label>
              <input
                type="number"
                min="10"
                max="100"
                value={strategyParams.emaSlowPeriod}
                onChange={(e) =>
                  onUpdateStrategy({ ...strategyParams, emaSlowPeriod: Number(e.target.value) || 21 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-orange-400 font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Trend EMA</label>
              <input
                type="number"
                min="20"
                max="200"
                value={strategyParams.emaTrendPeriod}
                onChange={(e) =>
                  onUpdateStrategy({ ...strategyParams, emaTrendPeriod: Number(e.target.value) || 50 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-purple-400 font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Confidence Slider */}
          <div>
            <div className="flex justify-between text-zinc-400 mb-1">
              <span>Min Confidence Execution Threshold</span>
              <span className="text-emerald-400 font-bold">{strategyParams.minConfidenceThreshold}%</span>
            </div>
            <input
              type="range"
              min="40"
              max="90"
              step="5"
              value={strategyParams.minConfidenceThreshold}
              onChange={(e) =>
                onUpdateStrategy({ ...strategyParams, minConfidenceThreshold: Number(e.target.value) })
              }
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>
        </div>

        {/* Column 2: Risk Management */}
        <div className="space-y-3.5 border-t md:border-t-0 md:border-l border-zinc-800 md:pl-6 pt-4 md:pt-0">
          <div className="text-zinc-300 font-semibold flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-cyan-400">
            <Shield className="h-3 w-3" />
            <span>Risk Rules & Sizing</span>
          </div>

          {/* Max Risk & Max Positions */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Risk per Trade (%)</label>
              <input
                type="number"
                min="0.5"
                max="10"
                step="0.5"
                value={riskParams.maxRiskPerTradePct}
                onChange={(e) =>
                  onUpdateRisk({ ...riskParams, maxRiskPerTradePct: Number(e.target.value) || 2 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-cyan-400 font-mono focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Max Open Positions</label>
              <input
                type="number"
                min="1"
                max="10"
                value={riskParams.maxOpenPositions}
                onChange={(e) =>
                  onUpdateRisk({ ...riskParams, maxOpenPositions: Number(e.target.value) || 3 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-white font-mono focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Stop Loss & Take Profit % */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Default Stop Loss (%)</label>
              <input
                type="number"
                min="0.5"
                max="20"
                step="0.5"
                value={riskParams.stopLossPct}
                onChange={(e) =>
                  onUpdateRisk({ ...riskParams, stopLossPct: Number(e.target.value) || 2.5 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-rose-400 font-mono focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Default Take Profit (%)</label>
              <input
                type="number"
                min="1"
                max="50"
                step="0.5"
                value={riskParams.takeProfitPct}
                onChange={(e) =>
                  onUpdateRisk({ ...riskParams, takeProfitPct: Number(e.target.value) || 5.0 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-emerald-400 font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Circuit Breaker & Fees */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Max Drawdown Breaker (%)</label>
              <input
                type="number"
                min="5"
                max="50"
                value={riskParams.maxDrawdownLimitPct}
                onChange={(e) =>
                  onUpdateRisk({ ...riskParams, maxDrawdownLimitPct: Number(e.target.value) || 15 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-amber-300 font-mono focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-[10px] block mb-1">Taker Fee Model (%)</label>
              <input
                type="number"
                min="0"
                max="0.5"
                step="0.01"
                value={riskParams.takerFeePct}
                onChange={(e) =>
                  onUpdateRisk({ ...riskParams, takerFeePct: Number(e.target.value) || 0.075 })
                }
                className="w-full rounded bg-zinc-900 border border-zinc-800 px-2 py-1.5 text-zinc-300 font-mono focus:border-zinc-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
