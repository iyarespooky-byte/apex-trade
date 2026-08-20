import React, { useState, useEffect } from 'react';
import { Database, CheckCircle2, AlertCircle, Copy, Check, ExternalLink, RefreshCw, Key, Shield } from 'lucide-react';

interface SupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SupabaseModal: React.FC<SupabaseModalProps> = ({ isOpen, onClose }) => {
  const [supabaseUrl, setSupabaseUrl] = useState<string>('');
  const [supabaseKey, setSupabaseKey] = useState<string>('');
  const [status, setStatus] = useState<{
    configured: boolean;
    url?: string;
    hasKey?: boolean;
    connectionTest?: { success: boolean; error?: string; details?: any };
  } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const sqlSchema = `-- ====================================================================
-- APEX TRADING CORE - SUPABASE / POSTGRESQL PRODUCTION SCHEMA
-- ====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. USERS / VIRTUAL ACCOUNTS
CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL DEFAULT 'Default Virtual Account',
    is_paper_trading BOOLEAN NOT NULL DEFAULT TRUE,
    starting_balance NUMERIC(18, 4) NOT NULL DEFAULT 10000.0000,
    balance NUMERIC(18, 4) NOT NULL DEFAULT 10000.0000,
    equity NUMERIC(18, 4) NOT NULL DEFAULT 10000.0000,
    total_realized_pnl NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    total_realized_pnl_pct NUMERIC(8, 4) NOT NULL DEFAULT 0.0000,
    total_unrealized_pnl NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    total_fees_paid NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    win_rate NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    total_trades INT NOT NULL DEFAULT 0,
    winning_trades INT NOT NULL DEFAULT 0,
    losing_trades INT NOT NULL DEFAULT 0,
    profit_factor NUMERIC(8, 4) NOT NULL DEFAULT 1.0000,
    max_drawdown_pct NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    peak_equity NUMERIC(18, 4) NOT NULL DEFAULT 10000.0000,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ACTIVE POSITIONS
CREATE TABLE IF NOT EXISTS positions (
    id VARCHAR(64) PRIMARY KEY,
    account_id UUID REFERENCES accounts(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    side VARCHAR(10) NOT NULL DEFAULT 'LONG',
    entry_price NUMERIC(18, 4) NOT NULL,
    current_price NUMERIC(18, 4) NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL,
    cost_basis NUMERIC(18, 4) NOT NULL,
    stop_loss NUMERIC(18, 4) NOT NULL,
    take_profit NUMERIC(18, 4) NOT NULL,
    unrealized_pnl NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    confidence INT NOT NULL DEFAULT 70,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. TRADES LEDGER (AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS trades (
    id VARCHAR(64) PRIMARY KEY,
    account_id UUID REFERENCES accounts(id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    side VARCHAR(10) NOT NULL,
    entry_price NUMERIC(18, 4) NOT NULL,
    exit_price NUMERIC(18, 4) NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL,
    stop_loss NUMERIC(18, 4) NOT NULL DEFAULT 0,
    take_profit NUMERIC(18, 4) NOT NULL DEFAULT 0,
    realized_pnl NUMERIC(18, 4) NOT NULL,
    realized_pnl_pct NUMERIC(8, 4) NOT NULL,
    fees NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    exit_reason VARCHAR(30) NOT NULL,
    confidence INT NOT NULL DEFAULT 70,
    opened_at TIMESTAMPTZ NOT NULL,
    closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ENABLE ROW LEVEL SECURITY (RLS) & ALLOW ANONYMOUS ACCESS FOR PAPER TRADING
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read-write for paper trading accounts" ON accounts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read-write for paper trading positions" ON positions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read-write for paper trading trades" ON trades FOR ALL USING (true) WITH CHECK (true);
`;

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/v1/supabase/status');
      const data = await res.json();
      setStatus(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg(null);
    if (!supabaseUrl || !supabaseKey) {
      setSaveMsg({ type: 'error', text: 'Please provide both Supabase URL and Key.' });
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/v1/supabase/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: supabaseUrl, key: supabaseKey }),
      });
      const data = await res.json();
      if (data.success) {
        setSaveMsg({ type: 'success', text: 'Connected to Supabase! Testing synchronization...' });
        await fetchStatus();
      } else {
        setSaveMsg({ type: 'error', text: data.message || 'Failed to connect.' });
      }
    } catch (err: any) {
      setSaveMsg({ type: 'error', text: err?.message || 'Network error connecting to backend.' });
    } finally {
      setLoading(false);
    }
  };

  const handleCopySchema = () => {
    navigator.clipboard.writeText(sqlSchema);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-mono flex items-center gap-2">
                SUPABASE / POSTGRESQL INTEGRATION
              </h2>
              <p className="text-xs text-zinc-400">Persistent Cloud Database for Paper Trades, Positions & Account Balance</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-900 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-zinc-300 font-mono">
          {/* Connection Status Banner */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-3 w-3 rounded-full ${
                    status?.connectionTest?.success
                      ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50'
                      : status?.configured
                      ? 'bg-amber-500'
                      : 'bg-zinc-600'
                  }`}
                />
                <div>
                  <div className="font-bold text-white">
                    {status?.connectionTest?.success
                      ? 'SUPABASE CLOUD DATABASE CONNECTED & SYNCED'
                      : status?.configured
                      ? 'CONFIGURED (AWAITING TABLE SCHEMA CREATION)'
                      : 'LOCAL RESILIENT MEMORY MODE (NO CLOUD DB CONNECTED)'}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {status?.connectionTest?.success
                      ? 'Trades and positions are being automatically persisted to Supabase PostgreSQL.'
                      : status?.configured && status.connectionTest?.error
                      ? status.connectionTest.error
                      : 'You can configure your Supabase URL & Key below, or set them in the environment.'}
                  </div>
                </div>
              </div>

              <button
                onClick={fetchStatus}
                disabled={loading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs font-semibold text-zinc-200 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Test Connection</span>
              </button>
            </div>
          </div>

          {/* Quick Setup Form */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 space-y-4">
            <div className="flex items-center gap-2 font-bold text-white text-xs">
              <Key className="h-4 w-4 text-emerald-400" />
              <span>CONNECT YOUR SUPABASE PROJECT</span>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Supabase Project URL</label>
                  <input
                    type="text"
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                    placeholder="https://xyzcompany.supabase.co"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Supabase Anon Key or Service Role Key</label>
                  <input
                    type="password"
                    value={supabaseKey}
                    onChange={(e) => setSupabaseKey(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <p className="text-[10px] text-zinc-500">
                  Tip: Keys can also be permanently stored via the project Settings / Secrets menu.
                </p>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-xs transition-colors flex items-center gap-1.5"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Connect & Sync</span>
                </button>
              </div>

              {saveMsg && (
                <div
                  className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                    saveMsg.type === 'success'
                      ? 'bg-emerald-950/70 border border-emerald-800 text-emerald-300'
                      : 'bg-rose-950/70 border border-rose-800 text-rose-300'
                  }`}
                >
                  {saveMsg.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
                  <span>{saveMsg.text}</span>
                </div>
              )}
            </form>
          </div>

          {/* SQL Schema Step-by-Step Instructions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-white">
                <Database className="h-4 w-4 text-cyan-400" />
                <span>STEP 1: RUN THIS SQL SCHEMA IN SUPABASE SQL EDITOR</span>
              </div>
              <button
                onClick={handleCopySchema}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-950 border border-emerald-700/60 hover:bg-emerald-900 rounded-lg text-emerald-300 text-xs font-bold transition-all"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'COPIED TO CLIPBOARD!' : 'COPY SQL SCHEMA'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 max-h-56 overflow-y-auto text-[11px] text-zinc-400">
              <pre className="font-mono">{sqlSchema}</pre>
            </div>

            <div className="text-[11px] text-zinc-400 flex items-center gap-2 bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/80">
              <ExternalLink className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <span>
                Go to your <strong className="text-white">Supabase Dashboard → SQL Editor</strong>, paste this script, and click <strong className="text-emerald-400">Run</strong>. All tables (`accounts`, `positions`, `trades`) and policies will be created instantly.
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="border-t border-zinc-800 px-6 py-3 bg-zinc-950 flex items-center justify-between">
          <span className="text-[11px] text-zinc-500 font-mono">
            Full-stack paper trading engine is running live on Port 3000
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold font-mono transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
