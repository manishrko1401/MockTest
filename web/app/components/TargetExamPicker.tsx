'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Loader2, Search, Sparkles, Target, X } from 'lucide-react';
import { useAuth } from '../AuthContext';
import {
  TargetExamGroup, TargetExamOption, attemptedTests, searchTargetExams, suggestTargetExams, targetExamGroups,
} from '../lib/targetExams';

// "Which exams are you preparing for?" Opens by itself once after the first login (mode "first",
// closing it counts as "skip"), and from the My exams section / profile to change the choice.
// Two steps: first the exam categories, then the exams of the category the student opens.
// Search jumps straight to exams from any category.

function Logo({ src, label, size = 'md' }: { src: string; label: string; size?: 'sm' | 'md' }) {
  const [broken, setBroken] = useState(false);
  const box = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-11 w-11 text-sm';
  if (src && !broken) {
    return (
      <span className={`${box} flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <span className={`${box} flex shrink-0 items-center justify-center rounded-lg bg-[#1e4e79]/10 font-bold text-[#1e4e79] dark:bg-blue-500/15 dark:text-blue-300`}>
      {(label.trim()[0] || '?').toUpperCase()}
    </span>
  );
}

export default function TargetExamPicker({ open, mode, onClose }: { open: boolean; mode: 'first' | 'edit'; onClose: () => void }) {
  const { currentUser, examCatalog, language, saveTargetExams } = useAuth();
  const hi = language === 'hi';
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => targetExamGroups(examCatalog), [examCatalog]);
  const byId = useMemo(() => new Map(groups.flatMap(g => g.exams).map(e => [e.id, e])), [groups]);
  const results = useMemo(() => searchTargetExams(groups, query), [groups, query]);
  const suggested = useMemo(() => {
    if (!currentUser) return [];
    return suggestTargetExams(examCatalog, attemptedTests(currentUser.testSessions), []).map(id => byId.get(id)).filter(Boolean) as TargetExamOption[];
  }, [currentUser, examCatalog, byId]);
  const category = openCat ? groups.find(g => g.categoryId === openCat) || null : null;
  const searching = !!query.trim();

  // Fresh start each time it opens: the saved choice (exams no longer in the catalogue dropped)
  useEffect(() => {
    if (!open) return;
    setSelected((currentUser?.targetExams || []).filter(id => byId.has(id)));
    setQuery('');
    setOpenCat(null);
    setError('');
    setSaving(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new view starts at the top
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [openCat, searching]);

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

  // Escape steps back: search → category → close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (query) setQuery('');
      else if (openCat) setOpenCat(null);
      else dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !currentUser) return null;

  const toggle = (id: string) => {
    setError('');
    setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  };
  const examName = (e: TargetExamOption) => (hi && e.nameHi ? e.nameHi : e.name);
  const catName = (e: { categoryName: string; categoryNameHi: string }) => (hi && e.categoryNameHi ? e.categoryNameHi : e.categoryName);
  const chosenIn = (g: TargetExamGroup) => g.exams.filter(e => selected.includes(e.id)).length;
  const testsIn = (g: TargetExamGroup) => g.exams.reduce((a, e) => a + e.testCount, 0);
  const testsLabel = (n: number) => (hi ? `${n} टेस्ट` : `${n} ${n === 1 ? 'test' : 'tests'}`);
  const openCategory = (id: string) => {
    setQuery('');
    setOpenCat(id);
  };

  // One exam as a tickable row
  const examRow = (e: TargetExamOption, showCategory = false) => {
    const on = selected.includes(e.id);
    return (
      <button
        key={e.id}
        type="button"
        role="checkbox"
        aria-checked={on}
        onClick={() => toggle(e.id)}
        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
          on
            ? 'border-[#1e4e79] bg-[#1e4e79]/[0.06] ring-1 ring-[#1e4e79] dark:border-blue-500 dark:bg-blue-500/10 dark:ring-blue-500'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
        }`}
      >
        <Logo src={e.logoUrl} label={e.name} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{examName(e)}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {e.testCount > 0 ? (
              <span>{testsLabel(e.testCount)}</span>
            ) : (
              <span className="font-semibold text-amber-600 dark:text-amber-400">{hi ? 'टेस्ट जल्द आएंगे' : 'Tests coming soon'}</span>
            )}
            {showCategory ? <span className="truncate">· {catName(e)}</span> : null}
          </span>
        </span>
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
            on ? 'border-[#1e4e79] bg-[#1e4e79] text-white dark:border-blue-500 dark:bg-blue-600' : 'border-slate-300 dark:border-slate-600'
          }`}
        >
          {on ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
        </span>
      </button>
    );
  };

  const allOn = category ? category.exams.every(e => selected.includes(e.id)) : false;
  const toggleAll = (g: TargetExamGroup) => {
    setError('');
    const ids = g.exams.map(e => e.id);
    setSelected(s => (allOn ? s.filter(id => !ids.includes(id)) : [...s, ...ids.filter(id => !s.includes(id))]));
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 sm:p-4 animate-fade-in" onClick={dismiss}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="target-exam-title"
        onClick={e => e.stopPropagation()}
        className="flex h-[92dvh] sm:h-[min(720px,88vh)] w-full sm:max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="border-b border-slate-200 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 dark:border-slate-800">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 sm:hidden" />
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-orange-500">
              <Target className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="target-exam-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {hi ? 'आप किन परीक्षाओं की तैयारी कर रहे हैं?' : 'Which exams are you preparing for?'}
              </h2>
              <p className="mt-1 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400">
                {hi
                  ? 'पहले एक कैटेगरी चुनें, फिर उसकी परीक्षाएं। जितनी चाहें उतनी चुनें।'
                  : 'Choose a category, then tick your exams. Pick as many as you like.'}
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
              placeholder={hi ? 'सीधे खोजें, जैसे SSC CGL, NTPC, JEE' : 'Or search directly, e.g. SSC CGL, NTPC, JEE'}
              aria-label={hi ? 'परीक्षा खोजें' : 'Search exams'}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-800 outline-none focus:border-[#1e4e79] focus:bg-white focus:ring-2 focus:ring-[#1e4e79]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label={hi ? 'खोज साफ़ करें' : 'Clear search'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>

          {/* Chosen so far */}
          {selected.length ? (
            <div className="-mx-4 sm:-mx-6 mt-2.5 flex items-center gap-1.5 overflow-x-auto px-4 sm:px-6 pb-0.5 [scrollbar-width:thin]">
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {hi ? `चुनी गई (${selected.length})` : `Chosen (${selected.length})`}
              </span>
              {selected.map(id => {
                const e = byId.get(id);
                if (!e) return null;
                return (
                  <button key={id} type="button" onClick={() => toggle(id)} aria-label={hi ? `${examName(e)} हटाएं` : `Remove ${examName(e)}`}
                    className="inline-flex max-w-[220px] shrink-0 items-center gap-1 rounded-full bg-[#1e4e79]/10 px-2.5 py-1 text-xs font-semibold text-[#1e4e79] hover:bg-[#1e4e79]/20 dark:bg-blue-500/15 dark:text-blue-300">
                    <span className="truncate">{examName(e)}</span>
                    <X className="h-3 w-3 shrink-0" />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Body */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {searching ? (
            results.length ? (
              <div className="space-y-2">
                <p className="mb-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {hi ? `${results.length} परीक्षाएं मिलीं` : `${results.length} ${results.length === 1 ? 'exam' : 'exams'} found`}
                </p>
                {results.slice(0, 40).map(e => examRow(e, true))}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-slate-500">{hi ? 'कोई परीक्षा नहीं मिली। दूसरा नाम लिखकर देखें।' : 'No exam found. Try another name.'}</p>
            )
          ) : category ? (
            <div key={category.categoryId} className="animate-fade-in">
              <button
                type="button"
                onClick={() => setOpenCat(null)}
                className="mb-3 inline-flex items-center gap-1.5 rounded-lg py-1 pr-2 text-sm font-semibold text-[#1e4e79] hover:underline dark:text-blue-300"
              >
                <ArrowLeft className="h-4 w-4" />
                {hi ? 'सभी कैटेगरी' : 'All categories'}
              </button>
              <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <Logo src={category.logoUrl} label={category.categoryName} />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">{catName(category)}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {hi
                      ? `${category.exams.length} परीक्षाएं · ${chosenIn(category)} चुनी गई`
                      : `${category.exams.length} ${category.exams.length === 1 ? 'exam' : 'exams'} · ${chosenIn(category)} chosen`}
                  </p>
                </div>
                {category.exams.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => toggleAll(category)}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1e4e79] hover:text-[#1e4e79] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-400 dark:hover:text-blue-300"
                  >
                    {allOn ? (hi ? 'सब हटाएं' : 'Clear all') : (hi ? 'सब चुनें' : 'Select all')}
                  </button>
                ) : null}
              </div>
              <div className="space-y-2">{category.exams.map(e => examRow(e))}</div>
            </div>
          ) : (
            <div className="animate-fade-in space-y-5">
              {suggested.length ? (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    {hi ? 'आपके दिए टेस्ट के आधार पर' : 'Based on the tests you took'}
                  </h3>
                  <div className="space-y-2">{suggested.map(e => examRow(e, true))}</div>
                </section>
              ) : null}
              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {hi ? 'कैटेगरी चुनें' : 'Choose a category'}
                </h3>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {groups.map(g => {
                    const n = chosenIn(g);
                    const tests = testsIn(g);
                    return (
                      <button
                        key={g.categoryId}
                        type="button"
                        onClick={() => openCategory(g.categoryId)}
                        className={`group relative flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
                          n
                            ? 'border-[#1e4e79] bg-[#1e4e79]/[0.05] dark:border-blue-500 dark:bg-blue-500/10'
                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex w-full items-start justify-between gap-2">
                          <Logo src={g.logoUrl} label={g.categoryName} />
                          {n ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#1e4e79] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-blue-600">
                              <Check className="h-3 w-3" strokeWidth={3} />
                              {n}
                            </span>
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500 dark:text-slate-600" />
                          )}
                        </div>
                        <span className="line-clamp-2 text-[13px] sm:text-sm font-bold leading-snug text-slate-800 dark:text-slate-100">{catName(g)}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {hi ? `${g.exams.length} परीक्षाएं` : `${g.exams.length} ${g.exams.length === 1 ? 'exam' : 'exams'}`}
                          {tests ? ` · ${testsLabel(tests)}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 px-4 sm:px-6 py-3 dark:border-slate-800" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          {error ? <p className="mb-2 text-xs font-medium text-rose-600" role="alert">{error}</p> : null}
          <div className="flex items-center gap-3">
            {category && !searching ? (
              <button type="button" onClick={() => setOpenCat(null)} disabled={saving} className="inline-flex items-center gap-1 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800">
                <ArrowLeft className="h-4 w-4" />
                {hi ? 'वापस' : 'Back'}
              </button>
            ) : (
              <button type="button" onClick={dismiss} disabled={saving} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200">
                {mode === 'first' ? (hi ? 'अभी नहीं' : 'Skip for now') : (hi ? 'रद्द करें' : 'Cancel')}
              </button>
            )}
            <button
              type="button"
              onClick={() => save(selected)}
              disabled={saving || (mode === 'first' && selected.length === 0)}
              className="ml-auto inline-flex items-center gap-2 rounded-xl bg-[#1e4e79] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#173d60] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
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
