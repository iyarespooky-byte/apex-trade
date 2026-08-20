import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { OHLCV, PaperPosition } from '../../types/trading';
import {
  calculateEMA,
  calculateRSI,
  calculateMACD,
  calculateBollingerBands,
} from '../../services/indicators';
import { Layers, Eye, EyeOff } from 'lucide-react';

interface TradingChartProps {
  candles: OHLCV[];
  symbol: string;
  openPositions: PaperPosition[];
}

export const TradingChart: React.FC<TradingChartProps> = ({
  candles,
  symbol,
  openPositions,
}) => {
  const [subChartType, setSubChartType] = useState<'RSI' | 'MACD'>('RSI');
  const [showBollinger, setShowBollinger] = useState(true);
  const [showEmas, setShowEmas] = useState(true);

  // Compute indicator series for chart
  const chartData = useMemo(() => {
    if (candles.length === 0) return [];

    const closes = candles.map((c) => c.close);
    const ema9 = calculateEMA(closes, 9);
    const ema21 = calculateEMA(closes, 21);
    const ema50 = calculateEMA(closes, 50);
    const bb = calculateBollingerBands(closes, 20, 2);
    const rsi = calculateRSI(closes, 14);
    const macd = calculateMACD(closes, 12, 26, 9);

    return candles.map((candle, idx) => {
      const dateStr = new Date(candle.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      return {
        timestamp: candle.timestamp,
        time: dateStr,
        price: candle.close,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        volume: candle.volume,
        ema9: ema9[idx],
        ema21: ema21[idx],
        ema50: ema50[idx],
        bbUpper: bb.upper[idx],
        bbMiddle: bb.middle[idx],
        bbLower: bb.lower[idx],
        rsi: rsi[idx],
        macdLine: macd.macdLine[idx],
        macdSignal: macd.signalLine[idx],
        macdHist: macd.histogram[idx],
      };
    });
  }, [candles]);

  const currentPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
  const activePosition = openPositions.find((p) => p.symbol === symbol);

  // Calculate dynamic price domain to keep chart focused
  const priceExtent = useMemo(() => {
    if (chartData.length === 0) return [0, 100];
    const prices = chartData.map((d) => d.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const padding = (max - min) * 0.08 || 50;
    return [Math.max(0, Math.floor(min - padding)), Math.ceil(max + padding)];
  }, [chartData]);

  return (
    <div id="trading-chart-container" className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      {/* Chart Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-lg font-bold text-white">{symbol}</span>
            <span className="font-mono text-lg font-semibold text-emerald-400">
              ${currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          {activePosition && (
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-xs font-mono font-medium text-emerald-400 border border-emerald-500/20">
              ACTIVE {activePosition.side} @ ${activePosition.entryPrice.toFixed(2)}
            </span>
          )}
        </div>

        {/* Overlays and Subchart Toggles */}
        <div className="flex items-center gap-2 text-xs">
          <button
            id="toggle-ema-btn"
            onClick={() => setShowEmas(!showEmas)}
            className={`flex items-center gap-1 rounded px-2.5 py-1 font-mono transition-colors border ${
              showEmas
                ? 'bg-zinc-800 border-zinc-700 text-amber-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {showEmas ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            <span>EMAs (9/21/50)</span>
          </button>

          <button
            id="toggle-bb-btn"
            onClick={() => setShowBollinger(!showBollinger)}
            className={`flex items-center gap-1 rounded px-2.5 py-1 font-mono transition-colors border ${
              showBollinger
                ? 'bg-zinc-800 border-zinc-700 text-cyan-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {showBollinger ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            <span>Bollinger (20,2)</span>
          </button>

          <div className="h-4 w-px bg-zinc-800 mx-1" />

          {/* Subchart selector */}
          <div className="flex items-center rounded border border-zinc-800 bg-zinc-900 p-0.5">
            <button
              id="subchart-rsi-btn"
              onClick={() => setSubChartType('RSI')}
              className={`px-2 py-0.5 font-mono text-[11px] rounded ${
                subChartType === 'RSI' ? 'bg-zinc-800 text-purple-300 font-semibold' : 'text-zinc-400'
              }`}
            >
              RSI (14)
            </button>
            <button
              id="subchart-macd-btn"
              onClick={() => setSubChartType('MACD')}
              className={`px-2 py-0.5 font-mono text-[11px] rounded ${
                subChartType === 'MACD' ? 'bg-zinc-800 text-blue-300 font-semibold' : 'text-zinc-400'
              }`}
            >
              MACD
            </button>
          </div>
        </div>
      </div>

      {/* Main Price Chart */}
      <div className="h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
            <defs>
              <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.6} />
            <XAxis dataKey="time" stroke="#71717a" fontSize={10} tickLine={false} />
            <YAxis
              domain={priceExtent}
              stroke="#71717a"
              fontSize={10}
              tickLine={false}
              tickFormatter={(val) => `$${val.toLocaleString()}`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#18181b',
                borderColor: '#3f3f46',
                borderRadius: '0.5rem',
                fontSize: '12px',
                color: '#fff',
              }}
              formatter={(value: any, name: string) => {
                if (typeof value !== 'number') return [value, name];
                return [`$${value.toFixed(2)}`, name.toUpperCase()];
              }}
            />

            {/* Price Area */}
            <Area
              type="monotone"
              dataKey="price"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#priceGradient)"
              isAnimationActive={false}
            />

            {/* Bollinger Bands */}
            {showBollinger && (
              <>
                <Line
                  type="monotone"
                  dataKey="bbUpper"
                  stroke="#06b6d4"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="bbLower"
                  stroke="#06b6d4"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                  dot={false}
                  isAnimationActive={false}
                />
              </>
            )}

            {/* EMAs */}
            {showEmas && (
              <>
                <Line
                  type="monotone"
                  dataKey="ema9"
                  stroke="#fbbf24"
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="ema21"
                  stroke="#f97316"
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="ema50"
                  stroke="#a855f7"
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </>
            )}

            {/* Active Position Stop Loss & Take Profit reference lines */}
            {activePosition && (
              <>
                <ReferenceLine
                  y={activePosition.entryPrice}
                  stroke="#3b82f6"
                  strokeDasharray="3 3"
                  label={{
                    value: `ENTRY $${activePosition.entryPrice.toFixed(0)}`,
                    fill: '#60a5fa',
                    fontSize: 10,
                    position: 'insideTopRight',
                  }}
                />
                <ReferenceLine
                  y={activePosition.takeProfit}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  label={{
                    value: `TP $${activePosition.takeProfit.toFixed(0)}`,
                    fill: '#34d399',
                    fontSize: 10,
                    position: 'insideTopRight',
                  }}
                />
                <ReferenceLine
                  y={activePosition.stopLoss}
                  stroke="#ef4444"
                  strokeDasharray="4 4"
                  label={{
                    value: `SL $${activePosition.stopLoss.toFixed(0)}`,
                    fill: '#f87171',
                    fontSize: 10,
                    position: 'insideBottomRight',
                  }}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Sub-chart: RSI or MACD */}
      <div className="mt-2 h-28 w-full border-t border-zinc-800/80 pt-2">
        <div className="flex items-center justify-between pb-1 text-[11px] font-mono text-zinc-400">
          <span>{subChartType === 'RSI' ? 'RSI (14)' : 'MACD (12, 26, 9)'}</span>
          {subChartType === 'RSI' ? (
            <span>
              OB: 70 | OS: 30 | Last:{' '}
              {chartData.length > 0 && chartData[chartData.length - 1].rsi !== undefined
                ? chartData[chartData.length - 1].rsi?.toFixed(1)
                : '--'}
            </span>
          ) : (
            <span>
              Hist:{' '}
              {chartData.length > 0 && chartData[chartData.length - 1].macdHist !== undefined
                ? chartData[chartData.length - 1].macdHist?.toFixed(2)
                : '--'}
            </span>
          )}
        </div>

        <ResponsiveContainer width="100%" height="80%">
          {subChartType === 'RSI' ? (
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.4} />
              <XAxis dataKey="time" hide />
              <YAxis domain={[0, 100]} stroke="#71717a" fontSize={9} ticks={[30, 50, 70]} />
              <ReferenceLine y={70} stroke="#ef4444" strokeDasharray="2 2" opacity={0.7} />
              <ReferenceLine y={50} stroke="#52525b" strokeDasharray="1 1" opacity={0.5} />
              <ReferenceLine y={30} stroke="#10b981" strokeDasharray="2 2" opacity={0.7} />
              <Line
                type="monotone"
                dataKey="rsi"
                stroke="#c084fc"
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          ) : (
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.4} />
              <XAxis dataKey="time" hide />
              <YAxis stroke="#71717a" fontSize={9} />
              <ReferenceLine y={0} stroke="#52525b" opacity={0.6} />
              <Bar
                dataKey="macdHist"
                fill="#10b981"
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="macdLine"
                stroke="#38bdf8"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="macdSignal"
                stroke="#f97316"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
