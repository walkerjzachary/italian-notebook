import React, { useMemo, useState } from 'react';
import { BackButton, PinnedScrollView } from './ScreenChrome';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { sentences } from '../sentences';
import { SpeechRecorderCard } from './SpeechRecorderCard';
import { getReviewCounts, selectAdaptiveItems } from './reviewScheduler';

const LEVELS = ['A1', 'A2', 'B1', 'B2'];
const MAX_SPEAKING_SESSION_ITEMS = 10;

const normalize = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?]/g, '')
    .replace(/\s+/g, ' ');

const uniqueBy = (array, keyFn) => {
  const seen = new Set();
  return array.filter(item => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const sentenceKey = item =>
  `${item?.level || ''}|${normalize(item?.category)}|${normalize(item?.italian)}|${normalize(item?.english)}`;

export function SpeakingPracticeFlow({
  unlockedLevels = [],
  completedModules = [],
  reviewHistory = {},
  reviewHistoryHydrated = false,
  onReviewResult,
  onExit,
  speakItalian,
  stopItalianSpeech,
  isAcceptableItalianAnswer,
}) {
  const [stage, setStage] = useState('mode');
  const [mode, setMode] = useState('speaking');
  const [level, setLevel] = useState(null);
  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [solidCount, setSolidCount] = useState(0);
  const [needsWorkCount, setNeedsWorkCount] = useState(0);

  const currentItem = deck[index] || null;

  const eligiblePoolForLevel = selectedLevel => {
    const completedSet = new Set(completedModules);
    return uniqueBy(
      sentences.filter(
        item => item.level === selectedLevel && completedSet.has(item.category)
      ),
      sentenceKey
    );
  };

  const selectMode = nextMode => {
    setMode(nextMode);
    setStage('levels');
  };

  const startLevel = selectedLevel => {
    if (!reviewHistoryHydrated || !unlockedLevels.includes(selectedLevel)) return;
    const pool = eligiblePoolForLevel(selectedLevel);
    if (!pool.length) return;

    const selected = selectAdaptiveItems(
      pool,
      mode,
      reviewHistory,
      MAX_SPEAKING_SESSION_ITEMS
    );
    if (!selected.length) return;

    setLevel(selectedLevel);
    setDeck(selected);
    setIndex(0);
    setSolidCount(0);
    setNeedsWorkCount(0);
    setStage('session');
  };

  const rateCurrent = (result, metadata = {}) => {
    if (!currentItem) return;

    if (result === 'correct') {
      setSolidCount(previous => previous + 1);
      onReviewResult?.(mode, currentItem, 'correct', {
        source: 'speaking-practice',
        targetAnswer: currentItem.italian,
        userAnswer: metadata.userAnswer || '',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      setNeedsWorkCount(previous => previous + 1);
      onReviewResult?.(mode, currentItem, 'incorrect', {
        source: 'speaking-practice',
        errorType: mode === 'shadowing' ? 'shadowing-recognition' : 'speaking-production',
        targetAnswer: currentItem.italian,
        userAnswer: metadata.userAnswer || '',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }

    if (index + 1 >= deck.length) {
      setStage('complete');
    } else {
      setIndex(previous => previous + 1);
    }
  };

  const goBack = () => {
    if (stage === 'session' || stage === 'complete') {
      setStage('levels');
      setDeck([]);
      setIndex(0);
      setLevel(null);
      return;
    }
    if (stage === 'levels') {
      setStage('mode');
      return;
    }
    onExit?.();
  };

  const modeTitle = mode === 'shadowing' ? 'Shadowing' : 'Say it';

  if (stage === 'mode') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.screen} showsVerticalScrollIndicator={false}>
            <View style={styles.topBar}>
              <BackButton style={styles.backButton} onPress={onExit} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.backGlyph}>‹</Text>
              </BackButton>
              <Text style={styles.topBarLabel}>SPEAKING</Text>
              <View style={styles.topBarSpacer} />
            </View>

            <Text style={styles.title}>Train your mouth, not just your memory</Text>
            <Text style={styles.subtitle}>
              Speak into the microphone and let your phone check the Italian it recognizes.
            </Text>

            <TouchableOpacity style={styles.modeCard} onPress={() => selectMode('speaking')}>
              <Text style={styles.modeEyebrow}>PRODUCTION</Text>
              <Text style={styles.modeTitle}>Say it</Text>
              <Text style={styles.modeText}>
                Read an English cue, say the Italian, and get an automatic correctness check.
              </Text>
              <Text style={styles.modeChevron}>›</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modeCard} onPress={() => selectMode('shadowing')}>
              <Text style={styles.modeEyebrow}>PRONUNCIATION · RHYTHM</Text>
              <Text style={styles.modeTitle}>Shadowing</Text>
              <Text style={styles.modeText}>
                Hear the Italian, repeat it, and let the phone check whether it recognized the same words.
              </Text>
              <Text style={styles.modeChevron}>›</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (stage === 'levels') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.screen} showsVerticalScrollIndicator={false}>
            <View style={styles.topBar}>
              <BackButton style={styles.backButton} onPress={goBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.backGlyph}>‹</Text>
              </BackButton>
              <Text style={styles.topBarLabel}>{modeTitle.toUpperCase()}</Text>
              <View style={styles.topBarSpacer} />
            </View>

            <Text style={styles.title}>Choose your level</Text>
            <Text style={styles.subtitle}>
              Only sentences from lessons you have already completed are available.
            </Text>

            <View style={styles.levelList}>
              {LEVELS.map(candidate => {
                const unlocked = unlockedLevels.includes(candidate);
                const pool = eligiblePoolForLevel(candidate);
                const counts = getReviewCounts(pool, mode, reviewHistory);
                return (
                  <TouchableOpacity
                    key={candidate}
                    style={[styles.levelCard, !unlocked && styles.levelCardLocked]}
                    disabled={!unlocked || !pool.length}
                    activeOpacity={unlocked ? 0.82 : 1}
                    onPress={() => startLevel(candidate)}
                  >
                    <View>
                      <Text style={[styles.levelName, !unlocked && styles.lockedText]}>{candidate}</Text>
                      <Text style={[styles.levelMeta, !unlocked && styles.lockedText]}>
                        {unlocked && pool.length
                          ? `${counts.due} due · ${counts.newCount} new · ${pool.length} available`
                          : 'Complete lessons to unlock'}
                      </Text>
                    </View>
                    <Text style={[styles.levelChevron, !unlocked && styles.lockedText]}>›</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (stage === 'complete') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.completionHeader}>
            <View style={styles.topBar}>
              <BackButton style={styles.backButton} onPress={goBack}>
                <Text style={styles.backGlyph}>‹</Text>
              </BackButton>
              <Text style={styles.topBarLabel}>SPEAKING</Text>
              <View style={styles.topBarSpacer} />
            </View>
          </View>
          <View style={styles.completeScreen}>
            <Text style={styles.completeEyebrow}>SPEAKING PRACTICE</Text>
            <Text style={styles.completeTitle}>Session complete</Text>
            <Text style={styles.completeSubtitle}>
              Your phone checked {deck.length} spoken answers at {level}.
            </Text>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryNumber}>{solidCount}</Text>
                <Text style={styles.summaryLabel}>CORRECT</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryNumber}>{needsWorkCount}</Text>
                <Text style={styles.summaryLabel}>REVIEW</Text>
              </View>
            </View>
            <Text style={styles.completeNote}>
              Anything missed on both recognition attempts has already been moved forward in your adaptive review schedule.
            </Text>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setStage('levels')}>
              <Text style={styles.primaryButtonText}>CHOOSE ANOTHER LEVEL</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={onExit}>
              <Text style={styles.secondaryButtonText}>BACK HOME</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.container}>
        <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
          <View style={styles.topBar}>
            <BackButton style={styles.backButton} onPress={goBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.backGlyph}>‹</Text>
            </BackButton>
            <Text style={styles.topBarLabel}>{modeTitle.toUpperCase()}</Text>
            <View style={styles.topBarSpacer} />
          </View>

          <View style={styles.progressRow}>
            <Text style={styles.progressText}>{index + 1} / {deck.length}</Text>
            <Text style={styles.progressLevel}>{level}</Text>
          </View>

          <SpeechRecorderCard
            key={`${mode}|${index}|${currentItem?.italian || ''}`}
            item={currentItem}
            mode={mode}
            speakItalian={speakItalian}
            stopItalianSpeech={stopItalianSpeech}
            autoPlayModel={mode === 'shadowing'}
            onRate={rateCurrent}
            isAcceptableItalianAnswer={isAcceptableItalianAnswer}
          />
        </PinnedScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: { flex: 1, backgroundColor: '#E8E2D5', alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: '#F4EFE6', width: '100%', maxWidth: 440 },
  screen: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 44 },
  sessionScreen: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 44 },
  topBar: { width: '100%', flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backButton: { width: 42, minHeight: 38, justifyContent: 'center' },
  backGlyph: { fontSize: 36, lineHeight: 38, color: '#274B3A', fontFamily: 'Lato_400Regular' },
  topBarLabel: { flex: 1, textAlign: 'center', fontSize: 11, letterSpacing: 1.5, color: '#6F6A62', fontFamily: 'Lato_700Bold' },
  topBarSpacer: { width: 42 },
  completionHeader: { paddingHorizontal: 20, paddingTop: 54 },
  title: { fontSize: 27, lineHeight: 33, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_700Bold', marginBottom: 7 },
  subtitle: { fontSize: 14, lineHeight: 21, color: '#706A62', fontFamily: 'Lato_400Regular', marginBottom: 18 },
  modeCard: { position: 'relative', backgroundColor: '#FBF8F2', borderWidth: 1, borderColor: '#DDD3C6', borderRadius: 17, padding: 17, marginBottom: 11, paddingRight: 44 },
  modeEyebrow: { fontSize: 9, letterSpacing: 1.05, color: '#7D766D', fontFamily: 'Lato_700Bold', marginBottom: 4 },
  modeTitle: { fontSize: 21, lineHeight: 27, color: '#274B3A', fontFamily: 'PlayfairDisplay_600SemiBold', marginBottom: 5 },
  modeText: { fontSize: 13, lineHeight: 19, color: '#68625C', fontFamily: 'Lato_400Regular' },
  modeChevron: { position: 'absolute', right: 15, top: 34, fontSize: 30, lineHeight: 34, color: '#274B3A', fontFamily: 'Lato_400Regular' },
  levelList: { gap: 9 },
  levelCard: { minHeight: 72, backgroundColor: '#FBF8F2', borderWidth: 1, borderColor: '#DDD3C6', borderRadius: 14, paddingHorizontal: 15, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  levelCardLocked: { opacity: 0.5 },
  levelName: { fontSize: 20, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  levelMeta: { marginTop: 3, fontSize: 11, color: '#777066', fontFamily: 'Lato_400Regular' },
  levelChevron: { fontSize: 28, color: '#274B3A', fontFamily: 'Lato_400Regular' },
  lockedText: { color: '#999188' },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  progressText: { fontSize: 10, letterSpacing: 0.8, color: '#7B756E', fontFamily: 'Lato_700Bold' },
  progressLevel: { fontSize: 10, letterSpacing: 0.8, color: '#274B3A', fontFamily: 'Lato_700Bold' },
  completeScreen: { flex: 1, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  completeEyebrow: { fontSize: 10, letterSpacing: 1.3, color: '#7A746C', fontFamily: 'Lato_700Bold', marginBottom: 6 },
  completeTitle: { fontSize: 29, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_700Bold', textAlign: 'center' },
  completeSubtitle: { marginTop: 8, fontSize: 14, lineHeight: 21, color: '#706A62', fontFamily: 'Lato_400Regular', textAlign: 'center' },
  summaryRow: { width: '100%', flexDirection: 'row', gap: 10, marginTop: 20 },
  summaryCard: { flex: 1, backgroundColor: '#FBF8F2', borderWidth: 1, borderColor: '#DDD3C6', borderRadius: 14, padding: 14, alignItems: 'center' },
  summaryNumber: { fontSize: 26, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  summaryLabel: { marginTop: 2, fontSize: 9, letterSpacing: 0.9, color: '#777066', fontFamily: 'Lato_700Bold' },
  completeNote: { marginTop: 15, marginBottom: 18, fontSize: 12, lineHeight: 18, color: '#777066', fontFamily: 'Lato_400Regular', textAlign: 'center' },
  primaryButton: { width: '100%', minHeight: 49, borderRadius: 13, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: '#F8F4EC', fontSize: 11, letterSpacing: 0.95, fontFamily: 'Lato_700Bold' },
  secondaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 7, paddingHorizontal: 14 },
  secondaryButtonText: { color: '#6F6961', fontSize: 10, letterSpacing: 0.8, fontFamily: 'Lato_700Bold' },
});
