import {
  RiskParams,
  VirtualAccount,
  PaperPosition,
  StrategySignal,
} from '../types/trading';

export const DEFAULT_RISK_PARAMS: RiskParams = {
  startingBalance: 10000,
  maxRiskPerTradePct: 2.0, // 2% account equity at risk per trade
  maxOpenPositions: 3,
  stopLossPct: 2.5, // 2.5% default stop loss
  takeProfitPct: 5.0, // 5.0% default take profit (1:2 R/R ratio)
  maxDrawdownLimitPct: 15.0, // 15% drawdown threshold
  slippagePct: 0.05, // 0.05% realistic execution slippage
  makerFeePct: 0.02, // 0.02%
  takerFeePct: 0.075, // 0.075% standard taker exchange fee
  emergencyStopEnabled: false,
};

export interface RiskCheckResult {
  isApproved: boolean;
  rejectReason?: string;
  calculatedQuantity: number;
  calculatedStopLoss: number;
  calculatedTakeProfit: number;
  riskAmountUsdt: number;
  estimatedCostUsdt: number;
}

export class RiskManager {
  private params: RiskParams;
  private lastTradeTimestamp: Record<string, number> = {};
  private minOrderCooldownMs: number = 30000; // 30s cooldown per symbol to prevent order spam

  constructor(params: RiskParams = DEFAULT_RISK_PARAMS) {
    this.params = { ...params };
  }

  public updateParams(newParams: Partial<RiskParams>): void {
    this.params = { ...this.params, ...newParams };
  }

  public getParams(): RiskParams {
    return { ...this.params };
  }

  /**
   * Evaluates a trade signal against risk parameters and calculates strict position sizing.
   */
  public evaluateTradeRisk(
    signal: StrategySignal,
    account: VirtualAccount,
    openPositions: PaperPosition[]
  ): RiskCheckResult {
    // 1. Emergency Stop Check
    if (this.params.emergencyStopEnabled) {
      return {
        isApproved: false,
        rejectReason: 'Emergency Bot Stop is active. New trade orders are blocked.',
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    // 2. Max Drawdown Circuit Breaker
    if (account.maxDrawdownPct >= this.params.maxDrawdownLimitPct) {
      return {
        isApproved: false,
        rejectReason: `Max Drawdown Limit breached (${account.maxDrawdownPct.toFixed(1)}% >= ${this.params.maxDrawdownLimitPct}% limit). Trading circuit breaker tripped.`,
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    // 3. Max Open Positions Check
    if (openPositions.length >= this.params.maxOpenPositions) {
      return {
        isApproved: false,
        rejectReason: `Max simultaneous open positions limit reached (${openPositions.length}/${this.params.maxOpenPositions}).`,
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    // 4. Duplicate Position / Same Direction Check
    const existingPositionOnSymbol = openPositions.find((p) => p.symbol === signal.symbol);
    if (existingPositionOnSymbol) {
      return {
        isApproved: false,
        rejectReason: `An active position for ${signal.symbol} already exists (ID: ${existingPositionOnSymbol.id}). Duplicate orders are rejected.`,
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    // 5. Cooldown Check
    const now = Date.now();
    const lastTradeTime = this.lastTradeTimestamp[signal.symbol] || 0;
    if (now - lastTradeTime < this.minOrderCooldownMs) {
      const waitRemaining = Math.ceil((this.minOrderCooldownMs - (now - lastTradeTime)) / 1000);
      return {
        isApproved: false,
        rejectReason: `Order cooldown in effect for ${signal.symbol}. Please wait ${waitRemaining}s before next entry.`,
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    // 6. Stop-Loss & Take-Profit Calculation
    const entryPrice = signal.price;
    if (entryPrice <= 0) {
      return {
        isApproved: false,
        rejectReason: 'Invalid entry price.',
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    // Default to suggested SL/TP from Strategy (ATR-based) if valid, otherwise percentage-based
    let stopLoss = signal.suggestedStopLoss;
    let takeProfit = signal.suggestedTakeProfit;

    if (signal.type === 'BUY') {
      const minSl = entryPrice * (1 - this.params.stopLossPct / 100);
      // Ensure SL is below entry and not unreasonably tight or wide
      if (stopLoss >= entryPrice || stopLoss <= entryPrice * 0.8) {
        stopLoss = minSl;
      }
      if (takeProfit <= entryPrice) {
        takeProfit = entryPrice * (1 + this.params.takeProfitPct / 100);
      }
    } else if (signal.type === 'SELL') {
      const maxSl = entryPrice * (1 + this.params.stopLossPct / 100);
      if (stopLoss <= entryPrice || stopLoss >= entryPrice * 1.2) {
        stopLoss = maxSl;
      }
      if (takeProfit >= entryPrice) {
        takeProfit = entryPrice * (1 - this.params.takeProfitPct / 100);
      }
    }

    // 7. Sizing: Fixed-Fractional Risk formula
    // RiskAmount = AccountEquity * (MaxRiskPerTradePct / 100)
    // RiskPerUnit = |EntryPrice - StopLoss|
    // Qty = RiskAmount / RiskPerUnit
    const equity = Math.max(100, account.equity);
    const riskAmountUsdt = equity * (this.params.maxRiskPerTradePct / 100);
    const priceDelta = Math.abs(entryPrice - stopLoss);

    if (priceDelta <= 0) {
      return {
        isApproved: false,
        rejectReason: 'Stop loss distance cannot be zero.',
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    let calculatedQuantity = riskAmountUsdt / priceDelta;
    let estimatedCostUsdt = calculatedQuantity * entryPrice;

    // Hard ceiling: max position size should not exceed 40% of available cash balance
    const maxAllocatableCash = account.balance * 0.4;
    if (estimatedCostUsdt > maxAllocatableCash) {
      calculatedQuantity = maxAllocatableCash / entryPrice;
      estimatedCostUsdt = calculatedQuantity * entryPrice;
    }

    // Minimum notional order requirement (e.g. $10 USDT min order)
    if (estimatedCostUsdt < 10) {
      return {
        isApproved: false,
        rejectReason: `Calculated position size ($${estimatedCostUsdt.toFixed(2)}) is below minimum order size ($10.00).`,
        calculatedQuantity: 0,
        calculatedStopLoss: 0,
        calculatedTakeProfit: 0,
        riskAmountUsdt: 0,
        estimatedCostUsdt: 0,
      };
    }

    // Round quantity to 4 decimals for precision (e.g. BTC)
    calculatedQuantity = Math.round(calculatedQuantity * 10000) / 10000;

    return {
      isApproved: true,
      calculatedQuantity,
      calculatedStopLoss: Math.round(stopLoss * 100) / 100,
      calculatedTakeProfit: Math.round(takeProfit * 100) / 100,
      riskAmountUsdt: Math.round(riskAmountUsdt * 100) / 100,
      estimatedCostUsdt: Math.round(estimatedCostUsdt * 100) / 100,
    };
  }

  public recordTradeExecution(symbol: string): void {
    this.lastTradeTimestamp[symbol] = Date.now();
  }
}
