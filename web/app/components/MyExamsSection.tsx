'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ChevronRight, Clock, Pencil, PlayCircle, Plus, Sparkles, Target, X } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { buildTestSeriesPath } from '../lib/testSeriesUrl';
import {
  AttemptedTests, TargetExamTest, attemptedTests, canOpenTest, findTargetExam, suggestTargetExams, targetExamProgress,
} from '../lib/targetExams';

// "My exams" at the top of the home page (and the Mock Tests page): one card per chosen exam with
// progress through its tests and a one-tap Next test / Resume.

/** Every finished / in-progress test of the student (the account copy has only the last 30). */
export function useAttemptedTests(): AttemptedTests {
  const { currentUser } = useAuth();
  const [server, setServer] = useState<{ completed: string[]; ongoing: string[] } | null>(null);
  const userId = currentUser?.id;
  const sessionCount = currentUser?.testSessions?.length ?? 0;
  const wanted = !!currentUser && currentUser.targetExams !== undefined;
  useEffect(() => {
    if (!userId || !wanted) return;
    let alive = true;
    fetch('/api/db', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'get-attempted-tests', data: { userId } }) })
      .then(r => r.json())
      .then(j => { if (alive && j?.success) setServer({ completed: j.completed || [], ongoing: j.ongoing || [] }); })
      .catch(() => {});
    return () => { alive = false; };
  }, [userId, sessionCount, wanted]);
  return useMemo(() => attemptedTests(currentUser?.testSessions, server), [currentUser?.testSessions, server]);
}

const HIDE_PROMPT_KEY = 'mth_my_exams_prompt_hidden';

/** Cards in the grid before "Show all" (the phone row scrolls sideways instead) */
const GRID_PREVIEW = 6;

/** Exam logo, else the category logo, else the first letter (some catalogue logos are dead links). */
function ExamLogo({ urls, letter }: { urls: (string | undefined)[]; letter: string }) {
  const list = urls.filter(Boolean) as string[];
  const [i, setI] = useState(0);
  if (i >= list.length) {
    return <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#1e4e79]/10 text-sm font-bold text-[#1e4e79] dark:text-blue-300">{letter}</div>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img key={list[i]} src={list[i]} alt="" onError={() => setI(n => n + 1)} className="h-9 w-9 shrink-0 rounded-md border border-slate-100 bg-white object-contain p-0.5 dark:border-slate-800" loading="lazy" />;
}

export default function MyExamsSection({ onEdit, compact = false }: { onEdit: () => void; compact?: boolean }) {
  const { currentUser, examCatalog, language, saveTargetExams } = useAuth();
  const router = useRouter();
  const hi = language === 'hi';
  const attempted = useAttemptedTests();
  const [promptHidden, setPromptHidden] = useState(false);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    try { setPromptHidden(localStorage.getItem(HIDE_PROMPT_KEY) === '1'); } catch { /* storage blocked */ }
  }, []);

  const chosen = currentUser?.targetExams;
  const cards = useMemo(() => (chosen || [])
    .map(id => findTargetExam(examCatalog, id))
    .filter(Boolean)
    .map(found => {
      const { category, exam } = found!;
      return { category, exam, progress: targetExamProgress(exam as any, attempted) };
    }), [chosen, examCatalog, attempted]);

  const suggestions = useMemo(() => {
    if (!currentUser || !Array.isArray(chosen) || chosen.length) return [];
    return suggestTargetExams(examCatalog, attempted, [], 2).map(id => findTargetExam(examCatalog, id)).filter(Boolean) as { category: any; exam: any }[];
  }, [currentUser, chosen, examCatalog, attempted]);

  // Not logged in, or the account's choice isn't known yet (older server / still loading)
  if (!currentUser || !Array.isArray(chosen) || !examCatalog?.length) return null;

  const nm = (x: { name: string; nameHi?: string }) => (hi && x.nameHi ? x.nameHi : x.name);
  const testTitle = (t: TargetExamTest) => (hi && t.test.titleHi ? t.test.titleHi : t.test.title || '');
  const openTest = (catId: string, examId: string, t: TargetExamTest) => {
    // Locked tests go to their series, where the Pass Pro offer is
    if (canOpenTest(t.test, currentUser.subscriptionTier)) router.push(`/exam/${t.test.id}`);
    else router.push(buildTestSeriesPath(catId, examId, t.seriesId));
  };

  // Skipped the question: a slim invitation (with exams from their history), which can be hidden
  if (!cards.length) {
    if (promptHidden) return null;
    return (
      <div className="w-full rounded-lg border border-dashed border-orange-300 bg-orange-50/60 p-3 sm:p-3.5 dark:border-orange-500/30 dark:bg-orange-500/5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-orange-500/10 text-orange-500"><Target className="h-4.5 w-4.5" /></div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">{hi ? 'अपनी परीक्षाएं चुनें' : 'Pick the exams you are preparing for'}</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{hi ? 'वे यहां सबसे ऊपर दिखेंगी, आपके अगले टेस्ट के साथ।' : 'They will show up here, with your next test one tap away.'}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {suggestions.map(({ exam }) => (
                <button key={exam.id} type="button" onClick={() => saveTargetExams([exam.id])}
                  className="inline-flex items-center gap-1 rounded-full border border-[#1e4e79]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#1e4e79] hover:bg-[#1e4e79]/5 dark:border-blue-500/40 dark:bg-slate-900 dark:text-blue-300">
                  <Plus className="h-3 w-3" />{nm(exam)}
                </button>
              ))}
              <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded-md bg-[#1e4e79] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#173d60] dark:bg-blue-600">
                {hi ? 'परीक्षाएं चुनें' : 'Choose exams'}<ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          {(
            <button type="button" aria-label={hi ? 'छिपाएं' : 'Hide'} onClick={() => { setPromptHidden(true); try { localStorage.setItem(HIDE_PROMPT_KEY, '1'); } catch { /* storage blocked */ } }}
              className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"><X className="h-4 w-4" /></button>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="w-full" aria-labelledby="my-exams-title">
      <div className="mb-2 flex items-center gap-2">
        <Target className="h-4 w-4 text-orange-500" />
        <h2 id="my-exams-title" className="text-sm font-bold text-slate-900 dark:text-slate-100">{hi ? 'मेरी परीक्षाएं' : 'My exams'}</h2>
        <span className="text-[11px] font-medium text-slate-400">{cards.length}</span>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#1e4e79] hover:bg-[#1e4e79]/5 dark:text-blue-400 dark:hover:bg-blue-500/10">
            <Plus className="h-3.5 w-3.5" />{hi ? 'जोड़ें' : 'Add'}
          </button>
          <button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#1e4e79] hover:bg-[#1e4e79]/5 dark:text-blue-400 dark:hover:bg-blue-500/10">
            <Pencil className="h-3.5 w-3.5" />{hi ? 'बदलें' : 'Change'}
          </button>
        </div>
      </div>
      <div className={compact
        ? '-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 no-scrollbar'
        : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 lg:gap-3'}>
        {(compact || showAll ? cards : cards.slice(0, GRID_PREVIEW)).map(({ category, exam, progress }) => {
          const { total, done, resume, next } = progress;
          const pct = total ? Math.round((done / total) * 100) : 0;
          const seriesPath = buildTestSeriesPath(category.id, exam.id);
          const action = resume || next;
          return (
            <div key={exam.id} className={`${compact ? 'w-[268px] shrink-0 snap-start' : ''} flex flex-col rounded-lg border border-slate-200/90 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900`}>
              <Link href={seriesPath} className="group flex items-center gap-2.5">
                <ExamLogo urls={[exam.logoUrl, category.logoUrl]} letter={exam.name.slice(0, 1)} />
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-1 text-[13px] font-semibold text-slate-900 group-hover:text-[#1e4e79] dark:text-slate-100 dark:group-hover:text-blue-400">{nm(exam)}</h3>
                  <p className="line-clamp-1 text-[11px] text-slate-400">{nm(category)}</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-[#1e4e79]" />
              </Link>

              {total ? (
                <>
                  <div className="mt-2.5 flex items-baseline justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>{hi ? `${total} में से ${done} टेस्ट दिए` : `${done} of ${total} tests done`}</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{pct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.max(pct, done ? 3 : 0)}%` }} />
                  </div>
                  {action ? (
                    <button type="button" onClick={() => openTest(category.id, exam.id, action)}
                      className={`mt-2.5 flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left transition-colors ${resume ? 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/10 dark:hover:bg-amber-500/20' : 'bg-[#1e4e79]/5 hover:bg-[#1e4e79]/10 dark:bg-blue-500/10 dark:hover:bg-blue-500/20'}`}>
                      {resume ? <Clock className="h-4 w-4 shrink-0 text-amber-600" /> : <PlayCircle className="h-4 w-4 shrink-0 text-[#1e4e79] dark:text-blue-400" />}
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[11px] font-bold ${resume ? 'text-amber-700 dark:text-amber-400' : 'text-[#1e4e79] dark:text-blue-400'}`}>
                          {resume ? (hi ? 'टेस्ट जारी रखें' : 'Resume test') : done ? (hi ? 'अगला टेस्ट' : 'Next test') : (hi ? 'पहला टेस्ट शुरू करें' : 'Start your first test')}
                        </span>
                        <span className="block truncate text-xs text-slate-700 dark:text-slate-200">{testTitle(action)}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  ) : (
                    <Link href={seriesPath} className="mt-2.5 flex items-center gap-2 rounded-md bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />{hi ? 'सभी टेस्ट पूरे! दोबारा अभ्यास करें' : 'All tests done! Practise again'}
                    </Link>
                  )}
                </>
              ) : (
                <p className="mt-2.5 flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />{hi ? 'इस परीक्षा के टेस्ट जल्द आ रहे हैं' : 'Tests for this exam are coming soon'}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {!compact && cards.length > GRID_PREVIEW ? (
        <button type="button" onClick={() => setShowAll(v => !v)}
          className="mt-2.5 w-full rounded-md border border-slate-200 bg-white py-2 text-xs font-semibold text-[#1e4e79] hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800">
          {showAll ? (hi ? 'कम दिखाएं' : 'Show less') : (hi ? `सभी ${cards.length} परीक्षाएं देखें` : `Show all ${cards.length} exams`)}
        </button>
      ) : null}
    </section>
  );
}
