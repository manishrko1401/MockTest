'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Minus, Search, X } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { TargetExamGroup, TargetExamOption, searchTargetExams, targetExamGroups } from '../lib/targetExams';

// "Which exams are you preparing for?" Opens by itself once after the first login (mode "first",
// closing it counts as "skip"), and from the categories heading / profile to change the choice.
// One list: every exam category is a row. Its checkbox picks the whole category; opening the row
// shows its exams to pick one by one. Search narrows the list.

type State = 'all' | 'some' | 'none';

function Box({ state }: { state: State }) {
  const on = state !== 'none';
  return (
    <span
      aria-hidden
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
        on ? 'border-[#1e4e79] bg-[#1e4e79] text-white dark:border-blue-500 dark:bg-blue-600' : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
      }`}
    >
      {state === 'all' ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : state === 'some' ? <Minus className="h-3.5 w-3.5" strokeWidth={3} /> : null}
    </span>
  );
}

function Logo({ src, label }: { src: string; label: string }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
      {(label.trim()[0] || '?').toUpperCase()}
    </span>
  );
}

export default function TargetExamPicker({ open, mode, onClose }: { open: boolean; mode: 'first' | 'edit'; onClose: () => void }) {
  const { currentUser, examCatalog, language, saveTargetExams } = useAuth();
  const hi = language === 'hi';
  const [selected, setSelected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => targetExamGroups(examCatalog), [examCatalog]);
  const byId = useMemo(() => new Map(groups.flatMap(g => g.exams).map(e => [e.id, e])), [groups]);
  const searching = !!query.trim();
  // While searching: only the categories with a match, showing just the matching exams
  const shown = useMemo<TargetExamGroup[]>(() => {
    if (!searching) return groups;
    const hits = new Set(searchTargetExams(groups, query).map(e => e.id));
    return groups.map(g => ({ ...g, exams: g.exams.filter(e => hits.has(e.id)) })).filter(g => g.exams.length);
  }, [groups, query, searching]);

  // Fresh start each time it opens: the saved choice (exams no longer in the catalogue dropped)
  useEffect(() => {
    if (!open) return;
    setSelected((currentUser?.targetExams || []).filter(id => byId.has(id)));
    setExpanded([]);
    setQuery('');
    setError('');
    setSaving(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [searching]);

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

  // Escape clears the search first, then closes
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (query) setQuery('');
      else dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !currentUser) return null;

  const examName = (e: TargetExamOption) => (hi && e.nameHi ? e.nameHi : e.name);
  const catName = (g: TargetExamGroup) => (hi && g.categoryNameHi ? g.categoryNameHi : g.categoryName);
  const chosenIn = (g: TargetExamGroup) => g.exams.filter(e => selected.includes(e.id)).length;
  const stateOf = (g: TargetExamGroup): State => {
    const n = chosenIn(g);
    return n === 0 ? 'none' : n === g.exams.length ? 'all' : 'some';
  };
  const toggleExam = (id: string) => {
    setError('');
    setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  };
  // The whole category (or, while searching, the exams shown for it)
  const toggleGroup = (g: TargetExamGroup) => {
    setError('');
    const ids = g.exams.map(e => e.id);
    const all = ids.every(id => selected.includes(id));
    setSelected(s => (all ? s.filter(id => !ids.includes(id)) : [...s, ...ids.filter(id => !s.includes(id))]));
  };
  const toggleOpen = (id: string) => setExpanded(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id]));
  const testsText = (n: number) => (n ? (hi ? `${n} टेस्ट` : `${n} ${n === 1 ? 'test' : 'tests'}`) : (hi ? 'टेस्ट जल्द' : 'Tests coming soon'));
  const count = selected.length;

  return (
    <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-slate-950/80 sm:p-4 animate-fade-in" onClick={dismiss}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="target-exam-title"
        onClick={e => e.stopPropagation()}
        className="flex h-[90dvh] sm:h-[min(680px,86vh)] w-full sm:max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl dark:bg-slate-900 dark:ring-1 dark:ring-slate-800"
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="target-exam-title" className="text-lg font-bold leading-tight text-slate-900 dark:text-slate-100">
                {hi ? 'आप किन परीक्षाओं की तैयारी कर रहे हैं?' : 'Which exams are you preparing for?'}
              </h2>
              <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                {hi ? 'पूरी कैटेगरी चुनें या उसे खोलकर अलग-अलग परीक्षाएं।' : 'Select a whole category, or open it to pick single exams.'}
              </p>
            </div>
            <button type="button" onClick={dismiss} aria-label={hi ? 'बंद करें' : 'Close'} className="-mr-1.5 -mt-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
              <X className="h-5 w-5" />
            </button>
          </div>
          <label className="relative mt-4 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={hi ? 'परीक्षा खोजें' : 'Search exams'}
              aria-label={hi ? 'परीक्षा खोजें' : 'Search exams'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-9 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#1e4e79] focus:bg-white focus:ring-2 focus:ring-[#1e4e79]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label={hi ? 'खोज साफ़ करें' : 'Clear search'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>
        </div>

        {/* Categories, each opening to its exams */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto border-t border-slate-100 dark:border-slate-800">
          {shown.length ? (
            <ul>
              {shown.map(g => {
                const isOpen = searching || expanded.includes(g.categoryId);
                const state = stateOf(g);
                const n = chosenIn(g);
                const listId = `tep-${g.categoryId}`;
                return (
                  <li key={g.categoryId} className="border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1 pl-3 pr-2">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={state === 'all' ? true : state === 'some' ? 'mixed' : false}
                        aria-label={hi ? `पूरी ${catName(g)} चुनें` : `Select all of ${catName(g)}`}
                        onClick={() => toggleGroup(g)}
                        className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Box state={state} />
                      </button>
                      <button
                        type="button"
                        onClick={() => !searching && toggleOpen(g.categoryId)}
                        aria-expanded={isOpen}
                        aria-controls={listId}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-3 pl-1 pr-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <Logo src={g.logoUrl} label={g.categoryName} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{catName(g)}</span>
                          <span className={`block text-xs ${n ? 'font-medium text-[#1e4e79] dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`}>
                            {n
                              ? (hi ? `${g.exams.length} में से ${n} चुनी गई` : `${n} of ${g.exams.length} selected`)
                              : (hi ? `${g.exams.length} परीक्षाएं` : `${g.exams.length} ${g.exams.length === 1 ? 'exam' : 'exams'}`)}
                          </span>
                        </span>
                        {!searching ? <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} /> : null}
                      </button>
                    </div>
                    {isOpen ? (
                      <ul id={listId} className="pb-2">
                        {g.exams.map(e => {
                          const on = selected.includes(e.id);
                          return (
                            <li key={e.id}>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={on}
                                onClick={() => toggleExam(e.id)}
                                className="flex w-full items-center gap-3 py-2 pl-[3.75rem] pr-5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                              >
                                <Box state={on ? 'all' : 'none'} />
                                <span className="min-w-0 flex-1 truncate text-sm text-slate-800 dark:text-slate-200">{examName(e)}</span>
                                <span className={`shrink-0 text-xs ${e.testCount ? 'text-slate-400' : 'text-amber-600 dark:text-amber-400'}`}>{testsText(e.testCount)}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 py-12 text-center text-sm text-slate-500">{hi ? 'कोई परीक्षा नहीं मिली। दूसरा नाम लिखकर देखें।' : 'No exam found. Try another name.'}</p>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 px-5 py-3 dark:border-slate-800" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          {error ? <p className="mb-2 text-xs font-medium text-rose-600" role="alert">{error}</p> : null}
          <div className="flex items-center gap-3">
            <button type="button" onClick={dismiss} disabled={saving} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200">
              {mode === 'first' ? (hi ? 'अभी नहीं' : 'Skip for now') : (hi ? 'रद्द करें' : 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => save(selected)}
              disabled={saving || (mode === 'first' && count === 0)}
              className="ml-auto inline-flex items-center gap-2 rounded-xl bg-[#1e4e79] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#173d60] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {count
                ? (hi ? `सेव करें (${count})` : `Save (${count} ${count === 1 ? 'exam' : 'exams'})`)
                : mode === 'edit' ? (hi ? 'सब हटाकर सेव करें' : 'Save with none') : (hi ? 'परीक्षा चुनें' : 'Select an exam')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
