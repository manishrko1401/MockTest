import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Check, CheckCircle2, ChevronRight, Clock, Pencil, PlayCircle, Plus, Search, Sparkles, Target, X } from 'lucide-react-native';
import { request } from './api';
import { useData } from './data';
import { useI18n } from './i18n';
import { useNav } from './nav';
import { useSession } from './session';
import { useTheme } from './theme';
import { Button, Card, LinkText, ProgressBar, SectionTitle } from './ui';
import {
  AttemptedTests, TargetExamGroup, TargetExamOption, TargetExamTest, attemptedTests, cleanTargetExamIds, findTargetExam,
  searchTargetExams, suggestTargetExams, targetExamGroups, targetExamProgress,
} from './shared/targetExams';

// -----------------------------------------------------------------------------
// "My exams": the exams a student prepares for. Asked once after the first login (after the
// welcome slides), shown at the top of Home and Tests with progress and a one-tap next test.
// Saved on the account, so the website shows the same choice.
// -----------------------------------------------------------------------------

/** Saves the choice ([] = skipped). The screen changes at once; the server copy follows. */
export function useSaveTargetExams() {
  const { user, patchUser } = useSession();
  return useCallback(async (ids: string[]) => {
    if (!user) return false;
    const exams = cleanTargetExamIds(ids);
    const previous = user.targetExams;
    patchUser({ targetExams: exams });
    try {
      await request('set-target-exams', { userId: user.id, exams });
      return true;
    } catch {
      if (exams.length) patchUser({ targetExams: previous }); // a skip stays skipped on this phone
      return false;
    }
  }, [user, patchUser]);
}

/** Every finished / in-progress test (the account copy holds only the latest 30). */
export function useAttemptedTests(): AttemptedTests {
  const { user } = useSession();
  const [server, setServer] = useState<{ completed: string[]; ongoing: string[] } | null>(null);
  const count = user?.testSessions?.length ?? 0;
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    request<{ completed: string[]; ongoing: string[] }>('get-attempted-tests', { userId })
      .then(r => { if (alive) setServer({ completed: r.completed || [], ongoing: r.ongoing || [] }); }, () => {});
    return () => { alive = false; };
  }, [userId, count]);
  return useMemo(() => attemptedTests(user?.testSessions, server), [user?.testSessions, server]);
}

// ---- The picker --------------------------------------------------------------------------------

export function TargetExamPicker({ mode, onClose }: { mode: 'first' | 'edit'; onClose: () => void }) {
  const t = useTheme();
  const { hi } = useI18n();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const { catalog } = useData();
  const save = useSaveTargetExams();
  const groups = useMemo(() => targetExamGroups(catalog as any), [catalog]);
  const byId = useMemo(() => new Map(groups.flatMap(g => g.exams).map(e => [e.id, e])), [groups]);
  const [selected, setSelected] = useState<string[]>(() => (user?.targetExams || []).filter(id => byId.has(id)));
  const [query, setQuery] = useState('');
  const [openCat, setOpenCat] = useState<string | null>(null); // two steps: categories, then that category's exams
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<ScrollView>(null);
  const results = useMemo(() => searchTargetExams(groups, query), [groups, query]);
  const category = openCat ? groups.find(g => g.categoryId === openCat) || null : null;
  const searching = !!query.trim();
  useEffect(() => { scrollRef.current?.scrollTo({ y: 0, animated: false }); }, [openCat, searching]);
  const attempted = useMemo(() => attemptedTests(user?.testSessions), [user?.testSessions]);
  const suggested = useMemo(() => suggestTargetExams(catalog as any, attempted).map(id => byId.get(id)).filter(Boolean) as TargetExamOption[], [catalog, attempted, byId]);

  const finish = async (ids: string[]) => {
    setSaving(true);
    setError('');
    const ok = await save(ids);
    setSaving(false);
    if (ok || (mode === 'first' && !ids.length)) onClose();
    else setError(hi ? 'सेव नहीं हो सका। इंटरनेट देखकर फिर कोशिश करें।' : 'Could not save. Check your internet and try again.');
  };
  const dismiss = () => { if (!saving) (mode === 'first' ? finish([]) : onClose()); };
  const toggle = (id: string) => {
    setError('');
    setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  };
  const name = (e: { name: string; nameHi?: string }) => (hi && e.nameHi ? e.nameHi : e.name);
  const catName = (e: { categoryName: string; categoryNameHi: string }) => (hi && e.categoryNameHi ? e.categoryNameHi : e.categoryName);

  const chosenIn = (g: TargetExamGroup) => g.exams.filter(e => selected.includes(e.id)).length;
  const testsIn = (g: TargetExamGroup) => g.exams.reduce((a, e) => a + e.testCount, 0);
  const testsLabel = (n: number) => (hi ? `${n} टेस्ट` : `${n} ${n === 1 ? 'test' : 'tests'}`);
  const examsLabel = (n: number) => (hi ? `${n} परीक्षाएं` : `${n} ${n === 1 ? 'exam' : 'exams'}`);
  // Hardware back steps back: search → category → close
  const back = () => {
    if (query) setQuery('');
    else if (openCat) setOpenCat(null);
    else dismiss();
  };
  const allOn = category ? category.exams.every(e => selected.includes(e.id)) : false;
  const toggleAll = (g: TargetExamGroup) => {
    setError('');
    const ids = g.exams.map(e => e.id);
    setSelected(s => (allOn ? s.filter(id => !ids.includes(id)) : [...s, ...ids.filter(id => !s.includes(id))]));
  };

  // One exam as a tickable row
  const examRow = (e: TargetExamOption, showCategory = false) => {
    const on = selected.includes(e.id);
    return (
      <Pressable key={e.id} onPress={() => toggle(e.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
        style={({ pressed }) => ({
          flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 14,
          backgroundColor: on ? t.primarySoft : t.card, borderWidth: on ? 1.5 : 1, borderColor: on ? t.primary : t.border, opacity: pressed ? 0.85 : 1,
        })}>
        <ExamLogo key={e.logoUrl} urls={[e.logoUrl]} letter={(e.name.trim()[0] || '?').toUpperCase()} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={2} style={{ color: t.text, fontWeight: '800', fontSize: 14.5 }}>{name(e)}</Text>
          <Text numberOfLines={1} style={{ marginTop: 2, fontSize: 12, color: t.textSoft }}>
            {e.testCount > 0
              ? testsLabel(e.testCount)
              : <Text style={{ color: t.accent, fontWeight: '800' }}>{hi ? 'टेस्ट जल्द आएंगे' : 'Tests coming soon'}</Text>}
            {showCategory ? `  ·  ${catName(e)}` : ''}
          </Text>
        </View>
        <View style={{
          width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
          borderWidth: 2, borderColor: on ? t.primary : t.border, backgroundColor: on ? t.primary : 'transparent',
        }}>
          {on ? <Check size={15} color={t.primaryText} strokeWidth={3} /> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <Modal visible animationType="slide" onRequestClose={back} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, backgroundColor: t.card, borderBottomWidth: 1, borderBottomColor: t.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Target size={22} color={t.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 19, fontWeight: '900', letterSpacing: -0.2 }}>{hi ? 'आप किन परीक्षाओं की तैयारी कर रहे हैं?' : 'Which exams are you preparing for?'}</Text>
              <Text style={{ color: t.textSoft, fontSize: 13, marginTop: 4, lineHeight: 18 }}>
                {hi ? 'पहले एक कैटेगरी चुनें, फिर उसकी परीक्षाएं। जितनी चाहें उतनी चुनें।' : 'Choose a category, then tick your exams. Pick as many as you like.'}
              </Text>
            </View>
            <Pressable onPress={dismiss} hitSlop={10} accessibilityLabel={hi ? 'बंद करें' : 'Close'} style={{ padding: 4 }}><X size={22} color={t.textMuted} /></Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: t.cardAlt, borderRadius: 12, paddingHorizontal: 12, height: 46 }}>
            <Search size={18} color={t.textMuted} />
            <TextInput value={query} onChangeText={setQuery} placeholder={hi ? 'सीधे खोजें, जैसे SSC CGL, NTPC, JEE' : 'Or search, e.g. SSC CGL, NTPC, JEE'} placeholderTextColor={t.textMuted}
              returnKeyType="search" style={{ flex: 1, color: t.text, fontSize: 15, height: 46 }} />
            {query ? <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel={hi ? 'खोज साफ़ करें' : 'Clear search'}><X size={18} color={t.textMuted} /></Pressable> : null}
          </View>
          {selected.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }} contentContainerStyle={{ gap: 6, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
            <Text style={{ color: t.textMuted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.4 }}>
              {hi ? `चुनी गई (${selected.length})` : `CHOSEN (${selected.length})`}
            </Text>
            {selected.map(id => {
              const e = byId.get(id);
              return e ? (
                <Pressable key={id} onPress={() => toggle(id)} accessibilityLabel={hi ? `${name(e)} हटाएं` : `Remove ${name(e)}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.primarySoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                  <Text numberOfLines={1} style={{ color: t.primary, fontWeight: '800', fontSize: 12.5, maxWidth: 180 }}>{name(e)}</Text>
                  <X size={13} color={t.primary} />
                </Pressable>
              ) : null;
            })}
          </ScrollView> : null}
        </View>

        {/* Body: search results, one category's exams, or the category grid */}
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {searching ? (
            results.length ? (
              <View style={{ gap: 8 }}>
                <Text style={{ color: t.textSoft, fontWeight: '700', fontSize: 12.5 }}>
                  {hi ? `${results.length} परीक्षाएं मिलीं` : `${results.length} ${results.length === 1 ? 'exam' : 'exams'} found`}
                </Text>
                {results.slice(0, 40).map(e => examRow(e, true))}
              </View>
            ) : <Text style={{ color: t.textSoft, textAlign: 'center', paddingVertical: 30 }}>{hi ? 'कोई परीक्षा नहीं मिली। दूसरा नाम लिखकर देखें।' : 'No exam found. Try another name.'}</Text>
          ) : category ? (
            <View style={{ gap: 8 }}>
              <Pressable onPress={() => setOpenCat(null)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 4 }}>
                <ArrowLeft size={18} color={t.primary} />
                <Text style={{ color: t.primary, fontWeight: '800', fontSize: 14 }}>{hi ? 'सभी कैटेगरी' : 'All categories'}</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: t.cardAlt, marginBottom: 4 }}>
                <ExamLogo key={category.logoUrl} urls={[category.logoUrl]} letter={(category.categoryName.trim()[0] || '?').toUpperCase()} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text numberOfLines={2} style={{ color: t.text, fontWeight: '900', fontSize: 16 }}>{catName(category)}</Text>
                  <Text style={{ color: t.textSoft, fontSize: 12.5, marginTop: 2 }}>
                    {`${examsLabel(category.exams.length)} · ${chosenIn(category)} ${hi ? 'चुनी गई' : 'chosen'}`}
                  </Text>
                </View>
                {category.exams.length > 1 ? (
                  <Pressable onPress={() => toggleAll(category)} hitSlop={6}
                    style={({ pressed }) => ({ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, opacity: pressed ? 0.8 : 1 })}>
                    <Text style={{ color: t.text, fontWeight: '800', fontSize: 12.5 }}>{allOn ? (hi ? 'सब हटाएं' : 'Clear all') : (hi ? 'सब चुनें' : 'Select all')}</Text>
                  </Pressable>
                ) : null}
              </View>
              {category.exams.map(e => examRow(e))}
            </View>
          ) : (
            <View style={{ gap: 20 }}>
              {suggested.length ? (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={15} color={t.accent} />
                    <Text style={{ color: t.text, fontWeight: '800', fontSize: 13.5 }}>{hi ? 'आपके दिए टेस्ट के आधार पर' : 'Based on the tests you took'}</Text>
                  </View>
                  {suggested.map(e => examRow(e, true))}
                </View>
              ) : null}
              <View>
                <Text style={{ color: t.textMuted, fontWeight: '800', fontSize: 12, letterSpacing: 0.5, marginBottom: 10 }}>{hi ? 'कैटेगरी चुनें' : 'CHOOSE A CATEGORY'}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
                  {groups.map(g => {
                    const n = chosenIn(g);
                    const tests = testsIn(g);
                    return (
                      <Pressable key={g.categoryId} onPress={() => { setQuery(''); setOpenCat(g.categoryId); }} accessibilityRole="button"
                        style={({ pressed }) => ({
                          width: '48.5%', minHeight: 128, padding: 12, borderRadius: 14, gap: 8,
                          backgroundColor: n ? t.primarySoft : t.card, borderWidth: n ? 1.5 : 1, borderColor: n ? t.primary : t.border, opacity: pressed ? 0.85 : 1,
                        })}>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                          <ExamLogo key={g.logoUrl} urls={[g.logoUrl]} letter={(g.categoryName.trim()[0] || '?').toUpperCase()} />
                          {n ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: t.primary, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
                              <Check size={12} color={t.primaryText} strokeWidth={3} />
                              <Text style={{ color: t.primaryText, fontWeight: '900', fontSize: 11.5 }}>{n}</Text>
                            </View>
                          ) : <ChevronRight size={18} color={t.textMuted} />}
                        </View>
                        <Text numberOfLines={2} style={{ color: t.text, fontWeight: '800', fontSize: 14, lineHeight: 18 }}>{catName(g)}</Text>
                        <Text numberOfLines={1} style={{ color: t.textSoft, fontSize: 11.5, marginTop: 'auto' }}>
                          {examsLabel(g.exams.length)}{tests ? ` · ${testsLabel(tests)}` : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Footer */}
        <View style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12 + insets.bottom, backgroundColor: t.card, borderTopWidth: 1, borderTopColor: t.border }}>
          {error ? <Text style={{ color: t.danger, fontWeight: '600', fontSize: 13, marginBottom: 8 }}>{error}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {category && !searching ? (
              <Pressable onPress={() => setOpenCat(null)} disabled={saving} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 50 }}>
                <ArrowLeft size={18} color={t.textSoft} />
                <Text style={{ color: t.textSoft, fontWeight: '800', fontSize: 15 }}>{hi ? 'वापस' : 'Back'}</Text>
              </Pressable>
            ) : (
              <Pressable onPress={dismiss} disabled={saving} style={{ paddingHorizontal: 12, height: 50, justifyContent: 'center' }}>
                <Text style={{ color: t.textSoft, fontWeight: '800', fontSize: 15 }}>{mode === 'first' ? (hi ? 'अभी नहीं' : 'Skip for now') : (hi ? 'रद्द करें' : 'Cancel')}</Text>
              </Pressable>
            )}
            <Button
              style={{ flex: 1 }}
              loading={saving}
              disabled={mode === 'first' && !selected.length}
              icon={<Check size={18} color={t.primaryText} />}
              title={selected.length ? (hi ? `सेव करें (${selected.length})` : `Save my exams (${selected.length})`) : mode === 'edit' ? (hi ? 'सब हटाकर सेव करें' : 'Save with none') : (hi ? 'परीक्षा चुनें' : 'Pick an exam')}
              onPress={() => finish(selected)}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---- Home / Tests section ---------------------------------------------------------------------

/** Exam logo, else the category logo, else the first letter (some catalogue logos are dead links). */
function ExamLogo({ urls, letter }: { urls: (string | undefined)[]; letter: string }) {
  const t = useTheme();
  const list = urls.filter(Boolean) as string[];
  const [i, setI] = useState(0);
  if (i >= list.length) {
    return <View style={{ width: 38, height: 38, borderRadius: 9, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.primary, fontWeight: '900' }}>{letter}</Text></View>;
  }
  return <Image key={list[i]} source={{ uri: list[i] }} onError={() => setI(n => n + 1)} style={{ width: 38, height: 38, borderRadius: 9, backgroundColor: '#fff' }} resizeMode="contain" />;
}

export function MyExamsSection({ style }: { style?: any }) {
  const t = useTheme();
  const { hi } = useI18n();
  const nav = useNav();
  const { user } = useSession();
  const { catalog } = useData();
  const save = useSaveTargetExams();
  const attempted = useAttemptedTests();
  const [editing, setEditing] = useState(false);
  const chosen = user?.targetExams;

  const cards = useMemo(() => (chosen || [])
    .map(id => findTargetExam(catalog as any, id))
    .filter(Boolean)
    .map(f => ({ category: f!.category, exam: f!.exam, progress: targetExamProgress(f!.exam as any, attempted) })), [chosen, catalog, attempted]);
  const suggestions = useMemo(() => (Array.isArray(chosen) && !chosen.length
    ? suggestTargetExams(catalog as any, attempted, [], 2).map(id => findTargetExam(catalog as any, id)).filter(Boolean) as { category: any; exam: any }[]
    : []), [chosen, catalog, attempted]);

  if (!user || !Array.isArray(chosen) || !catalog.length) return null;
  const nm = (x: { name: string; nameHi?: string }) => (hi && x.nameHi ? x.nameHi : x.name);
  const title = (x: TargetExamTest) => (hi && x.test.titleHi ? x.test.titleHi : x.test.title || '');
  const picker = editing ? <TargetExamPicker mode="edit" onClose={() => setEditing(false)} /> : null;

  if (!cards.length) {
    return (
      <>
        <Card style={[{ marginTop: 12, borderStyle: 'dashed', borderColor: t.accent, backgroundColor: t.accentSoft }, style]} flat>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Target size={24} color={t.accent} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{hi ? 'अपनी परीक्षाएं चुनें' : 'Pick the exams you are preparing for'}</Text>
              <Text style={{ color: t.textSoft, fontSize: 12.5, marginTop: 2 }}>{hi ? 'वे यहां दिखेंगी, अगले टेस्ट के साथ।' : 'They will show up here with your next test.'}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {suggestions.map(({ exam }) => (
                  <Pressable key={exam.id} onPress={() => save([exam.id])} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: t.card, borderWidth: 1, borderColor: t.border }}>
                    <Plus size={14} color={t.primary} />
                    <Text numberOfLines={1} style={{ color: t.primary, fontWeight: '800', fontSize: 12.5, maxWidth: 170 }}>{nm(exam)}</Text>
                  </Pressable>
                ))}
                <Button small title={hi ? 'परीक्षाएं चुनें' : 'Choose exams'} onPress={() => setEditing(true)} />
              </View>
            </View>
          </View>
        </Card>
        {picker}
      </>
    );
  }

  return (
    <View style={style}>
      <SectionTitle right={<LinkText onPress={() => setEditing(true)}>{hi ? 'बदलें' : 'Change'}</LinkText>}>{hi ? 'मेरी परीक्षाएं' : 'My exams'}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        {cards.map(({ category, exam, progress }) => {
          const { total, done, resume, next } = progress;
          const action = resume || next;
          return (
            <Card key={exam.id} style={{ width: 262, padding: 14 }}>
              <Pressable onPress={() => nav.push({ name: 'exam', categoryId: category.id, examId: exam.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <ExamLogo urls={[exam.logoUrl, category.logoUrl]} letter={exam.name.slice(0, 1)} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: t.text, fontWeight: '800', fontSize: 14.5 }}>{nm(exam)}</Text>
                  <Text numberOfLines={1} style={{ color: t.textMuted, fontSize: 12 }}>{nm(category)}</Text>
                </View>
                <ChevronRight size={18} color={t.textMuted} />
              </Pressable>
              {total ? (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, marginBottom: 5 }}>
                    <Text style={{ color: t.textSoft, fontSize: 12 }}>{hi ? `${total} में से ${done} टेस्ट दिए` : `${done} of ${total} tests done`}</Text>
                    <Text style={{ color: t.text, fontSize: 12, fontWeight: '800' }}>{Math.round((done / total) * 100)}%</Text>
                  </View>
                  <ProgressBar value={done / total} height={6} color={t.success} />
                  {action ? (
                    <Pressable onPress={() => nav.push({ name: 'testInfo', testId: action.test.id })}
                      style={({ pressed }) => ({ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 12, padding: 10, backgroundColor: resume ? t.warningSoft : t.primarySoft, opacity: pressed ? 0.8 : 1 })}>
                      {resume ? <Clock size={20} color={t.warning} /> : <PlayCircle size={20} color={t.primary} />}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: resume ? t.warning : t.primary, fontWeight: '800', fontSize: 12 }}>
                          {resume ? (hi ? 'टेस्ट जारी रखें' : 'Resume test') : done ? (hi ? 'अगला टेस्ट' : 'Next test') : (hi ? 'पहला टेस्ट शुरू करें' : 'Start your first test')}
                        </Text>
                        <Text numberOfLines={1} style={{ color: t.text, fontSize: 13, fontWeight: '600' }}>{title(action)}</Text>
                      </View>
                      <ChevronRight size={18} color={t.textMuted} />
                    </Pressable>
                  ) : (
                    <Pressable onPress={() => nav.push({ name: 'exam', categoryId: category.id, examId: exam.id })}
                      style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 10, backgroundColor: t.successSoft }}>
                      <CheckCircle2 size={18} color={t.success} />
                      <Text style={{ color: t.success, fontWeight: '800', fontSize: 12.5, flex: 1 }}>{hi ? 'सभी टेस्ट पूरे! दोबारा अभ्यास करें' : 'All tests done! Practise again'}</Text>
                    </Pressable>
                  )}
                </>
              ) : (
                <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 10, backgroundColor: t.cardAlt }}>
                  <Sparkles size={16} color={t.accent} />
                  <Text style={{ color: t.textSoft, fontSize: 12.5, flex: 1 }}>{hi ? 'इस परीक्षा के टेस्ट जल्द आ रहे हैं' : 'Tests for this exam are coming soon'}</Text>
                </View>
              )}
            </Card>
          );
        })}
        {cards.length ? (
          <Pressable onPress={() => setEditing(true)} accessibilityLabel={hi ? 'परीक्षा जोड़ें' : 'Add an exam'}
            style={({ pressed }) => ({ width: 120, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: t.border, alignItems: 'center', justifyContent: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
            <Plus size={22} color={t.textMuted} />
            <Text style={{ color: t.textSoft, fontWeight: '700', fontSize: 12.5 }}>{hi ? 'परीक्षा जोड़ें' : 'Add an exam'}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      {picker}
    </View>
  );
}

/** One line for Me: the chosen exams and a Change button. */
export function MyExamsRow() {
  const t = useTheme();
  const { hi } = useI18n();
  const { user } = useSession();
  const { catalog } = useData();
  const [editing, setEditing] = useState(false);
  if (!user || user.targetExams === undefined) return null;
  const names = (user.targetExams || []).map(id => findTargetExam(catalog as any, id)?.exam).filter(Boolean).map((e: any) => (hi && e.nameHi ? e.nameHi : e.name));
  return (
    <>
      <Pressable onPress={() => setEditing(true)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: pressed ? t.cardAlt : t.card, borderWidth: 1, borderColor: t.border })}>
        <Target size={22} color={t.accent} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{hi ? 'मेरी परीक्षाएं' : 'My exams'}</Text>
          <Text numberOfLines={2} style={{ color: t.textSoft, fontSize: 12.5, marginTop: 2 }}>{names.length ? names.join(', ') : (hi ? 'अभी कोई नहीं चुनी' : 'None chosen yet')}</Text>
        </View>
        <Pencil size={17} color={t.textMuted} />
      </Pressable>
      {editing ? <TargetExamPicker mode="edit" onClose={() => setEditing(false)} /> : null}
    </>
  );
}

/** Opens the picker by itself once (targetExams null = never asked); the tour waits for it. */
export function useTargetExamPickerDue(): boolean {
  const { user } = useSession();
  const { catalog } = useData();
  return !!user && user.targetExams === null && catalog.length > 0;
}
