import React, { useEffect, useRef, useState } from 'react';
import { BackButton, PinnedScrollView } from './ScreenChrome';
import {
  InputAccessoryView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { transformations } from './transformations';
import {
  MAX_ADAPTIVE_SESSION_ITEMS,
  getReviewCounts,
  selectAdaptiveItems,
} from './reviewScheduler';
import { analyzeItalianMistake, getProgressiveMistakeHint } from './mistakeEngine';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const ACCESSORY_ID = 'transform-practice-accent-accessory';

const normalize = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?“”\"]/g, '')
    .replace(/\s+/g, ' ');

export function TransformPracticeFlow({
  unlockedLevels = [],
  completedModules = [],
  reviewHistory = {},
  reviewHistoryHydrated = false,
  onReviewResult,
  onExit,
  speakItalian,
  isAcceptableItalianAnswer,
  getWritingHint,
}) {
  const [stage, setStage] = useState('levels');
  const [level, setLevel] = useState(null);
  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [feedback, setFeedback] = useState(null);
  const [hint, setHint] = useState(null);
  const [attempts, setAttempts] = useState(0);
  const [currentHadMistake, setCurrentHadMistake] = useState(false);
  const inputRef = useRef(null);

  const current = deck[index] || null;
  const completedModuleSet = new Set(completedModules);

  const eligiblePoolForLevel = selectedLevel =>
    transformations.filter(
      item => item.level === selectedLevel && completedModuleSet.has(item.category)
    );

  const reviewCountsForLevel = selectedLevel =>
    getReviewCounts(eligiblePoolForLevel(selectedLevel), 'transform', reviewHistory);

  const resetAnswer = () => {
    setInput('');
    setSelection({ start: 0, end: 0 });
    setFeedback(null);
    setHint(null);
    setAttempts(0);
    setCurrentHadMistake(false);
  };

  useEffect(() => {
    if (stage !== 'session') return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), 180);
    return () => clearTimeout(timer);
  }, [stage, index, level]);

  const startLevel = selectedLevel => {
    const pool = eligiblePoolForLevel(selectedLevel);
    if (!reviewHistoryHydrated || !unlockedLevels.includes(selectedLevel) || !pool.length) return;

    const nextDeck = selectAdaptiveItems(
      pool,
      'transform',
      reviewHistory,
      MAX_ADAPTIVE_SESSION_ITEMS
    );

    setLevel(selectedLevel);
    setDeck(nextDeck);
    setIndex(0);
    resetAnswer();
    setStage('session');
  };

  const advance = () => {
    const nextIndex = index + 1;
    if (nextIndex >= deck.length) {
      setStage('levels');
      setLevel(null);
      setDeck([]);
      setIndex(0);
      resetAnswer();
      return;
    }
    setIndex(nextIndex);
    resetAnswer();
  };

  const back = () => {
    if (stage === 'session') {
      setStage('levels');
      setLevel(null);
      setDeck([]);
      setIndex(0);
      resetAnswer();
      return;
    }
    onExit?.();
  };

  const insertAccent = accent => {
    const start = selection?.start ?? input.length;
    const end = selection?.end ?? start;
    const nextValue = input.slice(0, start) + accent + input.slice(end);
    const nextCursor = start + accent.length;
    setInput(nextValue);
    setSelection({ start: nextCursor, end: nextCursor });
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const isCorrect = () => {
    if (!current) return false;
    const answers = Array.isArray(current.answers) ? current.answers : [];
    return answers.some(answer =>
      isAcceptableItalianAnswer
        ? isAcceptableItalianAnswer(input, answer)
        : normalize(input) === normalize(answer)
    );
  };

  const check = () => {
    if (!current || !input.trim()) return;

    if (isCorrect()) {
      if (!currentHadMistake) {
        onReviewResult?.('transform', current, 'correct', {
          source: 'transform-practice',
          errorType: 'grammar',
        });
      }
      setFeedback('correct');
      setHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(current.answers?.[0]);
      return;
    }

    const nextAttempt = attempts + 1;
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      const transformMistake = analyzeItalianMistake(input, current.answers?.[0] || '');
      onReviewResult?.('transform', current, 'incorrect', {
        source: 'transform-practice',
        errorType: transformMistake?.type || 'grammar',
        userAnswer: input,
        targetAnswer: current.answers?.[0] || '',
        hint: getProgressiveMistakeHint(transformMistake, nextAttempt),
      });
    }

    const authoredHints = Array.isArray(current.hints) ? current.hints : [];
    const authoredHint = authoredHints[Math.min(nextAttempt - 1, authoredHints.length - 1)];
    const fallbackHint = getWritingHint
      ? getWritingHint(input, current.answers?.[0] || '', nextAttempt)
      : 'Change only what the instruction asks for and keep the rest of the sentence stable.';

    setAttempts(nextAttempt);
    setFeedback('incorrect');
    setHint(authoredHint || fallbackHint);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const renderHeader = label => (
    <View style={styles.topBar}>
      <BackButton
        style={styles.backButton}
        onPress={back}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Text style={styles.backGlyph}>‹</Text>
      </BackButton>
      <Text style={styles.topBarLabel}>{label}</Text>
      <View style={styles.topBarSpacer} />
    </View>
  );

  if (stage === 'levels') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.levelScreen} showsVerticalScrollIndicator={false}>
            {renderHeader('TRANSFORM')}
            <Text style={styles.modeInstruction}>Change sentences using grammar you have learned.</Text>
            <Text style={styles.chooseLabel}>CHOOSE YOUR LEVEL</Text>
            <View style={styles.levelList}>
              {LEVELS.map(option => {
                const unlocked = unlockedLevels.includes(option);
                const counts = reviewCountsForLevel(option);
                const available = unlocked && counts.total > 0;
                const subtitle = !unlocked
                  ? 'Locked'
                  : counts.total === 0
                    ? 'Complete more lessons to unlock transformations'
                    : counts.due > 0
                      ? `${counts.due} due · ${counts.newCount} new`
                      : counts.newCount > 0
                        ? `${counts.newCount} new transformations`
                        : `${counts.total} transformations learned`;

                return (
                  <TouchableOpacity
                    key={option}
                    style={[styles.levelCard, !available && styles.levelCardLocked]}
                    activeOpacity={available ? 0.82 : 1}
                    disabled={!available}
                    onPress={() => startLevel(option)}
                  >
                    <View style={[styles.levelBadge, !available && styles.levelBadgeLocked]}>
                      <Text style={[styles.levelBadgeText, !available && styles.levelBadgeTextLocked]}>{option}</Text>
                    </View>
                    <View style={styles.levelTextWrap}>
                      <Text style={[styles.levelTitle, !available && styles.lockedText]}>{option} Transform</Text>
                      <Text style={[styles.levelSubtitle, !available && styles.lockedText]}>{subtitle}</Text>
                    </View>
                    {available ? <Text style={styles.levelChevron}>›</Text> : <Text style={styles.levelLockText}>LOCKED</Text>}
                  </TouchableOpacity>
                );
              })}
            </View>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <PinnedScrollView
            contentContainerStyle={styles.sessionScreen}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {renderHeader(`TRANSFORM · ${level}`)}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{index + 1} / {deck.length}</Text>
              <Text style={styles.sessionDirection}>CHANGE THE SENTENCE</Text>
            </View>

            <View style={styles.promptCard}>
              <Text style={styles.promptLabel}>STARTING SENTENCE</Text>
              <Text style={styles.promptText}>{current?.source}</Text>
            </View>

            <View style={styles.instructionCard}>
              <Text style={styles.instructionLabel}>CHANGE IT</Text>
              <Text style={styles.instructionText}>{current?.instruction}</Text>
            </View>

            <TextInput
              ref={inputRef}
              style={styles.writeInput}
              value={input}
              selection={selection}
              onChangeText={text => {
                setInput(text);
                if (feedback !== 'correct') setFeedback(null);
              }}
              onSelectionChange={event => setSelection(event.nativeEvent.selection)}
              placeholder="Write the changed sentence in Italian…"
              placeholderTextColor="#AAA095"
              autoCapitalize="sentences"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              textContentType="none"
              inputAccessoryViewID={Platform.OS === 'ios' ? ACCESSORY_ID : undefined}
            />

            {Platform.OS !== 'ios' ? (
              <View style={styles.accentRow}>
                {ACCENTS.map(accent => (
                  <TouchableOpacity key={accent} style={styles.accentKey} onPress={() => insertAccent(accent)}>
                    <Text style={styles.accentKeyText}>{accent}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            <TouchableOpacity style={styles.primaryButton} onPress={feedback === 'correct' ? advance : check}>
              <Text style={styles.primaryButtonText}>{feedback === 'correct' ? 'NEXT' : 'CHECK'}</Text>
            </TouchableOpacity>

            {feedback === 'correct' ? (
              <View style={styles.correctCard}>
                <Text style={styles.correctLabel}>CORRECT</Text>
                <Text style={styles.correctAnswer}>{current?.answers?.[0]}</Text>
              </View>
            ) : feedback === 'incorrect' ? (
              <View style={styles.hintCard}>
                <Text style={styles.hintLabel}>TRY AGAIN</Text>
                <Text style={styles.hintText}>{hint}</Text>
              </View>
            ) : null}

            <Text style={styles.sessionFooter}>Transform practice makes you manipulate grammar instead of translating a memorized sentence.</Text>
          </PinnedScrollView>
          {Platform.OS === 'ios' ? (
            <InputAccessoryView nativeID={ACCESSORY_ID}>
              <View style={styles.accessoryRow}>
                {ACCENTS.map(accent => (
                  <TouchableOpacity
                    key={accent}
                    style={styles.accentKey}
                    hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                    onPress={() => insertAccent(accent)}
                  >
                    <Text style={styles.accentKeyText}>{accent}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </InputAccessoryView>
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: { flex: 1, backgroundColor: '#E8E2D5', alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, width: '100%', maxWidth: 440, backgroundColor: '#F4EFE6' },
  levelScreen: { paddingHorizontal: 22, paddingTop: 58, paddingBottom: 42 },
  sessionScreen: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 58, paddingBottom: 42 },
  topBar: { width: '100%', flexDirection: 'row', alignItems: 'center', marginBottom: 38 },
  backButton: { width: 42, height: 42, justifyContent: 'center', alignItems: 'flex-start' },
  backGlyph: { fontSize: 42, lineHeight: 42, fontFamily: 'Lato_400Regular', color: '#2B2B2B' },
  topBarLabel: { flex: 1, textAlign: 'center', fontSize: 12, letterSpacing: 1.2, fontFamily: 'Lato_700Bold', color: '#7C8F73' },
  topBarSpacer: { width: 42 },
  modeInstruction: { textAlign: 'center', fontSize: 18, lineHeight: 25, color: '#2B2B2B', fontFamily: 'Lato_400Regular', paddingHorizontal: 18, marginBottom: 34 },
  chooseLabel: { fontSize: 12, letterSpacing: 1.4, fontFamily: 'Lato_700Bold', color: '#2B2B2B', marginBottom: 12 },
  levelList: { gap: 12 },
  levelCard: { flexDirection: 'row', alignItems: 'center', minHeight: 92, backgroundColor: '#F8F4EC', borderRadius: 18, borderWidth: 1, borderColor: '#DDD3C6', paddingHorizontal: 16, paddingVertical: 13 },
  levelCardLocked: { opacity: 0.52 },
  levelBadge: { width: 58, height: 58, borderRadius: 16, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  levelBadgeLocked: { backgroundColor: '#D8D1C6' },
  levelBadgeText: { fontSize: 22, color: '#F4EFE6', fontFamily: 'PlayfairDisplay_700Bold' },
  levelBadgeTextLocked: { color: '#8F877D' },
  levelTextWrap: { flex: 1 },
  levelTitle: { fontSize: 19, color: '#2B2B2B', fontFamily: 'Lato_700Bold', marginBottom: 4 },
  levelSubtitle: { fontSize: 13, lineHeight: 18, color: '#847C72', fontFamily: 'Lato_400Regular' },
  lockedText: { color: '#9B948A' },
  levelChevron: { fontSize: 30, color: '#7C8F73', marginLeft: 8, fontFamily: 'Lato_400Regular' },
  levelLockText: { fontSize: 9, letterSpacing: 0.8, color: '#9B948A', fontFamily: 'Lato_700Bold', marginLeft: 8 },
  sessionProgressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  sessionProgress: { fontSize: 13, color: '#7C8F73', fontFamily: 'Lato_700Bold' },
  sessionDirection: { fontSize: 11, letterSpacing: 1, color: '#90877D', fontFamily: 'Lato_700Bold' },
  promptCard: { backgroundColor: '#FBF8F2', borderRadius: 20, borderWidth: 1, borderColor: '#DDD3C6', paddingHorizontal: 20, paddingVertical: 24, marginBottom: 12 },
  promptLabel: { fontSize: 11, letterSpacing: 1.2, color: '#7C8F73', fontFamily: 'Lato_700Bold', marginBottom: 10 },
  promptText: { fontSize: 24, lineHeight: 33, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_400Regular' },
  instructionCard: { backgroundColor: '#EEF1E9', borderRadius: 16, borderWidth: 1, borderColor: '#CBD5C7', paddingHorizontal: 16, paddingVertical: 15, marginBottom: 18 },
  instructionLabel: { fontSize: 10, letterSpacing: 1.2, color: '#62745F', fontFamily: 'Lato_700Bold', marginBottom: 6 },
  instructionText: { fontSize: 16, lineHeight: 23, color: '#3D493C', fontFamily: 'Lato_400Regular' },
  writeInput: { minHeight: 118, borderRadius: 18, borderWidth: 1, borderColor: '#D8CFC2', backgroundColor: '#FBF8F2', paddingHorizontal: 16, paddingVertical: 15, fontSize: 19, lineHeight: 27, color: '#2B2B2B', fontFamily: 'Lato_400Regular', textAlignVertical: 'top', marginBottom: 14 },
  primaryButton: { minHeight: 52, borderRadius: 16, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 4 },
  primaryButtonText: { fontSize: 13, letterSpacing: 1.1, color: '#F4EFE6', fontFamily: 'Lato_700Bold' },
  correctCard: { marginTop: 14, borderRadius: 14, backgroundColor: '#E7EFE5', paddingHorizontal: 14, paddingVertical: 12 },
  correctLabel: { fontSize: 10, letterSpacing: 1.1, color: '#5A7258', fontFamily: 'Lato_700Bold', marginBottom: 5 },
  correctAnswer: { fontSize: 16, lineHeight: 23, color: '#334532', fontFamily: 'Lato_400Regular' },
  hintCard: { marginTop: 14, borderRadius: 14, backgroundColor: '#F3E7E2', paddingHorizontal: 14, paddingVertical: 12 },
  hintLabel: { fontSize: 10, letterSpacing: 1.1, color: '#9A6256', fontFamily: 'Lato_700Bold', marginBottom: 5 },
  hintText: { fontSize: 14, lineHeight: 20, color: '#6C514A', fontFamily: 'Lato_400Regular' },
  sessionFooter: { marginTop: 24, fontSize: 12, lineHeight: 18, textAlign: 'center', color: '#958C82', fontFamily: 'Lato_400Regular' },
  accessoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    backgroundColor: '#F4EFE6',
    borderTopWidth: 1,
    borderTopColor: '#DCD2C5',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  accentRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    width: '100%',
    marginTop: 10,
    paddingVertical: 6,
  },
  accentKey: {
    width: 46,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D7CEC1',
    backgroundColor: '#FBF8F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentKeyText: {
    fontSize: 22,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
  },
});
