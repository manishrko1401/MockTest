import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, Minus, Pencil, Search, Target, X } from 'lucide-react-native';
import { request } from './api';
import { useData } from './data';
import { useI18n } from './i18n';
import { useSession } from './session';
import { useTheme } from './theme';
import { Button } from './ui';
import {
  AttemptedTests, TargetExamGroup, TargetExamOption, attemptedTests, cleanTargetExamIds, findTargetExam,
  searchTargetExams, targetExamGroups,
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
// One list: every exam category is a row. Its checkbox picks the whole category; opening the row
// shows its exams to pick one by one. Search narrows the list.

type BoxState = 'all' | 'some' | 'none';

function CheckBox({ state }: { state: BoxState }) {
  const t = useTheme();
  const on = state !== 'none';
  return (
    <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: on ? t.primary : t.border, backgroundColor: on ? t.primary : 'transparent' }}>
      {state === 'all' ? <Check size={14} color={t.primaryText} strokeWidth={3} /> : state === 'some' ? <Minus size={14} color={t.primaryText} strokeWidth={3} /> : null}
    </View>
  );
}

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
  const [expanded, setExpanded] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<ScrollView>(null);
  const searching = !!query.trim();
  // While searching: only the categories with a match, showing just the matching exams
  const shown = useMemo<TargetExamGroup[]>(() => {
    if (!searching) return groups;
    const hits = new Set(searchTargetExams(groups, query).map(e => e.id));
    return groups.map(g => ({ ...g, exams: g.exams.filter(e => hits.has(e.id)) })).filter(g => g.exams.length);
  }, [groups, query, searching]);
  useEffect(() => { scrollRef.current?.scrollTo({ y: 0, animated: false }); }, [searching]);

  const finish = async (ids: string[]) => {
    setSaving(true);
    setError('');
    const ok = await save(ids);
    setSaving(false);
    if (ok || (mode === 'first' && !ids.length)) onClose();
    else setError(hi ? 'सेव नहीं हो सका। इंटरनेट देखकर फिर कोशिश करें।' : 'Could not save. Check your internet and try again.');
  };
  const dismiss = () => { if (!saving) (mode === 'first' ? finish([]) : onClose()); };
  // Hardware back clears the search first, then closes
  const back = () => { if (query) setQuery(''); else dismiss(); };

  const name = (e: TargetExamOption) => (hi && e.nameHi ? e.nameHi : e.name);
  const catName = (g: TargetExamGroup) => (hi && g.categoryNameHi ? g.categoryNameHi : g.categoryName);
  const chosenIn = (g: TargetExamGroup) => g.exams.filter(e => selected.includes(e.id)).length;
  const stateOf = (g: TargetExamGroup): BoxState => {
    const n = chosenIn(g);
    return n === 0 ? 'none' : n === g.exams.length ? 'all' : 'some';
  };
  const toggleExam = (id: string) => {
    setError('');
    setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  };
  const toggleGroup = (g: TargetExamGroup) => {
    setError('');
    const ids = g.exams.map(e => e.id);
    const all = ids.every(id => selected.includes(id));
    setSelected(s => (all ? s.filter(id => !ids.includes(id)) : [...s, ...ids.filter(id => !s.includes(id))]));
  };
  const toggleOpen = (id: string) => setExpanded(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id]));
  const testsText = (n: number) => (n ? (hi ? `${n} टेस्ट` : `${n} ${n === 1 ? 'test' : 'tests'}`) : (hi ? 'टेस्ट जल्द' : 'Coming soon'));
  const count = selected.length;

  return (
    <Modal visible animationType="slide" onRequestClose={back} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: t.card, paddingTop: insets.top }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 20, fontWeight: '900', letterSpacing: -0.2 }}>{hi ? 'आप किन परीक्षाओं की तैयारी कर रहे हैं?' : 'Which exams are you preparing for?'}</Text>
              <Text style={{ color: t.textSoft, fontSize: 13.5, marginTop: 4, lineHeight: 19 }}>
                {hi ? 'पूरी कैटेगरी चुनें या उसे खोलकर अलग-अलग परीक्षाएं।' : 'Select a whole category, or open it to pick single exams.'}
              </Text>
            </View>
            <Pressable onPress={dismiss} hitSlop={10} accessibilityLabel={hi ? 'बंद करें' : 'Close'} style={{ padding: 4 }}><X size={22} color={t.textMuted} /></Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, backgroundColor: t.cardAlt, borderRadius: 12, paddingHorizontal: 12, height: 46 }}>
            <Search size={18} color={t.textMuted} />
            <TextInput value={query} onChangeText={setQuery} placeholder={hi ? 'परीक्षा खोजें' : 'Search exams'} placeholderTextColor={t.textMuted}
              returnKeyType="search" style={{ flex: 1, color: t.text, fontSize: 15, height: 46 }} />
            {query ? <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel={hi ? 'खोज साफ़ करें' : 'Clear search'}><X size={18} color={t.textMuted} /></Pressable> : null}
          </View>
        </View>

        {/* Categories, each opening to its exams */}
        <ScrollView ref={scrollRef} style={{ flex: 1, borderTopWidth: 1, borderTopColor: t.border }} contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
          {shown.length ? shown.map(g => {
            const isOpen = searching || expanded.includes(g.categoryId);
            const state = stateOf(g);
            const n = chosenIn(g);
            return (
              <View key={g.categoryId} style={{ borderBottomWidth: 1, borderBottomColor: t.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Pressable onPress={() => toggleGroup(g)} hitSlop={4} accessibilityRole="checkbox"
                    accessibilityState={{ checked: state === 'all' ? true : state === 'some' ? 'mixed' : false }}
                    accessibilityLabel={hi ? `पूरी ${catName(g)} चुनें` : `Select all of ${catName(g)}`}
                    style={{ paddingLeft: 18, paddingRight: 10, paddingVertical: 18 }}>
                    <CheckBox state={state} />
                  </Pressable>
                  <Pressable onPress={() => !searching && toggleOpen(g.categoryId)} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
                    style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingRight: 18, opacity: pressed ? 0.7 : 1 })}>
                    <ExamLogo key={g.logoUrl} urls={[g.logoUrl]} letter={(g.categoryName.trim()[0] || '?').toUpperCase()} size={36} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ color: t.text, fontWeight: '800', fontSize: 15 }}>{catName(g)}</Text>
                      <Text style={{ marginTop: 2, fontSize: 12.5, color: n ? t.primary : t.textSoft, fontWeight: n ? '700' : '400' }}>
                        {n
                          ? (hi ? `${g.exams.length} में से ${n} चुनी गई` : `${n} of ${g.exams.length} selected`)
                          : (hi ? `${g.exams.length} परीक्षाएं` : `${g.exams.length} ${g.exams.length === 1 ? 'exam' : 'exams'}`)}
                      </Text>
                    </View>
                    {!searching ? <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}><ChevronDown size={18} color={t.textMuted} /></View> : null}
                  </Pressable>
                </View>
                {isOpen ? (
                  <View style={{ paddingBottom: 8 }}>
                    {g.exams.map(e => {
                      const on = selected.includes(e.id);
                      return (
                        <Pressable key={e.id} onPress={() => toggleExam(e.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 66, paddingRight: 18, paddingVertical: 11, backgroundColor: pressed ? t.cardAlt : 'transparent' })}>
                          <CheckBox state={on ? 'all' : 'none'} />
                          <Text numberOfLines={2} style={{ flex: 1, color: t.text, fontSize: 14.5 }}>{name(e)}</Text>
                          <Text style={{ fontSize: 12, color: e.testCount ? t.textMuted : t.accent }}>{testsText(e.testCount)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          }) : <Text style={{ color: t.textSoft, textAlign: 'center', paddingVertical: 40 }}>{hi ? 'कोई परीक्षा नहीं मिली। दूसरा नाम लिखकर देखें।' : 'No exam found. Try another name.'}</Text>}
        </ScrollView>

        {/* Footer */}
        <View style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: t.border }}>
          {error ? <Text style={{ color: t.danger, fontWeight: '600', fontSize: 13, marginBottom: 8 }}>{error}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable onPress={dismiss} disabled={saving} style={{ paddingHorizontal: 12, height: 50, justifyContent: 'center' }}>
              <Text style={{ color: t.textSoft, fontWeight: '800', fontSize: 15 }}>{mode === 'first' ? (hi ? 'अभी नहीं' : 'Skip for now') : (hi ? 'रद्द करें' : 'Cancel')}</Text>
            </Pressable>
            <Button
              style={{ flex: 1 }}
              loading={saving}
              disabled={mode === 'first' && !count}
              title={count
                ? (hi ? `सेव करें (${count})` : `Save (${count} ${count === 1 ? 'exam' : 'exams'})`)
                : mode === 'edit' ? (hi ? 'सब हटाकर सेव करें' : 'Save with none') : (hi ? 'परीक्षा चुनें' : 'Select an exam')}
              onPress={() => finish(selected)}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---- Exam logo and the Me row ------------------------------------------------------------------

/** Exam logo, else the category logo, else the first letter (some catalogue logos are dead links). */
function ExamLogo({ urls, letter, size = 38 }: { urls: (string | undefined)[]; letter: string; size?: number }) {
  const t = useTheme();
  const list = urls.filter(Boolean) as string[];
  const [i, setI] = useState(0);
  if (i >= list.length) {
    return <View style={{ width: size, height: size, borderRadius: 9, backgroundColor: t.cardAlt, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.textSoft, fontWeight: '900' }}>{letter}</Text></View>;
  }
  return <Image key={list[i]} source={{ uri: list[i] }} onError={() => setI(n => n + 1)} style={{ width: size, height: size, borderRadius: 9, backgroundColor: '#fff' }} resizeMode="contain" />;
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
