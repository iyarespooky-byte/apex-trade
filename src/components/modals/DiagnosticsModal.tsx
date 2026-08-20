import React, { useState, useEffect } from 'react';
import { runAllTests } from '../../tests/tradingEngine.test';
import { ShieldCheck, CheckCircle2, XCircle, X, RotateCcw } from 'lucide-react';

interface DiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DiagnosticsModal: React.FC<DiagnosticsModalProps> = ({ isOpen, onClose }) => {
  const [testResults, setTestResults] = useState<{ name: string; passed: boolean; message?: string }[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const executeTests = () => {
    setIsRunning(true);
    setTimeout(() => {
      const results = runAllTests();
      setTestResults(results);
      setIsRunning(false);
    }, 150);
  };

  useEffect(() => {
    if (isOpen) {
      executeTests();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const passedCount = testResults.filter((r) => r.passed).length;
  const totalCount = testResults.length;
  const allPassed = passedCount === totalCount && totalCount > 0;

  return (
    <div id="diagnostics-modal-backdrop" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div id="diagnostics-modal-card" className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-mono text-sm font-bold text-white">SYSTEM INTEGRITY & UNIT TESTS</h3>
              <p className="text-[11px] text-zinc-400">Mathematical validation of trading models & risk guards</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status Score */}
        <div className="mt-4 flex items-center justify-between rounded-lg bg-zinc-900/60 p-3 border border-zinc-800 font-mono text-xs">
          <div>
            <span className="text-zinc-400">STATUS:</span>{' '}
            <span className={allPassed ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              {isRunning ? 'RUNNING SUITE...' : allPassed ? 'ALL TESTS PASSED' : 'CHECK FAILED'}
            </span>
          </div>
          <div className="text-zinc-300 font-semibold">
            {passedCount} / {totalCount} PASSED
          </div>
        </div>

        {/* Test List */}
        <div className="mt-3 space-y-2 max-h-72 overflow-y-auto pr-1">
          {testResults.map((t, idx) => (
            <div
              key={idx}
              className="flex items-start justify-between rounded bg-zinc-900/40 p-2.5 border border-zinc-800/60 text-xs font-mono"
            >
              <div className="flex items-center gap-2">
                {t.passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                )}
                <div>
                  <span className="text-zinc-200 font-medium">{t.name}</span>
                  {t.message && <div className="text-[10px] text-zinc-500 mt-0.5">{t.message}</div>}
                </div>
              </div>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                  t.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {t.passed ? 'PASS' : 'FAIL'}
              </span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-5 flex justify-between border-t border-zinc-800 pt-3">
          <button
            onClick={executeTests}
            disabled={isRunning}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Re-run Suite</span>
          </button>
          <button
            onClick={onClose}
            className="rounded-lg bg-zinc-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
