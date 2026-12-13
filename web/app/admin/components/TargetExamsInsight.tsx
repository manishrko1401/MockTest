'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Target } from 'lucide-react';
import { useAuth } from '../../AuthContext';
import { examTests, findTargetExam } from '../../lib/targetExams';

// Admin: which exams students said they prepare for (the "My exams" pop-up), so new tests can go
// where the demand is. Exams without tests yet are marked.

type Row = { examId: string; students: number };

export default function TargetExamsInsight() {
  const { examCatalog } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [totals, setTotals] = useState({ answered: 0, skipped: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/db', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'admin-target-exams', data: {} }) });
      const j = await res.json();
      if (!j.success) throw new Error(j.error || 'Could not load');
      setRows(j.exams || []);
      setTotals({ answered: j.answered || 0, skipped: j.skipped || 0 });
    } catch (e: any) {
      setError(e?.message || 'Could not load');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const max = Math.max(1, ...(rows || []).map(r => r.students));

  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        <Target className="h-5 w-5 text-orange-500" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Exams students prepare for</h2>
        <button type="button" onClick={load} disabled={loading} className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        From the &ldquo;Which exams are you preparing for?&rdquo; pop-up (website and app). {totals.answered} students chose exams, {totals.skipped} skipped.
      </p>
      {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
      {rows && !rows.length ? <p className="mt-4 text-sm text-slate-500">No answers yet.</p> : null}
      {rows && rows.length ? (
        <ul className="mt-4 space-y-2">
          {rows.map(r => {
            const found = findTargetExam(examCatalog, r.examId);
            const tests = found ? examTests(found.exam as any).length : 0;
            return (
              <li key={r.examId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
                <div className="min-w-0">
                  <span className="font-medium text-slate-800 dark:text-slate-100">{found ? found.exam.name : r.examId}</span>
                  <span className="ml-2 text-xs text-slate-400">{found ? found.category.name : 'removed from catalogue'}</span>
                  {found && tests === 0 ? <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">no tests yet</span> : null}
                </div>
                <span className="text-right font-semibold tabular-nums text-slate-700 dark:text-slate-200">{r.students}</span>
                <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-[#1e4e79] dark:bg-blue-500" style={{ width: `${(r.students / max) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
