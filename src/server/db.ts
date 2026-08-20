import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { VirtualAccount, PaperPosition, PaperTradeRecord, StrategyParams, RiskParams } from '../types/trading';

// Default initial state
const DEFAULT_STARTING_BALANCE = 10000;

export class DatabaseService {
  private supabase: SupabaseClient | null = null;
  private supabaseUrl: string = '';
  private supabaseKey: string = '';

  // In-memory resilient state
  private account: VirtualAccount = {
    startingBalance: DEFAULT_STARTING_BALANCE,
    balance: DEFAULT_STARTING_BALANCE,
    equity: DEFAULT_STARTING_BALANCE,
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
    peakEquity: DEFAULT_STARTING_BALANCE,
  };

  private openPositions: PaperPosition[] = [];
  private tradeHistory: PaperTradeRecord[] = [];
  private logs: { id: string; timestamp: number; type: string; message: string }[] = [];

  constructor() {
    const url = process.env.SUPABASE_URL || '';
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || '';
    if (url && key) {
      this.initSupabase(url, key);
    }
  }

  public initSupabase(url: string, key: string): { success: boolean; message: string } {
    try {
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        return { success: false, message: 'Supabase URL must start with https://' };
      }
      this.supabaseUrl = url;
      this.supabaseKey = key;
      this.supabase = createClient(url, key, {
        auth: { persistSession: false },
      });
      console.log(`[DatabaseService] Supabase client initialized for ${url}`);
      return { success: true, message: 'Supabase client connected successfully.' };
    } catch (err: any) {
      console.error('[DatabaseService] Failed to init Supabase:', err);
      this.supabase = null;
      return { success: false, message: err?.message || 'Failed to initialize Supabase client.' };
    }
  }

  public getSupabaseStatus() {
    return {
      configured: Boolean(this.supabase),
      url: this.supabaseUrl ? `${this.supabaseUrl.substring(0, 18)}...` : '',
      hasKey: Boolean(this.supabaseKey),
    };
  }

  public async testSupabaseConnection(): Promise<{ success: boolean; error?: string; details?: any }> {
    if (!this.supabase) {
      return { success: false, error: 'Supabase client is not configured with valid URL & Key.' };
    }

    try {
      // Test querying accounts table
      const { data, error } = await this.supabase.from('accounts').select('id, balance').limit(1);
      if (error) {
        // Check if table missing
        if (error.code === '42P01' || error.message.includes('relation "accounts" does not exist')) {
          return {
            success: false,
            error: 'Tables not yet created in Supabase. Please run the SQL schema in your Supabase SQL Editor.',
            details: error,
          };
        }
        return { success: false, error: error.message, details: error };
      }

      return { success: true, details: { rowCount: data?.length || 0 } };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Connection test failed.' };
    }
  }

  public async syncToSupabase(): Promise<{ success: boolean; message: string }> {
    if (!this.supabase) {
      return { success: false, message: 'Supabase is not configured yet. Using local state.' };
    }

    try {
      // Upsert account
      const { error: accErr } = await this.supabase.from('accounts').upsert({
        id: '00000000-0000-0000-0000-000000000001',
        name: 'APEX Bot Main Paper Account',
        starting_balance: this.account.startingBalance,
        balance: this.account.balance,
        equity: this.account.equity,
        total_realized_pnl: this.account.totalRealizedPnl,
        total_realized_pnl_pct: this.account.totalRealizedPnlPct,
        total_unrealized_pnl: this.account.totalUnrealizedPnl,
        total_fees_paid: this.account.totalFeesPaid,
        win_rate: this.account.winRate,
        total_trades: this.account.totalTrades,
        winning_trades: this.account.winningTrades,
        losing_trades: this.account.losingTrades,
        profit_factor: this.account.profitFactor,
        max_drawdown_pct: this.account.maxDrawdownPct,
        peak_equity: this.account.peakEquity,
        updated_at: new Date().toISOString(),
      });

      if (accErr) {
        console.warn('[DatabaseService] Supabase account sync warning:', accErr.message);
      }

      return { success: true, message: 'Synchronized latest state with Supabase.' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Sync failed.' };
    }
  }

  // Getters & Setters for in-memory & Supabase
  public getAccount(): VirtualAccount {
    return { ...this.account };
  }

  public setAccount(account: VirtualAccount) {
    this.account = { ...account };
    if (this.supabase) {
      this.syncToSupabase().catch(() => {});
    }
  }

  public getPositions(): PaperPosition[] {
    return [...this.openPositions];
  }

  public setPositions(positions: PaperPosition[]) {
    this.openPositions = [...positions];
  }

  public addPosition(position: PaperPosition) {
    this.openPositions.push(position);
    if (this.supabase) {
      Promise.resolve(
        this.supabase.from('positions').upsert({
          id: position.id,
          symbol: position.symbol,
          side: position.side,
          entry_price: position.entryPrice,
          current_price: position.currentPrice,
          quantity: position.quantity,
          cost_basis: position.costBasis,
          stop_loss: position.stopLoss,
          take_profit: position.takeProfit,
          unrealized_pnl: position.unrealizedPnl,
          confidence: position.signalConfidence,
          opened_at: new Date(position.entryTime).toISOString(),
        })
      ).catch((e: any) => console.warn('Supabase addPosition error:', e?.message));
    }
  }

  public removePosition(id: string) {
    this.openPositions = this.openPositions.filter((p) => p.id !== id);
    if (this.supabase) {
      Promise.resolve(this.supabase.from('positions').delete().eq('id', id)).catch(() => {});
    }
  }

  public getTrades(): PaperTradeRecord[] {
    return [...this.tradeHistory];
  }

  public addTrade(trade: PaperTradeRecord) {
    this.tradeHistory.unshift(trade);
    if (this.supabase) {
      Promise.resolve(
        this.supabase.from('trades').insert({
          id: trade.id,
          symbol: trade.symbol,
          side: trade.side,
          entry_price: trade.entryPrice,
          exit_price: trade.exitPrice,
          quantity: trade.quantity,
          stop_loss: 0,
          take_profit: 0,
          realized_pnl: trade.realizedPnl,
          realized_pnl_pct: trade.realizedPnlPct,
          fees: trade.feePaid,
          exit_reason: trade.exitReason,
          confidence: trade.signalConfidence,
          opened_at: new Date(trade.entryTime).toISOString(),
          closed_at: new Date(trade.exitTime).toISOString(),
        })
      ).catch((e: any) => console.warn('Supabase addTrade error:', e?.message));
    }
  }

  public clearAll() {
    this.openPositions = [];
    this.tradeHistory = [];
    this.account = {
      startingBalance: DEFAULT_STARTING_BALANCE,
      balance: DEFAULT_STARTING_BALANCE,
      equity: DEFAULT_STARTING_BALANCE,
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
      peakEquity: DEFAULT_STARTING_BALANCE,
    };
  }

  public addLog(type: string, message: string) {
    this.logs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      type,
      message,
    });
    if (this.logs.length > 100) this.logs.pop();
  }

  public getLogs() {
    return [...this.logs];
  }
}

export const dbService = new DatabaseService();
