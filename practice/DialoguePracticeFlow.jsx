import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackButton, PinnedScrollView } from './ScreenChrome';
import {
  Image,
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
import { dialogues } from './dialogues';
import {
  MAX_ADAPTIVE_SESSION_ITEMS,
  getReviewCounts,
  selectAdaptiveItems,
} from './reviewScheduler';
import { analyzeItalianMistake, getProgressiveMistakeHint } from './mistakeEngine';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const ACCESSORY_ID = 'dialogue-practice-accent-accessory';
const SPEAKER = require('../assets/speaker.png');

const normalize = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?“”\"]/g, '')
    .replace(/\s+/g, ' ');

const shuffle = array => {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export function DialoguePracticeFlow({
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
  const [selectedOption, setSelectedOption] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [input, setInput] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [attempts, setAttempts] = useState(0);
  const [hint, setHint] = useState(null);
  const [currentHadMistake, setCurrentHadMistake] = useState(false);
  const inputRef = useRef(null);

  const current = deck[index] || null;
  const completedSet = new Set(completedModules);
  const choiceOptions = useMemo(
    () => (current?.mode === 'choice' ? shuffle(current.options || []) : []),
    [current]
  );

  const eligiblePoolForLevel = selectedLevel =>
    dialogues.filter(
      item => item.level === selectedLevel && completedSet.has(item.category)
    );

  const reviewCountsForLevel = selectedLevel =>
    getReviewCounts(eligiblePoolForLevel(selectedLevel), 'dialogue', reviewHistory);

  const resetAnswer = () => {
    setSelectedOption(null);
    setFeedback(null);
    setInput('');
    setSelection({ start: 0, end: 0 });
    setAttempts(0);
    setHint(null);
    setCurrentHadMistake(false);
  };

  useEffect(() => {
    if (stage !== 'session' || current?.mode !== 'write') return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), 180);
    return () => clearTimeout(timer);
  }, [stage, index, current?.mode]);

  const startLevel = selectedLevel => {
    const pool = eligiblePoolForLevel(selectedLevel);
    if (!reviewHistoryHydrated || !unlockedLevels.includes(selectedLevel) || !pool.length) return;

    const nextDeck = selectAdaptiveItems(
      pool,
      'dialogue',
      reviewHistory,
      MAX_ADAPTIVE_SESSION_ITEMS
    );

    if (!nextDeck.length) return;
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

  const markIncorrect = (errorType, metadata = {}) => {
    if (currentHadMistake) return;
    setCurrentHadMistake(true);
    onReviewResult?.('dialogue', current, 'incorrect', {
      source: 'dialogue-practice',
      errorType,
      ...metadata,
    });
  };

  const chooseOption = option => {
    if (!current || feedback === 'correct') return;
    const correct = normalize(option) === normalize(current.answer);
    setSelectedOption(option);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('dialogue', current, 'correct', {
          source: 'dialogue-practice',
        });
      }
      setFeedback('correct');
      setHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(current.answer);
      return;
    }

    markIncorrect('conversation-choice', { userAnswer: option, targetAnswer: current.answer || '' });
    setFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const checkWrite = () => {
    if (!current || !input.trim()) return;
    const answers = Array.isArray(current.answers) ? current.answers : [];
    const correct = answers.some(answer =>
      isAcceptableItalianAnswer
        ? isAcceptableItalianAnswer(input, answer)
        : normalize(input) === normalize(answer)
    );

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('dialogue', current, 'correct', {
          source: 'dialogue-practice',
        });
      }
      setFeedback('correct');
      setHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(answers[0]);
      return;
    }

    const nextAttempt = attempts + 1;
    const dialogueMistake = analyzeItalianMistake(input, answers[0] || '');
    markIncorrect(dialogueMistake?.type || 'conversation-production', {
      userAnswer: input,
      targetAnswer: answers[0] || '',
      hint: getProgressiveMistakeHint(dialogueMistake, nextAttempt),
    });
    setAttempts(nextAttempt);
    setFeedback('incorrect');
    setHint(
      getWritingHint
        ? getWritingHint(input, answers[0] || '', nextAttempt)
        : nextAttempt >= 2
          ? 'Keep the meaning in the cue, but use the wording you learned in this course.'
          : 'Use the conversational phrase you learned for this situation.'
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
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

  const renderTopBar = label => (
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

  const renderConversation = () => (
    <View style={styles.dialogueCard}>
      {(current?.turns || []).map((turn, turnIndex) => (
        <View key={`${turn.speaker}-${turnIndex}`} style={styles.turnRow}>
          <View style={styles.speakerBadge}>
            <Text style={styles.speakerBadgeText}>{turn.speaker}</Text>
          </View>
          <View style={styles.turnBubble}>
            <Text style={styles.turnText}>{turn.italian}</Text>
            <TouchableOpacity
              style={styles.turnListenButton}
              onPress={() => speakItalian?.(turn.italian)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Image source={SPEAKER} style={styles.turnSpeakerIcon} resizeMode="contain" />
            </TouchableOpacity>
          </View>
        </View>
      ))}
      <View style={styles.turnRow}>
        <View style={[styles.speakerBadge, styles.yourBadge]}>
          <Text style={[styles.speakerBadgeText, styles.yourBadgeText]}>YOU</Text>
        </View>
        <View style={[styles.turnBubble, styles.yourTurnBubble]}>
          <Text style={styles.yourTurnPlaceholder}>Your reply…</Text>
        </View>
      </View>
    </View>
  );

  if (stage === 'levels') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.levelScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar('DIALOGUES')}
            <Text style={styles.modeInstruction}>
              Respond inside short conversations using language you have already learned.
            </Text>
            <Text style={styles.chooseLabel}>CHOOSE YOUR LEVEL</Text>
            <View style={styles.levelList}>
              {LEVELS.map(option => {
                const unlocked = unlockedLevels.includes(option);
                const counts = reviewCountsForLevel(option);
                const available = unlocked && counts.total > 0;
                const subtitle = !unlocked
                  ? 'Locked'
                  : counts.total === 0
                    ? 'Complete more lessons to unlock dialogues'
                    : counts.due > 0
                      ? `${counts.due} due · ${counts.newCount} new`
                      : counts.newCount > 0
                        ? `${counts.newCount} new dialogues`
                        : `${counts.total} dialogues learned`;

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
                      <Text style={[styles.levelTitle, !available && styles.lockedText]}>{option} Dialogues</Text>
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

  const target = current?.mode === 'choice' ? current?.answer : current?.answers?.[0];

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <PinnedScrollView
            contentContainerStyle={styles.sessionScreen}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {renderTopBar(`DIALOGUES · ${level}`)}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{index + 1} / {deck.length}</Text>
              <Text style={styles.sessionDirection}>
                {current?.mode === 'choice' ? 'CHOOSE THE REPLY' : 'WRITE THE REPLY'}
              </Text>
            </View>

            {renderConversation()}

            <View style={styles.cueCard}>
              <Text style={styles.cueLabel}>WHAT TO SAY</Text>
              <Text style={styles.cueText}>{current?.cue}</Text>
            </View>

            {current?.mode === 'choice' ? (
              <View style={styles.choiceList}>
                {choiceOptions.map(option => {
                  const isSelected = selectedOption === option;
                  const isCorrect = normalize(option) === normalize(current?.answer);
                  const showCorrect = feedback === 'correct' && isCorrect;
                  const showIncorrect = feedback === 'incorrect' && isSelected && !isCorrect;
                  return (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.choiceButton,
                        showCorrect && styles.choiceButtonCorrect,
                        showIncorrect && styles.choiceButtonIncorrect,
                      ]}
                      disabled={feedback === 'correct'}
                      onPress={() => chooseOption(option)}
                    >
                      <Text style={[
                        styles.choiceText,
                        showCorrect && styles.choiceTextCorrect,
                        showIncorrect && styles.choiceTextIncorrect,
                      ]}>
                        {option}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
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
                placeholder="Write your reply in Italian…"
                placeholderTextColor="#AAA095"
                autoCapitalize="sentences"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                textContentType="none"
                multiline
                inputAccessoryViewID={Platform.OS === 'ios' ? ACCESSORY_ID : undefined}
              />
            )}

            {feedback === 'incorrect' ? (
              <View style={styles.feedbackCard}>
                <Text style={styles.feedbackLabel}>TRY AGAIN</Text>
                <Text style={styles.feedbackText}>
                  {current?.mode === 'choice'
                    ? 'That reply does not match the conversational intent. Read the exchange again.'
                    : hint}
                </Text>
              </View>
            ) : null}

            {feedback === 'correct' ? (
              <View style={styles.correctCard}>
                <Text style={styles.correctLabel}>NATURAL REPLY</Text>
                <Text style={styles.correctItalian}>{target}</Text>
                {current?.answerEnglish ? (
                  <Text style={styles.correctEnglish}>{current.answerEnglish}</Text>
                ) : null}
              </View>
            ) : null}

            {current?.mode === 'write' ? (
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={feedback === 'correct' ? advance : checkWrite}
              >
                <Text style={styles.primaryButtonText}>{feedback === 'correct' ? 'NEXT' : 'CHECK'}</Text>
              </TouchableOpacity>
            ) : feedback === 'correct' ? (
              <TouchableOpacity style={styles.primaryButton} onPress={advance}>
                <Text style={styles.primaryButtonText}>NEXT</Text>
              </TouchableOpacity>
            ) : null}
          </PinnedScrollView>

          {current?.mode === 'write' ? (
            Platform.OS === 'ios' ? (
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
            ) : (
              <View style={styles.accentRow}>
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
            )
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: { flex: 1, backgroundColor: '#E8E2D5', alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: '#F4EFE6', width: '100%', maxWidth: 440 },
  levelScreen: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 40 },
  sessionScreen: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 80 },
  topBar: { width: '100%', minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
  backGlyph: { fontSize: 36, lineHeight: 38, color: '#274B3A', fontFamily: 'Lato_400Regular' },
  topBarLabel: { flex: 1, textAlign: 'center', fontSize: 12, letterSpacing: 1.2, color: '#6C675F', fontFamily: 'Lato_700Bold' },
  topBarSpacer: { width: 40 },
  modeInstruction: { fontSize: 17, lineHeight: 25, color: '#3D3A35', fontFamily: 'Lato_400Regular', marginBottom: 24 },
  chooseLabel: { fontSize: 10, letterSpacing: 1.2, color: '#827B72', fontFamily: 'Lato_700Bold', marginBottom: 10 },
  levelList: { gap: 10 },
  levelCard: { minHeight: 80, borderRadius: 16, borderWidth: 1, borderColor: '#DDD3C6', backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center' },
  levelCardLocked: { opacity: 0.56, backgroundColor: '#F7F3ED' },
  levelBadge: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  levelBadgeLocked: { backgroundColor: '#D1CBC2' },
  levelBadgeText: { color: '#FFFFFF', fontSize: 16, fontFamily: 'PlayfairDisplay_700Bold' },
  levelBadgeTextLocked: { color: '#7F786F' },
  levelTextWrap: { flex: 1 },
  levelTitle: { fontSize: 16, lineHeight: 21, color: '#2B2B2B', fontFamily: 'Lato_700Bold' },
  levelSubtitle: { marginTop: 2, fontSize: 11, lineHeight: 15, color: '#817A71', fontFamily: 'Lato_400Regular' },
  lockedText: { color: '#8D867D' },
  levelChevron: { fontSize: 26, color: '#274B3A', fontFamily: 'Lato_400Regular' },
  levelLockText: { fontSize: 9, letterSpacing: 0.8, color: '#9A9288', fontFamily: 'Lato_700Bold' },
  sessionProgressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sessionProgress: { fontSize: 12, color: '#777067', fontFamily: 'Lato_700Bold' },
  sessionDirection: { fontSize: 9, letterSpacing: 1, color: '#6D786C', fontFamily: 'Lato_700Bold' },
  dialogueCard: { borderRadius: 18, borderWidth: 1, borderColor: '#DDD4C8', backgroundColor: '#FFFDF9', padding: 14, marginBottom: 12 },
  turnRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  speakerBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#E4EAE1', alignItems: 'center', justifyContent: 'center', marginRight: 9, marginTop: 2 },
  speakerBadgeText: { fontSize: 10, color: '#274B3A', fontFamily: 'Lato_700Bold' },
  yourBadge: { backgroundColor: '#274B3A' },
  yourBadgeText: { color: '#FFFFFF', fontSize: 8, fontFamily: 'Lato_700Bold' },
  turnBubble: { flex: 1, minHeight: 44, borderRadius: 13, backgroundColor: '#F1EEE8', paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' },
  yourTurnBubble: { backgroundColor: '#EEF3ED', borderWidth: 1, borderColor: '#D1DBCE' },
  turnText: { flex: 1, fontSize: 16, lineHeight: 23, color: '#30312E', fontFamily: 'Lato_400Regular' },
  yourTurnPlaceholder: { fontSize: 14, lineHeight: 20, color: '#879084', fontFamily: 'Lato_400Regular', fontStyle: 'italic' },
  turnListenButton: { width: 30, height: 30, marginLeft: 6, alignItems: 'center', justifyContent: 'center' },
  turnSpeakerIcon: { width: 19, height: 19, tintColor: '#637260' },
  cueCard: { borderRadius: 13, backgroundColor: '#ECE7DE', paddingHorizontal: 13, paddingVertical: 11, marginBottom: 13 },
  cueLabel: { fontSize: 9, letterSpacing: 1, color: '#857D72', fontFamily: 'Lato_700Bold', marginBottom: 4 },
  cueText: { fontSize: 14, lineHeight: 20, color: '#48443F', fontFamily: 'Lato_400Regular' },
  choiceList: { gap: 9, marginBottom: 8 },
  choiceButton: { borderRadius: 13, borderWidth: 1, borderColor: '#D8CEC1', backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 12 },
  choiceButtonCorrect: { borderColor: '#9FB59A', backgroundColor: '#EEF4EB' },
  choiceButtonIncorrect: { borderColor: '#D7A9A1', backgroundColor: '#F8ECE9' },
  choiceText: { fontSize: 14, lineHeight: 20, color: '#34322F', fontFamily: 'Lato_400Regular' },
  choiceTextCorrect: { color: '#365A34' },
  choiceTextIncorrect: { color: '#8D5148' },
  writeInput: { minHeight: 94, borderRadius: 14, borderWidth: 1, borderColor: '#D5CABE', backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, lineHeight: 23, color: '#2B2B2B', fontFamily: 'Lato_400Regular', textAlignVertical: 'top', marginBottom: 10 },
  feedbackCard: { borderRadius: 12, backgroundColor: '#F5E9E6', borderWidth: 1, borderColor: '#E4C8C2', paddingHorizontal: 12, paddingVertical: 10, marginTop: 3, marginBottom: 10 },
  feedbackLabel: { fontSize: 9, letterSpacing: 1, color: '#9A6256', fontFamily: 'Lato_700Bold', marginBottom: 4 },
  feedbackText: { fontSize: 13, lineHeight: 19, color: '#6C514A', fontFamily: 'Lato_400Regular' },
  correctCard: { borderRadius: 13, backgroundColor: '#EAF1E7', borderWidth: 1, borderColor: '#C7D5C3', paddingHorizontal: 13, paddingVertical: 11, marginTop: 3, marginBottom: 10 },
  correctLabel: { fontSize: 9, letterSpacing: 1, color: '#61765E', fontFamily: 'Lato_700Bold', marginBottom: 5 },
  correctItalian: { fontSize: 16, lineHeight: 23, color: '#304A2E', fontFamily: 'PlayfairDisplay_600SemiBold' },
  correctEnglish: { marginTop: 4, fontSize: 12, lineHeight: 17, color: '#687066', fontFamily: 'Lato_400Regular' },
  primaryButton: { width: '100%', minHeight: 50, borderRadius: 14, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center', marginTop: 5 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, letterSpacing: 1, fontFamily: 'Lato_700Bold' },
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
