// AUTO-COPIED from the website by scripts/sync-shared.mjs. Edit the website file, then run npm run sync-shared.
// "My exams": the exams a student is preparing for (picked in a pop-up after the first login).
// Pure logic shared by the website and the Android app (copied by android-app/scripts/sync-shared.mjs):
// which exams can be picked, search, progress through an exam's tests and suggestions from history.
//
// Stored on the account as targetExams: null = never asked (the pop-up opens), [] = skipped,
// otherwise the chosen exam ids (catalogue subCategory ids), as many as the student likes.

/** No limit for students; only a guard against junk requests (the catalogue has far fewer exams). */
export const TARGET_EXAMS_SAFETY_CAP = 500;

/** Exam ids are catalogue ids: letters, digits, _ and - only. */
const ID_RE = /^[A-Za-z0-9_-]{1,120}$/;

export function cleanTargetExamIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const v of value) {
    const id = typeof v === 'string' ? v.trim() : '';
    if (ID_RE.test(id) && !out.includes(id)) out.push(id);
    if (out.length >= TARGET_EXAMS_SAFETY_CAP) break;
  }
  return out;
}

type AnyTest = { id: string; title?: string; titleHi?: string; isPremium?: boolean; requiredTier?: string };
type AnySeries = { id: string; name?: string; nameHi?: string; tests?: AnyTest[] };
type AnyExam = { id: string; name: string; nameHi?: string; logoUrl?: string; subSubCategories?: AnySeries[]; tests?: AnyTest[] };
type AnyCategory = { id: string; name: string; nameHi?: string; logoUrl?: string; isPopular?: boolean; isPracticeSeries?: boolean; subCategories?: AnyExam[] };
type AnySession = { testId?: string; status?: string; completedAt?: string | null; date?: string };

export type TargetExamTest = { test: AnyTest; seriesId: string | null; seriesName: string; seriesNameHi: string };

export type TargetExamOption = {
  id: string;
  name: string;
  nameHi: string;
  logoUrl: string;
  categoryId: string;
  categoryName: string;
  categoryNameHi: string;
  testCount: number;
};

export type TargetExamGroup = {
  categoryId: string;
  categoryName: string;
  categoryNameHi: string;
  logoUrl: string;
  popular: boolean;
  exams: TargetExamOption[];
};

/** Every test of an exam in catalogue order, with the series it belongs to. */
export function examTests(exam: AnyExam | null | undefined): TargetExamTest[] {
  if (!exam) return [];
  const out: TargetExamTest[] = [];
  const seen = new Set<string>();
  for (const ss of exam.subSubCategories || []) {
    for (const test of ss.tests || []) {
      if (!test?.id || seen.has(test.id)) continue;
      seen.add(test.id);
      out.push({ test, seriesId: ss.id, seriesName: ss.name || '', seriesNameHi: ss.nameHi || '' });
    }
  }
  // Older catalogue shape: tests straight under the exam
  for (const test of exam.tests || []) {
    if (!test?.id || seen.has(test.id)) continue;
    seen.add(test.id);
    out.push({ test, seriesId: null, seriesName: '', seriesNameHi: '' });
  }
  return out;
}

/**
 * The exams a student can pick, grouped by category. Practice series are left out (they are
 * drills, not exams). Exams with tests come first; exams without tests yet stay pickable
 * ("coming soon"), so the admin can see what students want next.
 */
export function targetExamGroups(catalog: AnyCategory[] | null | undefined): TargetExamGroup[] {
  const groups: TargetExamGroup[] = [];
  for (const c of catalog || []) {
    if (c.isPracticeSeries) continue;
    const exams: TargetExamOption[] = (c.subCategories || []).map(e => ({
      id: e.id,
      name: e.name,
      nameHi: e.nameHi || '',
      logoUrl: e.logoUrl || c.logoUrl || '',
      categoryId: c.id,
      categoryName: c.name,
      categoryNameHi: c.nameHi || '',
      testCount: examTests(e).length,
    }));
    if (!exams.length) continue;
    exams.sort((a, b) => Number(b.testCount > 0) - Number(a.testCount > 0)); // stable: keeps catalogue order
    groups.push({ categoryId: c.id, categoryName: c.name, categoryNameHi: c.nameHi || '', logoUrl: c.logoUrl || '', popular: !!c.isPopular, exams });
  }
  const total = (g: TargetExamGroup) => g.exams.reduce((a, e) => a + e.testCount, 0);
  // Categories with tests first, popular ones before the rest; otherwise catalogue order
  return groups
    .map((g, i) => ({ g, i }))
    .sort((a, b) => Number(total(b.g) > 0) - Number(total(a.g) > 0) || Number(b.g.popular) - Number(a.g.popular) || a.i - b.i)
    .map(x => x.g);
}

/**
 * The catalogue with the student's chosen exams first: categories holding a chosen exam lead
 * (in the order the exams were chosen) and, inside each, the chosen exams lead. Nothing is
 * removed and everything else keeps its order. No choice = the list unchanged.
 */
export function targetsFirst<C extends { id: string; subCategories?: { id: string }[] }>(cats: C[], targetIds: string[] | null | undefined): C[] {
  if (!targetIds?.length || !cats?.length) return cats;
  const rank = new Map(targetIds.map((id, i) => [id, i]));
  const r = (id: string) => rank.get(id) ?? Infinity;
  return cats
    .map((cat, i) => {
      const subs = cat.subCategories || [];
      const best = subs.reduce((m, s) => Math.min(m, r(s.id)), Infinity);
      if (best === Infinity) return { cat, i, best };
      const sorted = subs.map((s, j) => ({ s, j })).sort((a, b) => Math.min(r(a.s.id), 1e9) - Math.min(r(b.s.id), 1e9) || a.j - b.j).map(x => x.s);
      return { cat: { ...cat, subCategories: sorted }, i, best };
    })
    .sort((a, b) => Math.min(a.best, 1e9) - Math.min(b.best, 1e9) || a.i - b.i)
    .map(x => x.cat);
}

/** Ids of the categories that hold at least one chosen exam. */
export function targetCategoryIds(cats: { id: string; subCategories?: { id: string }[] }[] | null | undefined, targetIds: string[] | null | undefined): Set<string> {
  const want = new Set(targetIds || []);
  return new Set((cats || []).filter(c => (c.subCategories || []).some(s => want.has(s.id))).map(c => c.id));
}

/** Finds an exam (and its category) by id. */
export function findTargetExam(catalog: AnyCategory[] | null | undefined, examId: string): { category: AnyCategory; exam: AnyExam } | null {
  for (const c of catalog || []) {
    const exam = (c.subCategories || []).find(e => e.id === examId);
    if (exam) return { category: c, exam };
  }
  return null;
}

// Punctuation becomes a space; Hindi letters and their vowel signs are kept as they are
const norm = (s: string) => String(s || '').toLowerCase().replace(/[\s.,:;!?()[\]{}<>\/\\|&+*'"`~@#$%^=_–—-]+/g, ' ').trim();

/** Search by exam or category name, in English or Hindi ("cgl", "ssc tier 2", "रेलवे"). */
export function searchTargetExams(groups: TargetExamGroup[], query: string): TargetExamOption[] {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const hits: { e: TargetExamOption; score: number }[] = [];
  for (const g of groups) {
    for (const e of g.exams) {
      const own = norm(`${e.name} ${e.nameHi}`);
      const hay = `${own} ${norm(`${e.categoryName} ${e.categoryNameHi}`)}`;
      if (!words.every(w => hay.includes(w))) continue;
      // exam-name matches and exams with tests rank first
      const score = words.filter(w => own.includes(w)).length * 2 + (own.startsWith(words[0]) ? 1 : 0) + (e.testCount > 0 ? 1 : 0);
      hits.push({ e, score });
    }
  }
  return hits.sort((a, b) => b.score - a.score).map(h => h.e);
}

export type AttemptedTests = { completed: Set<string>; ongoing: Set<string> };

const FINISHED = new Set(['COMPLETED', 'AUTO_SUBMITTED']);

/** Finished / in-progress test ids from the account's sessions, merged with the server's full list when known. */
export function attemptedTests(sessions: AnySession[] | null | undefined, server?: { completed?: string[]; ongoing?: string[] } | null): AttemptedTests {
  const completed = new Set<string>(server?.completed || []);
  const ongoing = new Set<string>(server?.ongoing || []);
  for (const s of sessions || []) {
    if (!s.testId) continue;
    if (FINISHED.has(String(s.status))) completed.add(s.testId);
    else if (s.status === 'ONGOING') ongoing.add(s.testId);
  }
  for (const id of completed) ongoing.delete(id);
  return { completed, ongoing };
}

export type TargetExamProgress = {
  total: number;
  done: number;
  /** A test of this exam left half-way: offered as "Resume" */
  resume: TargetExamTest | null;
  /** The first test not taken yet, in catalogue order */
  next: TargetExamTest | null;
};

export function targetExamProgress(exam: AnyExam | null | undefined, attempted: AttemptedTests): TargetExamProgress {
  const tests = examTests(exam);
  let done = 0;
  let resume: TargetExamTest | null = null;
  let next: TargetExamTest | null = null;
  for (const t of tests) {
    if (attempted.completed.has(t.test.id)) { done++; continue; }
    if (!resume && attempted.ongoing.has(t.test.id)) { resume = t; continue; }
    if (!next) next = t;
  }
  return { total: tests.length, done, resume, next };
}

/** Exams the student already practises (most finished tests first), for "add to your exams?". */
export function suggestTargetExams(catalog: AnyCategory[] | null | undefined, attempted: AttemptedTests, exclude: string[] = [], limit = 3): string[] {
  const counts: { id: string; n: number }[] = [];
  for (const c of catalog || []) {
    if (c.isPracticeSeries) continue;
    for (const e of c.subCategories || []) {
      if (exclude.includes(e.id)) continue;
      const n = examTests(e).filter(t => attempted.completed.has(t.test.id) || attempted.ongoing.has(t.test.id)).length;
      if (n > 0) counts.push({ id: e.id, n });
    }
  }
  return counts.sort((a, b) => b.n - a.n).slice(0, limit).map(x => x.id);
}

/** Whether a subscription tier opens a test (same rule as the Mock Tests page). */
export function canOpenTest(test: AnyTest, tier: string | null | undefined): boolean {
  if (!test.isPremium) return true;
  if (test.requiredTier === 'Testbook Pass') return tier === 'Testbook Pass' || tier === 'Testbook Pass Pro';
  if (test.requiredTier === 'Testbook Pass Pro') return tier === 'Testbook Pass Pro';
  return true;
}
