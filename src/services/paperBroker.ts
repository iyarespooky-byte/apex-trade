import {
  PaperPosition,
  PaperTradeRecord,
  VirtualAccount,
  RiskParams,
  StrategySignal,
} from '../types/trading';

export class PaperBroker {
  private account: VirtualAccount;
  private openPositions: PaperPosition[] = [];
  private tradeHistory: PaperTradeRecord[] = [];
  private riskParams: RiskParams;

  constructor(startingBalance: number = 10000, riskParams: RiskParams) {
    this.riskParams = { ...riskParams, startingBalance };
    this.account = {
      startingBalance,
      balance: startingBalance,
      equity: startingBalance,
      totalRealizedPnl: 0,
      totalRealizedPnlPct: 0,
      totalUnrealizedPnl: 0,
      totalFeesPaid: 0,
      winRate: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      profitFactor: 1,
      maxDrawdownPct: 0,
      peakEquity: startingBalance,
    };
  }

  public getAccount(): VirtualAccount {
    return { ...this.account };
  }

  public getOpenPositions(): PaperPosition[] {
    return [...this.openPositions];
  }

  public getTradeHistory(): PaperTradeRecord[] {
    return [...this.tradeHistory];
  }

  public resetAccount(newStartingBalance?: number): void {
    const start = newStartingBalance ?? this.riskParams.startingBalance;
    this.openPositions = [];
    this.tradeHistory = [];
    this.account = {
      startingBalance: start,
      balance: start,
      equity: start,
      totalRealizedPnl: 0,
      totalRealizedPnlPct: 0,
      totalUnrealizedPnl: 0,
      totalFeesPaid: 0,
      winRate: 0,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      profitFactor: 1,
      maxDrawdownPct: 0,
      peakEquity: start,
    };
  }

  /**
   * Opens a paper simulated position
   */
  public openPosition(
    signal: StrategySignal,
    quantity: number,
    stopLoss: number,
    takeProfit: number
  ): PaperPosition | null {
    const side = signal.type === 'BUY' ? 'LONG' : 'SHORT';
    const slippageMultiplier =
      side === 'LONG'
        ? 1 + this.riskParams.slippagePct / 100
        : 1 - this.riskParams.slippagePct / 100;

    const fillPrice = signal.price * slippageMultiplier;
    const costBasis = fillPrice * quantity;
    const takerFee = costBasis * (this.riskParams.takerFeePct / 100);
    const totalRequiredCash = costBasis + takerFee;

    if (this.account.balance < totalRequiredCash) {
      return null;
    }

    // Deduct cash balance and record fee
    this.account.balance -= totalRequiredCash;
    this.account.totalFeesPaid += takerFee;

    const newPosition: PaperPosition = {
      id: `pos-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      symbol: signal.symbol,
      side,
      entryPrice: fillPrice,
      currentPrice: fillPrice,
      quantity,
      costBasis,
      stopLoss,
      takeProfit,
      unrealizedPnl: 0,
      unrealizedPnlPct: 0,
      entryTime: Date.now(),
      signalConfidence: signal.confidence,
      entryReason: signal.summary,
    };

    this.openPositions.push(newPosition);
    this.updateAccountMetrics();
    return newPosition;
  }

  /**
   * Updates all open positions with latest mark price and checks for SL/TP triggers
   */
  public onPriceTick(
    symbol: string,
    currentPrice: number,
    timestamp: number = Date.now()
  ): { closedTrades: PaperTradeRecord[] } {
    const closedTrades: PaperTradeRecord[] = [];
    const remainingPositions: PaperPosition[] = [];

    for (const position of this.openPositions) {
      if (position.symbol !== symbol) {
        remainingPositions.push(position);
        continue;
      }

      position.currentPrice = currentPrice;

      // Calculate unrealized P&L
      let pnl = 0;
      if (position.side === 'LONG') {
        pnl = (currentPrice - position.entryPrice) * position.quantity;
      } else {
        pnl = (position.entryPrice - currentPrice) * position.quantity;
      }

      position.unrealizedPnl = pnl;
      position.unrealizedPnlPct = (pnl / position.costBasis) * 100;

      // Check Stop-Loss trigger
      let exitReason: PaperTradeRecord['exitReason'] | null = null;

      if (position.side === 'LONG') {
        if (currentPrice <= position.stopLoss) {
          exitReason = 'STOP_LOSS';
        } else if (currentPrice >= position.takeProfit) {
          exitReason = 'TAKE_PROFIT';
        }
      } else {
        if (currentPrice >= position.stopLoss) {
          exitReason = 'STOP_LOSS';
        } else if (currentPrice <= position.takeProfit) {
          exitReason = 'TAKE_PROFIT';
        }
      }

      if (exitReason) {
        const trade = this.executeClosePosition(position, currentPrice, exitReason, timestamp);
        closedTrades.push(trade);
      } else {
        remainingPositions.push(position);
      }
    }

    this.openPositions = remainingPositions;
    this.updateAccountMetrics();
    return { closedTrades };
  }

  /**
   * Manually closes a specific position
   */
  public closePositionManually(
    positionId: string,
    currentPrice: number,
    reason: PaperTradeRecord['exitReason'] = 'MANUAL_CLOSE'
  ): PaperTradeRecord | null {
    const idx = this.openPositions.findIndex((p) => p.id === positionId);
    if (idx === -1) return null;

    const position = this.openPositions[idx];
    const trade = this.executeClosePosition(position, currentPrice, reason, Date.now());
    this.openPositions.splice(idx, 1);
    this.updateAccountMetrics();
    return trade;
  }

  /**
   * Emergency close of all positions
   */
  public closeAllPositions(currentPrice: number): PaperTradeRecord[] {
    const trades: PaperTradeRecord[] = [];
    for (const position of this.openPositions) {
      const trade = this.executeClosePosition(
        position,
        currentPrice,
        'EMERGENCY_STOP',
        Date.now()
      );
      trades.push(trade);
    }
    this.openPositions = [];
    this.updateAccountMetrics();
    return trades;
  }

  private executeClosePosition(
    position: PaperPosition,
    marketPrice: number,
    exitReason: PaperTradeRecord['exitReason'],
    exitTime: number
  ): PaperTradeRecord {
    const slippageMultiplier =
      position.side === 'LONG'
        ? 1 - this.riskParams.slippagePct / 100
        : 1 + this.riskParams.slippagePct / 100;

    const exitPrice = marketPrice * slippageMultiplier;
    const grossReturn = exitPrice * position.quantity;
    const exitFee = grossReturn * (this.riskParams.takerFeePct / 100);

    let grossPnl = 0;
    if (position.side === 'LONG') {
      grossPnl = (exitPrice - position.entryPrice) * position.quantity;
    } else {
      grossPnl = (position.entryPrice - exitPrice) * position.quantity;
    }

    const netPnl = grossPnl - exitFee;
    const netPnlPct = (netPnl / position.costBasis) * 100;

    // Return cost basis + net PnL back into cash balance
    const returnedCash = position.costBasis + netPnl;
    this.account.balance += Math.max(0, returnedCash);
    this.account.totalRealizedPnl += netPnl;
    this.account.totalFeesPaid += exitFee;

    const tradeRecord: PaperTradeRecord = {
      id: `trd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      positionId: position.id,
      symbol: position.symbol,
      side: position.side,
      entryPrice: position.entryPrice,
      exitPrice,
      quantity: position.quantity,
      costBasis: position.costBasis,
      feePaid: exitFee,
      realizedPnl: netPnl,
      realizedPnlPct: netPnlPct,
      entryTime: position.entryTime,
      exitTime,
      exitReason,
      signalConfidence: position.signalConfidence,
    };

    this.tradeHistory.unshift(tradeRecord);
    return tradeRecord;
  }

  private updateAccountMetrics(): void {
    let totalUnrealized = 0;
    let totalPositionCost = 0;

    for (const pos of this.openPositions) {
      totalUnrealized += pos.unrealizedPnl;
      totalPositionCost += pos.costBasis;
    }

    this.account.totalUnrealizedPnl = totalUnrealized;
    this.account.equity = this.account.balance + totalPositionCost + totalUnrealized;
    this.account.totalRealizedPnlPct =
      (this.account.totalRealizedPnl / this.account.startingBalance) * 100;

    // Track peak equity and max drawdown
    if (this.account.equity > this.account.peakEquity) {
      this.account.peakEquity = this.account.equity;
    }

    const currentDrawdown =
      this.account.peakEquity > 0
        ? ((this.account.peakEquity - this.account.equity) / this.account.peakEquity) * 100
        : 0;

    if (currentDrawdown > this.account.maxDrawdownPct) {
      this.account.maxDrawdownPct = currentDrawdown;
    }

    // Trade statistics
    this.account.totalTrades = this.tradeHistory.length;
    let wins = 0;
    let losses = 0;
    let grossWinsPnl = 0;
    let grossLossesPnl = 0;

    for (const t of this.tradeHistory) {
      if (t.realizedPnl > 0) {
        wins++;
        grossWinsPnl += t.realizedPnl;
      } else {
        losses++;
        grossLossesPnl += Math.abs(t.realizedPnl);
      }
    }

    this.account.winningTrades = wins;
    this.account.losingTrades = losses;
    this.account.winRate =
      this.account.totalTrades > 0 ? (wins / this.account.totalTrades) * 100 : 0;
    this.account.profitFactor =
      grossLossesPnl > 0 ? grossWinsPnl / grossLossesPnl : wins > 0 ? 999 : 1;
  }
}
