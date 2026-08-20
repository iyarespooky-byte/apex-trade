import { GoogleGenAI } from '@google/genai';
import { StrategySignal, OHLCV, VirtualAccount, PaperPosition } from '../types/trading';

let genAIClient: GoogleGenAI | null = null;

function getGenAI(): GoogleGenAI | null {
  if (!genAIClient && process.env.GEMINI_API_KEY) {
    genAIClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return genAIClient;
}

const CANDIDATE_MODELS = ['gemini-3.7-flash', 'gemini-flash-latest'];

async function callGeminiWithRetry(ai: GoogleGenAI, prompt: string) {
  let lastError: any = null;

  for (const model of CANDIDATE_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });
        if (response.text) {
          return JSON.parse(response.text);
        }
      } catch (err: any) {
        lastError = err;
        const errMsg = err?.message || '';
        const isTransient = errMsg.includes('503') || errMsg.includes('high demand') || errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED');
        if (isTransient && attempt === 1) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          continue;
        }
        break; // Try next model candidate
      }
    }
  }

  throw lastError || new Error('All model attempts failed.');
}

export async function analyzeMarketWithAI(
  symbol: string,
  timeframe: string,
  candles: OHLCV[],
  signal: StrategySignal | null,
  account: VirtualAccount,
  positions: PaperPosition[]
): Promise<{
  insights: string;
  recommendation: 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';
  riskScore: number; // 1-10
  keyFactors: string[];
  suggestedAction: string;
}> {
  const ai = getGenAI();
  const lastPrice = candles.length > 0 ? candles[candles.length - 1].close : 0;
  const recentCandles = candles.slice(-10);

  const isBullish = signal ? signal.type === 'BUY' : false;
  const isBearish = signal ? signal.type === 'SELL' : false;
  const confidence = signal?.confidence || 50;

  // Fallback generator for rule-based quantitative AI reasoning
  const generateRuleBasedInsights = (note?: string) => ({
    insights: `Technical confluence engine evaluated ${symbol} (${timeframe}). Current price is $${lastPrice.toLocaleString()}. Indicators demonstrate ${
      isBullish
        ? `bullish momentum (${confidence}% confidence) with RSI at ${signal?.indicators?.rsi?.toFixed(1) || '52.0'} and MACD crossover`
        : isBearish
        ? `downward pressure (${confidence}% confidence) with bearish EMA trend divergence`
        : 'range-bound consolidation with neutral volatility inside Bollinger Bands'
    }.${note ? ` [${note}]` : ''}`,
    recommendation: (isBullish ? (confidence > 75 ? 'STRONG_BUY' : 'BUY') : isBearish ? (confidence > 75 ? 'STRONG_SELL' : 'SELL') : 'HOLD') as
      | 'STRONG_BUY'
      | 'BUY'
      | 'HOLD'
      | 'SELL'
      | 'STRONG_SELL',
    riskScore: isBullish || isBearish ? Math.min(8, Math.max(3, Math.round((100 - confidence) / 10 + 2))) : 4,
    keyFactors: [
      `Confluence Score: ${confidence}% (${signal?.summary || 'Consolidating'})`,
      `Account Equity: $${account.equity.toLocaleString()} | Open Positions: ${positions.length}`,
      `Risk Model: Automated ATR Trailing Stop with 2% Equity Cap`,
    ],
    suggestedAction: isBullish
      ? 'Favorable long setup with stop-loss protection below key swing level.'
      : isBearish
      ? 'De-risk long exposure or hold protective stops.'
      : 'Maintain cash reserves until high-confluence breakout triggers.',
  });

  if (!ai) {
    return generateRuleBasedInsights();
  }

  try {
    const prompt = `You are the APEX AI Trading Analyst. Provide a concise, highly objective, professional market assessment based on this live paper-trading snapshot:
- Pair: ${symbol} (${timeframe})
- Current Price: $${lastPrice}
- Technical Confluence Signal: ${signal?.type || 'HOLD'} (Confidence: ${signal?.confidence || 0}%)
- Indicator Breakdown: RSI=${signal?.indicators?.rsi?.toFixed(1) || 'N/A'}, MACD Hist=${signal?.indicators?.macdHist?.toFixed(2) || 'N/A'}, EMA Trend=${signal?.indicators?.emaTrend?.toFixed(1) || 'N/A'}
- Virtual Account: Equity=$${account.equity.toFixed(2)}, Realized PnL=$${account.totalRealizedPnl.toFixed(2)}, Open Positions=${positions.length}
- Recent 5 Candle Closes: ${recentCandles.map((c) => c.close.toFixed(2)).join(', ')}

Return your response strictly in valid JSON with this schema:
{
  "insights": "2-3 sentence market reasoning explaining momentum and structure",
  "recommendation": "STRONG_BUY" | "BUY" | "HOLD" | "SELL" | "STRONG_SELL",
  "riskScore": number between 1 and 10,
  "keyFactors": ["factor 1", "factor 2", "factor 3"],
  "suggestedAction": "1 concise sentence actionable advice"
}`;

    const parsed = await callGeminiWithRetry(ai, prompt);

    return {
      insights: parsed.insights || 'Market evaluation complete.',
      recommendation: parsed.recommendation || 'HOLD',
      riskScore: typeof parsed.riskScore === 'number' ? parsed.riskScore : 5,
      keyFactors: Array.isArray(parsed.keyFactors) ? parsed.keyFactors : ['Momentum assessment', 'Volatility tracking'],
      suggestedAction: parsed.suggestedAction || 'Monitor confluence signals.',
    };
  } catch (err: any) {
    console.info('[GeminiAdvisor] Temporary demand spike, using quantitative engine fallback.');
    return generateRuleBasedInsights('Quant Fallback Active');
  }
}
