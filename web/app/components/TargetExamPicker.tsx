'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Search, Sparkles, Target, X } from 'lucide-react';
import { useAuth } from '../AuthContext';
import {
  MAX_TARGET_EXAMS, TargetExamOption, attemptedTests, searchTargetExams, suggestTargetExams, targetExamGroups,
} from '../lib/targetExams';

// "Which exams are you preparing for?" Opens by itself once after the first login (mode "first",
// closing it counts as "skip"), and from the My exams section / profile to change the choice.

export default function TargetExamPicker({ open, mode, onClose }: { open: boolean; mode: 'first' | 'edit'; onClose: () => void }) {
  const { currentUser, examCatalog, language, saveTargetExams } = useAuth();
  const hi = language === 'hi';
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => targetExamGroups(examCatalog), [examCatalog]);
  const byId = useMemo(() => new Map(groups.flatMap(g => g.exams).map(e => [e.id, e])), [groups]);
  const results = useMemo(() => searchTargetExams(groups, query), [groups, query]);
  const suggested = useMemo(() => {
    if (!currentUser) return [];
    return suggestTargetExams(examCatalog, attemptedTests(currentUser.testSessions), []).map(id => byId.get(id)).filter(Boolean) as TargetExamOption[];
  }, [currentUser, examCatalog, byId]);

  // Fresh start each time it opens: the saved choice (exams no longer in the catalogue dropped)
  useEffect(() => {
    if (!open) return;
    setSelected((currentUser?.targetExams || []).filter(id => byId.has(id)));
    setQuery('');
    setError('');
    setSaving(false);
    const t = setTimeout(() => searchRef.current?.focus({ preventScroll: true }), 120);
    return () => clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (ids: string[]) => {
    setSaving(true);
    setError('');
    const res = await saveTargetExams(ids);
    setSaving(false);
    if (res.success || (mode === 'first' && ids.length === 0)) onClose();
    else setError(res.error || (hi ? 'सेव नहीं हो सका। फिर कोशिश करें।' : 'Could not save. Please try again.'));
  };
  const dismiss = () => {
    if (saving) return;
    if (mode === 'first') save([]); // never asked again by itself; can still be picked later
    else onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !currentUser) return null;

  const full = selected.length >= MAX_TARGET_EXAMS;
  const toggle = (id: string) => {
    setError('');
    setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : s.length >= MAX_TARGET_EXAMS ? s : [...s, id]));
  };
  const examName = (e: TargetExamOption) => (hi && e.nameHi ? e.nameHi : e.name);
  const catName = (e: { categoryName: string; categoryNameHi: string }) => (hi && e.categoryNameHi ? e.categoryNameHi : e.categoryName);

  const chip = (e: TargetExamOption, showCategory = false) => {
    const on = selected.includes(e.id);
    const blocked = !on && full;
    return (
      <button
        key={e.id}
        type="button"
        onClick={() => toggle(e.id)}
        disabled={blocked}
        aria-pressed={on}
        className={`group inline-flex items-center gap-1.5 max-w-full rounded-full border px-3 py-1.5 text-left text-xs sm:text-[13px] font-medium transition-colors ${
          on
            ? 'border-[#1e4e79] bg-[#1e4e79] text-white dark:border-blue-500 dark:bg-blue-600'
            : blocked
              ? 'cursor-not-allowed border-slate-200 text-slate-400 dark:border-slate-800 dark:text-slate-600'
              : 'border-slate-300 bg-white text-slate-700 hover:border-[#1e4e79] hover:text-[#1e4e79] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-400 dark:hover:text-blue-300'
        }`}
      >
        {on ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
        <span className="truncate">{examName(e)}</span>
        {showCategory ? <span className={`shrink-0 text-[11px] ${on ? 'text-white/75' : 'text-slate-400'}`}>· {catName(e)}</span> : null}
        {e.testCount > 0 ? (
          <span className={`shrink-0 rounded-full px-1.5 text-[10px] font-semibold ${on ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>{e.testCount}</span>
        ) : (
          <span className={`shrink-0 text-[10px] font-semibold ${on ? 'text-white/75' : 'text-amber-600 dark:text-amber-400'}`}>{hi ? 'जल्द' : 'Soon'}</span>
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 sm:p-4 animate-fade-in" onClick={dismiss}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="target-exam-title"
        onClick={e => e.stopPropagation()}
        className="flex h-[92dvh] sm:h-auto sm:max-h-[86vh] w-full sm:max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="border-b border-slate-200 px-4 sm:px-5 pt-4 pb-3 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-500">
              <Target className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="target-exam-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {hi ? 'आप किन परीक्षाओं की तैयारी कर रहे हैं?' : 'Which exams are you preparing for?'}
              </h2>
              <p className="mt-1 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400">
                {hi
                  ? `${MAX_TARGET_EXAMS} तक चुनें। ये आपके होम पेज पर सबसे ऊपर दिखेंगी, अगले टेस्ट के साथ।`
                  : `Pick up to ${MAX_TARGET_EXAMS}. They will sit at the top of your home page with your next test.`}
              </p>
            </div>
            <button type="button" onClick={dismiss} aria-label={hi ? 'बंद करें' : 'Close'} className="-mr-1 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
              <X className="h-5 w-5" />
            </button>
          </div>

          <label className="relative mt-3 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={hi ? 'परीक्षा खोजें, जैसे SSC CGL, NTPC, JEE' : 'Search exams, e.g. SSC CGL, NTPC, JEE'}
              aria-label={hi ? 'परीक्षा खोजें' : 'Search exams'}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-800 outline-none focus:border-[#1e4e79] focus:bg-white focus:ring-2 focus:ring-[#1e4e79]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label={hi ? 'खोज साफ़ करें' : 'Clear search'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>

          {/* Chosen so far */}
          <div className="mt-2.5 flex min-h-[28px] flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              {hi ? `चुनी गई ${selected.length}/${MAX_TARGET_EXAMS}` : `Chosen ${selected.length}/${MAX_TARGET_EXAMS}`}
            </span>
            {selected.map(id => {
              const e = byId.get(id);
              if (!e) return null;
              return (
                <button key={id} type="button" onClick={() => toggle(id)} aria-label={hi ? `${examName(e)} हटाएं` : `Remove ${examName(e)}`}
                  className="inline-flex max-w-[220px] items-center gap-1 rounded-full bg-[#1e4e79]/10 px-2.5 py-1 text-xs font-semibold text-[#1e4e79] hover:bg-[#1e4e79]/20 dark:bg-blue-500/15 dark:text-blue-300">
                  <span className="truncate">{examName(e)}</span>
                  <X className="h-3 w-3 shrink-0" />
                </button>
              );
            })}
            {full ? <span className="text-[11px] text-amber-600 dark:text-amber-400">{hi ? 'और जोड़ने के लिए एक हटाएं' : 'Remove one to add another'}</span> : null}
          </div>
        </div>

        {/* Exams */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-4">
          {query.trim() ? (
            results.length ? (
              <div className="flex flex-wrap gap-2">{results.slice(0, 40).map(e => chip(e, true))}</div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">{hi ? 'कोई परीक्षा नहीं मिली। दूसरा नाम लिखकर देखें।' : 'No exam found. Try another name.'}</p>
            )
          ) : (
            <>
              {suggested.length ? (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    {hi ? 'आपके दिए टेस्ट के आधार पर' : 'Based on the tests you took'}
                  </h3>
                  <div className="flex flex-wrap gap-2">{suggested.map(e => chip(e, true))}</div>
                </section>
              ) : null}
              {groups.map(g => (
                <section key={g.categoryId}>
                  <h3 className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                    {g.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={g.logoUrl} alt="" className="h-5 w-5 rounded object-contain bg-white" loading="lazy" />
                    ) : null}
                    {catName(g)}
                  </h3>
                  <div className="flex flex-wrap gap-2">{g.exams.map(e => chip(e))}</div>
                </section>
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 px-4 sm:px-5 py-3 dark:border-slate-800" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          {error ? <p className="mb-2 text-xs font-medium text-rose-600" role="alert">{error}</p> : null}
          <div className="flex items-center gap-3">
            <button type="button" onClick={dismiss} disabled={saving} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200">
              {mode === 'first' ? (hi ? 'अभी नहीं' : 'Skip for now') : (hi ? 'रद्द करें' : 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => save(selected)}
              disabled={saving || (mode === 'first' && selected.length === 0)}
              className="ml-auto inline-flex items-center gap-2 rounded-lg bg-[#1e4e79] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#173d60] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {selected.length
                ? (hi ? `सेव करें (${selected.length})` : `Save my exams (${selected.length})`)
                : mode === 'edit' ? (hi ? 'सब हटाकर सेव करें' : 'Save with none') : (hi ? 'परीक्षा चुनें' : 'Pick an exam')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
