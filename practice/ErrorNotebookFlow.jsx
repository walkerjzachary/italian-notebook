import React, { useMemo, useState } from 'react';
import { BackButton, PinnedScrollView } from './ScreenChrome';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { words } from '../words';
import { sentences } from '../sentences';
import { transformations } from './transformations';
import { reviewKeyForItem } from './reviewScheduler';
import { mistakeGroupForType, mistakeTypeLabel } from './mistakeEngine';

const FILTERS = [
  ['all', 'ALL'],
  ['words', 'WORDS'],
  ['grammar', 'GRAMMAR'],
  ['listening', 'LISTENING'],
  ['speaking', 'SPEAKING'],
];

const ACTIVITY_LABELS = {
  words: 'WORDS',
  build: 'BUILD',
  write: 'WRITE',
  transform: 'TRANSFORM',
  listen: 'LISTEN',
  listenBuild: 'LISTEN & BUILD',
  dictation: 'DICTATION',
  speaking: 'SAY IT',
  shadowing: 'SHADOW',
};

const sentenceActivities = ['build', 'write', 'listen', 'listenBuild', 'dictation', 'speaking', 'shadowing'];

const targetForEntry = (activity, item) => {
  if (activity === 'transform') return item?.answers?.[0] || '';
  return item?.italian || '';
};

const promptForEntry = (activity, item) => {
  if (activity === 'transform') return `${item?.source || ''}  →  ${item?.instruction || ''}`.trim();
  if (activity === 'shadowing') return 'Repeat this sentence aloud and match the model.';
  return item?.english || '';
};

const buildKnownEntries = (reviewHistory, unlockedLevels, completedModules) => {
  const levelSet = new Set(unlockedLevels || []);
  const moduleSet = new Set(completedModules || []);
  const isEligible = item => levelSet.has(item?.level) && moduleSet.has(item?.category);
  const pools = [
    ['words', words.filter(isEligible)],
    ...sentenceActivities.map(activity => [activity, sentences.filter(isEligible)]),
    ['transform', transformations.filter(isEligible)],
  ];

  const entries = [];
  const matchedKeys = new Set();
  pools.forEach(([activity, pool]) => {
    pool.forEach(item => {
      const key = reviewKeyForItem(activity, item);
      const record = reviewHistory?.[key];
      if (!record || Number(record.incorrectCount || 0) <= 0) return;
      matchedKeys.add(key);
      entries.push({ key, activity, item, record });
    });
  });

  // New Step 6 records carry a compact item snapshot. Keep those visible even
  // if the authored curriculum later changes and the old key no longer matches.
  Object.entries(reviewHistory || {}).forEach(([key, record]) => {
    if (matchedKeys.has(key) || Number(record?.incorrectCount || 0) <= 0 || !record?.itemSnapshot) return;
    const activity = record.activity || String(key).split('|')[0] || 'write';
    if (activity === 'dialogue') return;
    entries.push({
      key,
      activity,
      item: record.itemSnapshot,
      record,
    });
  });

  return entries.sort((a, b) => {
    const aActive = a.record?.lastResult === 'incorrect' ? 1 : 0;
    const bActive = b.record?.lastResult === 'incorrect' ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    const aErrors = Number(a.record?.incorrectCount || 0);
    const bErrors = Number(b.record?.incorrectCount || 0);
    if (aErrors !== bErrors) return bErrors - aErrors;
    return Number(b.record?.lastReviewedAt || 0) - Number(a.record?.lastReviewedAt || 0);
  });
};

export function ErrorNotebookFlow({
  unlockedLevels = [],
  completedModules = [],
  reviewHistory = {},
  reviewHistoryHydrated = false,
  onExit,
  onReviewAll,
  onReviewItem,
  onMastery,
  masteryScore = 0,
  masteryCheckedCount = 0,
  masteryCompletedCount = 0,
}) {
  const [filter, setFilter] = useState('all');
  const entries = useMemo(
    () => buildKnownEntries(reviewHistory, unlockedLevels, completedModules),
    [reviewHistory, unlockedLevels, completedModules]
  );

  const now = Date.now();
  const dueCount = entries.filter(entry => Number(entry.record?.nextReviewAt || 0) <= now).length;
  const activeCount = entries.filter(entry => entry.record?.lastResult === 'incorrect' || Number(entry.record?.correctStreak || 0) < 2).length;

  const errorTotals = {};
  entries.forEach(entry => {
    const counts = entry.record?.errorCounts || {};
    Object.entries(counts).forEach(([type, count]) => {
      errorTotals[type] = Number(errorTotals[type] || 0) + Number(count || 0);
    });
  });
  const topType = Object.entries(errorTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  const visibleEntries = entries.filter(entry => {
    if (filter === 'all') return true;
    return mistakeGroupForType(entry.record?.lastErrorType, entry.activity) === filter;
  });

  const statusFor = record => {
    if (record?.lastResult === 'incorrect') return 'NEEDS REVIEW';
    if (Number(record?.correctStreak || 0) >= 3) return 'SOLID AGAIN';
    return 'IMPROVING';
  };

  if (!reviewHistoryHydrated) {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.centerState}>
            <Text style={styles.centerTitle}>Opening your notebook…</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.container}>
        <PinnedScrollView contentContainerStyle={styles.screen} showsVerticalScrollIndicator={false}>
          <View style={styles.topBar}>
            <BackButton style={styles.backButton} onPress={onExit} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.backGlyph}>‹</Text>
            </BackButton>
            <Text style={styles.topBarLabel}>MY NOTEBOOK</Text>
            <View style={styles.topBarSpacer} />
          </View>

          <Text style={styles.title}>Your Italian at a glance</Text>
          <Text style={styles.subtitle}>
            Keep your weak spots, review history, and mastery checks together in one place.
          </Text>

          <TouchableOpacity
            style={styles.masteryHubCard}
            activeOpacity={0.82}
            onPress={onMastery}
          >
            <View style={styles.masteryHubText}>
              <Text style={styles.masteryHubEyebrow}>MASTERY</Text>
              <Text style={styles.masteryHubTitle}>
                {masteryCheckedCount > 0 ? `${Math.round(masteryScore || 0)}% overall` : 'Mastery checks'}
              </Text>
              <Text style={styles.masteryHubSubtitle}>
                {masteryCheckedCount > 0
                  ? `${masteryCheckedCount}/${masteryCompletedCount} completed modules checked`
                  : masteryCompletedCount > 0
                    ? `${masteryCompletedCount} completed ${masteryCompletedCount === 1 ? 'module is' : 'modules are'} ready to check`
                    : 'Complete a full module to unlock a mastery check'}
              </Text>
            </View>
            <Text style={styles.masteryHubChevron}>›</Text>
          </TouchableOpacity>

          <Text style={styles.mistakesSectionLabel}>MISTAKES & WEAK PATTERNS</Text>

          {entries.length ? (
            <>
              <View style={styles.summaryRow}>
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryNumber}>{activeCount}</Text>
                  <Text style={styles.summaryLabel}>to strengthen</Text>
                </View>
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryNumber}>{dueCount}</Text>
                  <Text style={styles.summaryLabel}>due now</Text>
                </View>
              </View>

              {topType ? (
                <View style={styles.patternCard}>
                  <Text style={styles.patternEyebrow}>MOST COMMON PATTERN</Text>
                  <Text style={styles.patternTitle}>{mistakeTypeLabel(topType)}</Text>
                  <Text style={styles.patternText}>This is currently the mistake type appearing most often in your review history.</Text>
                </View>
              ) : null}

              <TouchableOpacity style={styles.reviewButton} onPress={onReviewAll}>
                <Text style={styles.reviewButtonText}>REVIEW MY MISTAKES</Text>
              </TouchableOpacity>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                {FILTERS.map(([id, label]) => (
                  <TouchableOpacity
                    key={id}
                    style={[styles.filterChip, filter === id && styles.filterChipActive]}
                    onPress={() => setFilter(id)}
                  >
                    <Text style={[styles.filterText, filter === id && styles.filterTextActive]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.entryList}>
                {visibleEntries.map(entry => {
                  const errorType = entry.record?.lastErrorType || 'general';
                  const status = statusFor(entry.record);
                  return (
                    <TouchableOpacity
                      key={entry.key}
                      style={styles.entryCard}
                      activeOpacity={0.82}
                      onPress={() => onReviewItem?.({ activity: entry.activity, item: entry.item })}
                    >
                      <View style={styles.entryHeader}>
                        <Text style={styles.entryMeta}>{entry.item?.level} · {ACTIVITY_LABELS[entry.activity] || entry.activity?.toUpperCase()}</Text>
                        <Text style={[styles.entryStatus, status === 'NEEDS REVIEW' && styles.entryStatusNeeds]}>{status}</Text>
                      </View>
                      <Text style={styles.entryCategory}>{entry.item?.category || 'Review'}</Text>
                      <Text style={styles.entryPrompt}>{promptForEntry(entry.activity, entry.item)}</Text>
                      <Text style={styles.entryTarget}>{targetForEntry(entry.activity, entry.item)}</Text>
                      {entry.record?.lastUserAnswer ? (
                        <Text style={styles.lastAttempt}>Last attempt: {entry.record.lastUserAnswer}</Text>
                      ) : null}
                      <View style={styles.entryFooter}>
                        <Text style={styles.errorLabel}>{mistakeTypeLabel(errorType)}</Text>
                        <Text style={styles.missCount}>{Number(entry.record?.incorrectCount || 0)} miss{Number(entry.record?.incorrectCount || 0) === 1 ? '' : 'es'} ›</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Nothing here yet</Text>
              <Text style={styles.emptyText}>When you miss vocabulary, grammar, listening, writing, or speaking practice, it will appear here automatically.</Text>
            </View>
          )}
        </PinnedScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: { flex: 1, backgroundColor: '#E8E2D5', alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: '#F4EFE6', width: '100%', maxWidth: 440 },
  screen: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 44 },
  topBar: { width: '100%', flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backButton: { width: 42, minHeight: 38, justifyContent: 'center' },
  backGlyph: { fontSize: 36, lineHeight: 38, color: '#274B3A', fontFamily: 'Lato_400Regular' },
  topBarLabel: { flex: 1, textAlign: 'center', fontSize: 11, letterSpacing: 1.5, color: '#6F6A62', fontFamily: 'Lato_700Bold' },
  topBarSpacer: { width: 42 },
  title: { fontSize: 26, lineHeight: 32, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_700Bold', marginBottom: 7 },
  subtitle: { fontSize: 14, lineHeight: 21, color: '#706A62', fontFamily: 'Lato_400Regular', marginBottom: 18 },

  masteryHubCard: { backgroundColor: '#EEF1E9', borderWidth: 1, borderColor: '#C9D3C5', borderRadius: 16, paddingHorizontal: 15, paddingVertical: 14, marginBottom: 18, flexDirection: 'row', alignItems: 'center' },
  masteryHubText: { flex: 1, paddingRight: 10 },
  masteryHubEyebrow: { fontSize: 9, letterSpacing: 1.2, color: '#687865', fontFamily: 'Lato_700Bold', marginBottom: 3 },
  masteryHubTitle: { fontSize: 19, lineHeight: 24, color: '#274B3A', fontFamily: 'PlayfairDisplay_600SemiBold', marginBottom: 2 },
  masteryHubSubtitle: { fontSize: 11, lineHeight: 16, color: '#667064', fontFamily: 'Lato_400Regular' },
  masteryHubChevron: { fontSize: 30, lineHeight: 34, color: '#274B3A', fontFamily: 'Lato_400Regular' },
  mistakesSectionLabel: { fontSize: 10, letterSpacing: 1.15, color: '#756E65', fontFamily: 'Lato_700Bold', marginBottom: 10 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  summaryCard: { flex: 1, backgroundColor: '#FBF8F2', borderWidth: 1, borderColor: '#DDD3C6', borderRadius: 14, padding: 13 },
  summaryNumber: { fontSize: 24, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  summaryLabel: { marginTop: 2, fontSize: 11, color: '#777066', fontFamily: 'Lato_400Regular' },
  patternCard: { backgroundColor: '#EEF1E9', borderWidth: 1, borderColor: '#C9D3C5', borderRadius: 14, padding: 14, marginBottom: 12 },
  patternEyebrow: { fontSize: 9, letterSpacing: 1.15, color: '#687865', fontFamily: 'Lato_700Bold', marginBottom: 4 },
  patternTitle: { fontSize: 17, color: '#274B3A', fontFamily: 'PlayfairDisplay_600SemiBold', marginBottom: 3 },
  patternText: { fontSize: 12, lineHeight: 18, color: '#667064', fontFamily: 'Lato_400Regular' },
  reviewButton: { backgroundColor: '#274B3A', minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  reviewButtonText: { color: '#F8F4EC', fontSize: 12, letterSpacing: 1.05, fontFamily: 'Lato_700Bold' },
  filters: { gap: 7, paddingBottom: 14 },
  filterChip: { borderWidth: 1, borderColor: '#D8CEC1', backgroundColor: '#FBF8F2', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  filterChipActive: { backgroundColor: '#274B3A', borderColor: '#274B3A' },
  filterText: { fontSize: 9, letterSpacing: 0.85, color: '#756E65', fontFamily: 'Lato_700Bold' },
  filterTextActive: { color: '#F7F3EB' },
  entryList: { gap: 10 },
  entryCard: { backgroundColor: '#FBF8F2', borderWidth: 1, borderColor: '#DDD3C6', borderRadius: 15, padding: 14 },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  entryMeta: { flex: 1, fontSize: 9, letterSpacing: 0.95, color: '#81796F', fontFamily: 'Lato_700Bold' },
  entryStatus: { fontSize: 8, letterSpacing: 0.7, color: '#6E7E69', fontFamily: 'Lato_700Bold' },
  entryStatusNeeds: { color: '#9A6256' },
  entryCategory: { marginTop: 5, fontSize: 11, color: '#777066', fontFamily: 'Lato_400Regular' },
  entryPrompt: { marginTop: 9, fontSize: 13, lineHeight: 19, color: '#5B5751', fontFamily: 'Lato_400Regular' },
  entryTarget: { marginTop: 5, fontSize: 18, lineHeight: 24, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_600SemiBold' },
  lastAttempt: { marginTop: 7, fontSize: 11, lineHeight: 16, color: '#95695E', fontFamily: 'Lato_400Regular' },
  entryFooter: { marginTop: 11, paddingTop: 9, borderTopWidth: 1, borderTopColor: '#E7DFD4', flexDirection: 'row', justifyContent: 'space-between' },
  errorLabel: { fontSize: 10, color: '#856A61', fontFamily: 'Lato_700Bold' },
  missCount: { fontSize: 10, color: '#274B3A', fontFamily: 'Lato_700Bold' },
  emptyCard: { marginTop: 18, backgroundColor: '#FBF8F2', borderWidth: 1, borderColor: '#DDD3C6', borderRadius: 16, padding: 20 },
  emptyTitle: { fontSize: 20, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_600SemiBold', marginBottom: 6 },
  emptyText: { fontSize: 13, lineHeight: 20, color: '#756E65', fontFamily: 'Lato_400Regular' },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  centerTitle: { fontSize: 21, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_600SemiBold' },
});
