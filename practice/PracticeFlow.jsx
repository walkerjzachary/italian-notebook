import React, { useEffect, useRef, useState } from 'react';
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
import { words } from '../words';
import { sentences } from '../sentences';
import { grammarNotes } from '../grammarNotes';
import {
  MAX_ADAPTIVE_SESSION_ITEMS,
  getReviewCounts,
  selectAdaptiveItems,
} from './reviewScheduler';
import { analyzeItalianMistake, getProgressiveMistakeHint } from './mistakeEngine';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const PRACTICE_WRITE_ACCESSORY_ID = 'practice-write-accent-accessory';
const SPEAKER = require('../assets/speaker.png');
const MODE_META = {
  words: {
    instruction: 'Learn words and their meanings.',
  },
  build: {
    instruction: 'Build sentences by tapping blocks.',
  },
  write: {
    instruction: 'Write sentences by typing the Italian translation.',
  },
};

const shuffle = array => {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const uniqueBy = (array, keyFn) => {
  const seen = new Set();
  return array.filter(item => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const normalize = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?]/g, '')
    .replace(/\s+/g, ' ');

const cleanSentenceTokens = sentence =>
  String(sentence || '')
    .replace(/[.!?,;:]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

const grammarForToken = token => {
  const normalizedToken = normalize(token);
  const match = Object.entries(grammarNotes).find(([key]) => normalize(key) === normalizedToken);
  return match ? { key: match[0], note: match[1] } : null;
};

export function PracticeFlow({
  initialMode = 'words',
  unlockedLevels = [],
  completedModules = [],
  reviewHistory = {},
  reviewHistoryHydrated = false,
  onReviewResult,
  onExit,
  speakItalian,
  speakWord,
  isAcceptableItalianAnswer,
  getAcceptedItalianAnswerNote,
  getWritingHint,
}) {
  const [mode] = useState(initialMode);
  const [stage, setStage] = useState('levels');
  const [level, setLevel] = useState(null);
  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [builderTiles, setBuilderTiles] = useState([]);
  const [builderAnswer, setBuilderAnswer] = useState([]);
  const [builderFeedback, setBuilderFeedback] = useState(null);
  const [activeGrammarNote, setActiveGrammarNote] = useState(null);
  const [writingInput, setWritingInput] = useState('');
  const [writingSelection, setWritingSelection] = useState({ start: 0, end: 0 });
  const [writingFeedback, setWritingFeedback] = useState(null);
  const [writingHint, setWritingHint] = useState(null);
  const [writingAttempts, setWritingAttempts] = useState(0);
  const [currentHadMistake, setCurrentHadMistake] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (stage !== 'session' || mode !== 'write') return undefined;

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 180);

    return () => clearTimeout(timer);
  }, [stage, mode, index, level]);

  const meta = MODE_META[mode] || MODE_META.words;
  const current = deck[index] || null;

  const currentWord = mode === 'words' ? current?.item : null;
  const currentSentence = mode !== 'words' ? current : null;
  const completedModuleSet = new Set(completedModules);
  const acceptedBuildVariantNote =
    builderFeedback === 'correct' && currentSentence && getAcceptedItalianAnswerNote
      ? getAcceptedItalianAnswerNote(
          builderAnswer.map(tile => tile.text).join(' '),
          currentSentence.italian
        )
      : null;
  const acceptedWriteVariantNote =
    writingFeedback === 'correct' && currentSentence && getAcceptedItalianAnswerNote
      ? getAcceptedItalianAnswerNote(writingInput, currentSentence.italian)
      : null;

  const eligiblePoolForLevel = selectedLevel => {
    const source = mode === 'words' ? words : sentences;
    return uniqueBy(
      source.filter(
        item => item.level === selectedLevel && completedModuleSet.has(item.category)
      ),
      item => `${normalize(item.italian)}|${normalize(item.english)}`
    );
  };

  const reviewCountsForLevel = selectedLevel =>
    getReviewCounts(eligiblePoolForLevel(selectedLevel), mode, reviewHistory);

  const prepareBuildSentence = sentence => {
    const tokens = cleanSentenceTokens(sentence?.italian);
    setBuilderTiles(
      shuffle(tokens.map((text, tileIndex) => ({ id: `${Date.now()}-${tileIndex}-${Math.random()}`, text })))
    );
    setBuilderAnswer([]);
    setBuilderFeedback(null);
    setActiveGrammarNote(null);
    setWritingHint(null);
    setWritingAttempts(0);
  };

  const resetWriteState = () => {
    setWritingInput('');
    setWritingSelection({ start: 0, end: 0 });
    setWritingFeedback(null);
    setWritingHint(null);
    setWritingAttempts(0);
  };

  const startLevel = selectedLevel => {
    const pool = eligiblePoolForLevel(selectedLevel);
    if (!reviewHistoryHydrated || !unlockedLevels.includes(selectedLevel) || pool.length === 0) return;

    const adaptiveItems = selectAdaptiveItems(
      pool,
      mode,
      reviewHistory,
      MAX_ADAPTIVE_SESSION_ITEMS
    );

    const nextDeck = mode === 'words'
      ? adaptiveItems.map((item, deckIndex) => ({
          item,
          direction: deckIndex % 2 === 0 ? 'it-en' : 'en-it',
        }))
      : adaptiveItems;

    setLevel(selectedLevel);
    setDeck(nextDeck);
    setIndex(0);
    setRevealed(false);
    setCurrentHadMistake(false);
    setStage('session');
    resetWriteState();

    if (mode === 'build' && nextDeck[0]) {
      prepareBuildSentence(nextDeck[0]);
    }
  };

  const advance = () => {
    if (deck.length === 0) return;
    const nextIndex = index + 1;

    if (nextIndex >= deck.length) {
      setStage('levels');
      setLevel(null);
      setDeck([]);
      setIndex(0);
      setRevealed(false);
      setCurrentHadMistake(false);
      setActiveGrammarNote(null);
      resetWriteState();
      return;
    }

    setIndex(nextIndex);
    setRevealed(false);
    setCurrentHadMistake(false);
    setActiveGrammarNote(null);
    resetWriteState();

    if (mode === 'build') {
      prepareBuildSentence(deck[nextIndex]);
    }
  };

  const back = () => {
    if (stage === 'session') {
      setStage('levels');
      setLevel(null);
      setDeck([]);
      setIndex(0);
      setCurrentHadMistake(false);
      setActiveGrammarNote(null);
      resetWriteState();
      return;
    }
    onExit?.();
  };

  const addBuilderTile = tile => {
    if (builderFeedback === 'correct') return;
    setBuilderTiles(prev => prev.filter(item => item.id !== tile.id));
    setBuilderAnswer(prev => [...prev, tile]);
    setBuilderFeedback(null);
  };

  const removeBuilderTile = tile => {
    if (builderFeedback === 'correct') return;
    setBuilderAnswer(prev => prev.filter(item => item.id !== tile.id));
    setBuilderTiles(prev => [...prev, tile]);
    setBuilderFeedback(null);
  };

  const showGrammar = tile => {
    const info = grammarForToken(tile.text);
    if (!info) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setActiveGrammarNote(info);
  };

  const checkBuild = () => {
    if (!currentSentence || builderAnswer.length === 0) return;
    const answer = builderAnswer.map(tile => tile.text).join(' ');
    const correct = isAcceptableItalianAnswer
      ? isAcceptableItalianAnswer(answer, currentSentence.italian)
      : normalize(answer) === normalize(currentSentence.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.(mode, currentSentence, 'correct', { source: 'practice' });
      }
      setBuilderFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(currentSentence.italian);
    } else {
      const nextAttempt = writingAttempts + 1;
      const buildMistake = analyzeItalianMistake(answer, currentSentence.italian);
      if (!currentHadMistake) {
        setCurrentHadMistake(true);
        onReviewResult?.(mode, currentSentence, 'incorrect', {
          source: 'practice',
          errorType: buildMistake?.type || 'build',
          userAnswer: answer,
          targetAnswer: currentSentence.italian,
          hint: getProgressiveMistakeHint(buildMistake, nextAttempt),
        });
      }
      setWritingAttempts(nextAttempt);
      setWritingHint(getProgressiveMistakeHint(buildMistake, nextAttempt));
      setBuilderFeedback('incorrect');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  };

  const insertAccent = accent => {
    const start = writingSelection?.start ?? writingInput.length;
    const end = writingSelection?.end ?? start;
    const nextValue = writingInput.slice(0, start) + accent + writingInput.slice(end);
    const nextCursor = start + accent.length;
    setWritingInput(nextValue);
    setWritingSelection({ start: nextCursor, end: nextCursor });
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const checkWrite = () => {
    if (!currentSentence || !writingInput.trim()) return;
    const correct = isAcceptableItalianAnswer
      ? isAcceptableItalianAnswer(writingInput, currentSentence.italian)
      : normalize(writingInput) === normalize(currentSentence.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.(mode, currentSentence, 'correct', { source: 'practice' });
      }
      setWritingFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(currentSentence.italian);
    } else {
      const nextAttempt = writingAttempts + 1;
      if (!currentHadMistake) {
        setCurrentHadMistake(true);
        const writeMistake = analyzeItalianMistake(writingInput, currentSentence.italian);
        onReviewResult?.(mode, currentSentence, 'incorrect', {
          source: 'practice',
          errorType: writeMistake?.type || 'writing',
          userAnswer: writingInput,
          targetAnswer: currentSentence.italian,
          hint: getProgressiveMistakeHint(writeMistake, nextAttempt),
        });
      }
      setWritingAttempts(nextAttempt);
      setWritingFeedback('incorrect');
      setWritingHint(
        getWritingHint
          ? getWritingHint(writingInput, currentSentence.italian, nextAttempt)
          : 'Compare the structure with the Italian you have learned and try again.'
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  };

  const rateWord = result => {
    if (!currentWord) return;
    onReviewResult?.(mode, currentWord, result, {
      source: 'practice',
      ...(result === 'incorrect'
        ? { errorType: 'vocabulary', targetAnswer: currentWord.italian }
        : {}),
    });
    advance();
  };

  const renderBackHeader = label => (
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
            {renderBackHeader('PRACTICE')}

            <Text style={styles.modeInstruction}>{meta.instruction}</Text>

            <Text style={styles.chooseLabel}>CHOOSE YOUR LEVEL</Text>
            <View style={styles.levelList}>
              {LEVELS.map(levelOption => {
                const counts = reviewCountsForLevel(levelOption);
                const hasData = counts.total > 0;
                const levelUnlocked = unlockedLevels.includes(levelOption);
                const enabled = reviewHistoryHydrated && hasData && levelUnlocked;
                return (
                  <TouchableOpacity
                    key={levelOption}
                    style={[styles.levelCard, !enabled && styles.levelCardLocked]}
                    activeOpacity={enabled ? 0.82 : 1}
                    disabled={!enabled}
                    onPress={() => startLevel(levelOption)}
                  >
                    <View style={[styles.levelBadge, !enabled && styles.levelBadgeLocked]}>
                      <Text style={[styles.levelBadgeText, !enabled && styles.levelBadgeTextLocked]}>
                        {levelOption}
                      </Text>
                    </View>
                    <View style={styles.levelTextWrap}>
                      <Text style={[styles.levelTitle, !enabled && styles.lockedText]}>
                        {levelOption === 'A1'
                          ? 'Beginner'
                          : levelOption === 'A2'
                            ? 'Elementary'
                            : levelOption === 'B1'
                              ? 'Intermediate'
                              : levelOption === 'B2'
                                ? 'Upper Intermediate'
                                : 'Advanced'}
                      </Text>
                      <Text style={[styles.levelSubtitle, !enabled && styles.lockedText]}>
                        {!reviewHistoryHydrated
                          ? 'Loading review history…'
                          : enabled
                            ? counts.due > 0
                              ? `${counts.due} due now · ${counts.newCount} new · ${counts.total} learned`
                              : `${counts.newCount} new · ${counts.total} learned`
                            : levelUnlocked && !hasData
                              ? `Complete a ${levelOption} lesson to add material`
                              : hasData
                                ? levelOption === 'A1'
                                  ? 'Complete Everyday Essentials to unlock'
                                  : 'Complete the previous course level to unlock'
                                : 'Coming later'}
                      </Text>
                    </View>
                    <Text style={enabled ? styles.levelChevron : styles.levelLockText}>
                      {enabled ? '›' : 'LOCKED'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (mode === 'words') {
    const direction = current?.direction || 'it-en';
    const front = direction === 'it-en' ? currentWord?.italian : currentWord?.english;
    const answer = direction === 'it-en' ? currentWord?.english : currentWord?.italian;

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderBackHeader(`WORDS · ${level}`)}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{index + 1} / {deck.length}</Text>
              <Text style={styles.sessionDirection}>
                {direction === 'it-en' ? 'ITALIAN → ENGLISH' : 'ENGLISH → ITALIAN'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.flashcard}
              activeOpacity={0.94}
              onPress={() => setRevealed(true)}
            >
              <Text style={styles.flashcardPrompt}>{front}</Text>

              {revealed ? (
                <>
                  {currentWord?.phonetic ? (
                    <Text style={styles.flashcardPhonetic}>{currentWord.phonetic}</Text>
                  ) : null}
                  <View style={styles.flashcardRule} />
                  <Text style={styles.flashcardAnswer}>{answer}</Text>
                  <TouchableOpacity
                    style={styles.listenButton}
                    onPress={() => speakWord?.(currentWord)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Image source={SPEAKER} style={styles.speakerIcon} resizeMode="contain" />
                    <Text style={styles.listenText}>LISTEN</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={styles.tapToReveal}>Tap to reveal</Text>
              )}
            </TouchableOpacity>

            {revealed ? (
              <View style={styles.ratingRow}>
                <TouchableOpacity
                  style={[styles.ratingButton, styles.ratingMissButton]}
                  onPress={() => rateWord('incorrect')}
                >
                  <Text style={styles.ratingMissText}>MISSED IT</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.ratingButton, styles.ratingKnowButton]}
                  onPress={() => rateWord('correct')}
                >
                  <Text style={styles.ratingKnowText}>KNEW IT</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={[styles.primaryButton, styles.primaryButtonMuted]} disabled>
                <Text style={styles.primaryButtonText}>TAP CARD TO REVEAL</Text>
              </TouchableOpacity>
            )}

            <Text style={styles.sessionFooter}>Adaptive review prioritizes due and difficult vocabulary.</Text>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (mode === 'build') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderBackHeader(`BUILD · ${level}`)}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{index + 1} / {deck.length}</Text>
              <Text style={styles.sessionDirection}>BUILD THE ITALIAN</Text>
            </View>

            <View style={styles.promptCard}>
              <Text style={styles.promptLabel}>ENGLISH</Text>
              <Text style={styles.promptText}>{currentSentence?.english}</Text>
            </View>

            <View style={styles.answerArea}>
              {builderAnswer.length === 0 ? (
                <Text style={styles.answerPlaceholder}>Tap words below to build the sentence</Text>
              ) : (
                <View style={styles.tileWrap}>
                  {builderAnswer.map(tile => {
                    const grammarInfo = grammarForToken(tile.text);
                    return (
                      <TouchableOpacity
                        key={tile.id}
                        style={[styles.tile, styles.answerTile]}
                        onPress={() => removeBuilderTile(tile)}
                        onLongPress={() => showGrammar(tile)}
                        delayLongPress={350}
                      >
                        <Text style={[styles.tileText, grammarInfo && styles.grammarTileText]}>
                          {tile.text}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.tileBank}>
              {builderTiles.map(tile => {
                const grammarInfo = grammarForToken(tile.text);
                return (
                  <TouchableOpacity
                    key={tile.id}
                    style={styles.tile}
                    onPress={() => addBuilderTile(tile)}
                    onLongPress={() => showGrammar(tile)}
                    delayLongPress={350}
                  >
                    <Text style={[styles.tileText, grammarInfo && styles.grammarTileText]}>
                      {tile.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={builderFeedback === 'correct' ? advance : checkBuild}
            >
              <Text style={styles.primaryButtonText}>
                {builderFeedback === 'correct' ? 'NEXT SENTENCE' : 'CHECK'}
              </Text>
            </TouchableOpacity>

            {builderFeedback === 'correct' ? (
              <>
                <Text style={styles.correctText}>Correct</Text>
                {acceptedBuildVariantNote ? (
                  <View style={styles.hintCard}>
                    <Text style={styles.hintLabel}>NATURAL ALTERNATIVE</Text>
                    <Text style={styles.hintText}>{acceptedBuildVariantNote}</Text>
                  </View>
                ) : null}
              </>
            ) : builderFeedback === 'incorrect' ? (
              <View style={styles.hintCard}>
                <Text style={styles.hintLabel}>TRY AGAIN</Text>
                <Text style={styles.hintText}>{writingHint || 'Change one part at a time and try again.'}</Text>
              </View>
            ) : null}

            {activeGrammarNote ? (
              <View style={styles.grammarCard}>
                <Text style={styles.grammarCardLabel}>{activeGrammarNote.key.toUpperCase()}</Text>
                <Text style={styles.grammarCardText}>{activeGrammarNote.note}</Text>
              </View>
            ) : (
              <Text style={styles.sessionFooter}>Adaptive review prioritizes due and difficult sentences. Long press underlined words for grammar info.</Text>
            )}
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <PinnedScrollView
            contentContainerStyle={styles.sessionScreen}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {renderBackHeader(`WRITE · ${level}`)}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{index + 1} / {deck.length}</Text>
              <Text style={styles.sessionDirection}>WRITE THE ITALIAN</Text>
            </View>

            <View style={styles.promptCard}>
              <Text style={styles.promptLabel}>ENGLISH</Text>
              <Text style={styles.promptText}>{currentSentence?.english}</Text>
            </View>

            <TextInput
              ref={inputRef}
              style={styles.writeInput}
              value={writingInput}
              selection={writingSelection}
              onChangeText={text => {
                setWritingInput(text);
                if (writingFeedback !== 'correct') {
                  setWritingFeedback(null);
                }
              }}
              onSelectionChange={event => setWritingSelection(event.nativeEvent.selection)}
              placeholder="Write the sentence in Italian…"
              placeholderTextColor="#AAA095"
              autoCapitalize="sentences"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              textContentType="none"
              multiline
              autoFocus
              inputAccessoryViewID={
                Platform.OS === 'ios' ? PRACTICE_WRITE_ACCESSORY_ID : undefined
              }
            />

            {Platform.OS === 'ios' ? (
              <InputAccessoryView nativeID={PRACTICE_WRITE_ACCESSORY_ID}>
                <View style={styles.accessoryRow}>
                  {ACCENTS.map(accent => (
                    <TouchableOpacity
                      key={accent}
                      style={styles.accentKey}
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
                    onPress={() => insertAccent(accent)}
                  >
                    <Text style={styles.accentKeyText}>{accent}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={writingFeedback === 'correct' ? advance : checkWrite}
            >
              <Text style={styles.primaryButtonText}>
                {writingFeedback === 'correct' ? 'NEXT SENTENCE' : 'CHECK'}
              </Text>
            </TouchableOpacity>

            {writingFeedback === 'correct' ? (
              <>
                <Text style={styles.correctText}>Correct</Text>
                {acceptedWriteVariantNote ? (
                  <View style={styles.hintCard}>
                    <Text style={styles.hintLabel}>NATURAL ALTERNATIVE</Text>
                    <Text style={styles.hintText}>{acceptedWriteVariantNote}</Text>
                  </View>
                ) : null}
              </>
            ) : writingFeedback === 'incorrect' ? (
              <View style={styles.hintCard}>
                <Text style={styles.hintLabel}>TRY AGAIN</Text>
                <Text style={styles.hintText}>{writingHint}</Text>
              </View>
            ) : null}

            <Text style={styles.sessionFooter}>Adaptive review prioritizes due and difficult writing prompts.</Text>
          </PinnedScrollView>

        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    flex: 1,
    backgroundColor: '#E8E2D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#F4EFE6',
  },
  levelScreen: {
    paddingHorizontal: 22,
    paddingTop: 58,
    paddingBottom: 42,
  },
  sessionScreen: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 58,
    paddingBottom: 42,
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 38,
  },
  backButton: {
    width: 42,
    height: 42,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  backGlyph: {
    fontSize: 42,
    lineHeight: 42,
    fontFamily: 'Lato_400Regular',
    color: '#2B2B2B',
  },
  topBarLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    letterSpacing: 1.2,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
  },
  topBarSpacer: { width: 42 },
  modeInstruction: {
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 25,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
    paddingHorizontal: 18,
    marginBottom: 34,
  },
  chooseLabel: {
    fontSize: 12,
    letterSpacing: 1.4,
    fontFamily: 'Lato_700Bold',
    color: '#2B2B2B',
    marginBottom: 12,
  },
  levelList: { gap: 12 },
  levelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 92,
    backgroundColor: '#F8F4EC',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDD3C6',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  levelCardLocked: { opacity: 0.52 },
  levelBadge: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  levelBadgeLocked: { backgroundColor: '#D8D1C6' },
  levelBadgeText: {
    fontSize: 22,
    color: '#F4EFE6',
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  levelBadgeTextLocked: { color: '#8F877D' },
  levelTextWrap: { flex: 1 },
  levelTitle: {
    fontSize: 19,
    color: '#2B2B2B',
    fontFamily: 'Lato_700Bold',
    marginBottom: 4,
  },
  levelSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: '#847C72',
    fontFamily: 'Lato_400Regular',
  },
  lockedText: { color: '#9B948A' },
  levelChevron: {
    fontSize: 30,
    color: '#7C8F73',
    marginLeft: 8,
    fontFamily: 'Lato_400Regular',
  },
  levelLockText: {
    fontSize: 9,
    letterSpacing: 0.8,
    color: '#9B948A',
    fontFamily: 'Lato_700Bold',
    marginLeft: 8,
  },
  sessionProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  sessionProgress: {
    fontSize: 13,
    color: '#7C8F73',
    fontFamily: 'Lato_700Bold',
  },
  sessionDirection: {
    fontSize: 11,
    letterSpacing: 1,
    color: '#90877D',
    fontFamily: 'Lato_700Bold',
  },
  flashcard: {
    minHeight: 430,
    backgroundColor: '#FBF8F2',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#DDD3C6',
    paddingHorizontal: 26,
    paddingVertical: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  flashcardPrompt: {
    fontSize: 35,
    lineHeight: 44,
    textAlign: 'center',
    color: '#2B2B2B',
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
  },
  flashcardPhonetic: {
    marginTop: 14,
    fontSize: 16,
    color: '#938A80',
    fontFamily: 'Lato_400Regular',
  },
  flashcardRule: {
    width: 70,
    height: 1,
    backgroundColor: '#D9D0C4',
    marginVertical: 24,
  },
  flashcardAnswer: {
    fontSize: 22,
    lineHeight: 30,
    textAlign: 'center',
    color: '#274B3A',
    fontFamily: 'Lato_700Bold',
  },
  tapToReveal: {
    position: 'absolute',
    bottom: 28,
    fontSize: 12,
    color: '#9A9187',
    letterSpacing: 0.8,
    fontFamily: 'Lato_700Bold',
  },
  listenButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 28,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  speakerIcon: { width: 19, height: 19, tintColor: '#274B3A' },
  listenText: {
    fontSize: 11,
    letterSpacing: 1.1,
    color: '#274B3A',
    fontFamily: 'Lato_700Bold',
  },
  promptCard: {
    backgroundColor: '#FBF8F2',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DDD3C6',
    paddingHorizontal: 20,
    paddingVertical: 24,
    marginBottom: 18,
  },
  promptLabel: {
    fontSize: 11,
    letterSpacing: 1.2,
    color: '#7C8F73',
    fontFamily: 'Lato_700Bold',
    marginBottom: 10,
  },
  promptText: {
    fontSize: 24,
    lineHeight: 33,
    color: '#2B2B2B',
    fontFamily: 'PlayfairDisplay_400Regular',
  },
  answerArea: {
    minHeight: 106,
    backgroundColor: '#EFE8DD',
    borderRadius: 18,
    padding: 13,
    justifyContent: 'center',
    marginBottom: 14,
  },
  answerPlaceholder: {
    textAlign: 'center',
    fontSize: 14,
    color: '#9A9187',
    fontFamily: 'Lato_400Regular',
  },
  tileWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tileBank: {
    minHeight: 120,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignContent: 'flex-start',
    gap: 8,
    marginBottom: 18,
  },
  tile: {
    backgroundColor: '#FBF8F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D8CFC2',
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  answerTile: { backgroundColor: '#F8F3E9' },
  tileText: {
    fontSize: 17,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
  },
  grammarTileText: {
    fontStyle: 'italic',
    textDecorationLine: 'underline',
  },
  primaryButton: {
    minHeight: 58,
    borderRadius: 29,
    backgroundColor: '#274B3A',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  primaryButtonMuted: { opacity: 0.38 },
  ratingRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 18,
  },
  ratingButton: {
    flex: 1,
    minHeight: 54,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  ratingMissButton: {
    backgroundColor: '#F8F4EC',
    borderColor: '#C9BCAF',
  },
  ratingKnowButton: {
    backgroundColor: '#274B3A',
    borderColor: '#274B3A',
  },
  ratingMissText: {
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: 'Lato_700Bold',
    color: '#6E6258',
  },
  ratingKnowText: {
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: 'Lato_700Bold',
    color: '#F4EFE6',
  },
  primaryButtonText: {
    fontSize: 15,
    letterSpacing: 1.2,
    color: '#FFFFFF',
    fontFamily: 'Lato_700Bold',
  },
  correctText: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 15,
    color: '#557765',
    fontFamily: 'Lato_700Bold',
  },
  incorrectText: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#B65345',
    fontFamily: 'Lato_400Regular',
  },
  grammarCard: {
    marginTop: 14,
    backgroundColor: '#E9E4D9',
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  grammarCardLabel: {
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#7C8F73',
    fontFamily: 'Lato_700Bold',
    marginBottom: 5,
  },
  grammarCardText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5F584F',
    fontFamily: 'Lato_400Regular',
  },
  writeInput: {
    minHeight: 150,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D8CFC2',
    backgroundColor: '#FBF8F2',
    paddingHorizontal: 17,
    paddingVertical: 16,
    fontSize: 19,
    lineHeight: 27,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  hintCard: {
    marginTop: 14,
    backgroundColor: '#EEE8DD',
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  hintLabel: {
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#B65345',
    fontFamily: 'Lato_700Bold',
    marginBottom: 6,
  },
  hintText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5F584F',
    fontFamily: 'Lato_400Regular',
  },
  sessionFooter: {
    marginTop: 16,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    color: '#9A9187',
    fontFamily: 'Lato_400Regular',
  },
  accentRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    width: '100%',
    marginTop: 10,
    paddingVertical: 6,
  },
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
