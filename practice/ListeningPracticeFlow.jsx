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
import { sentences } from '../sentences';
import {
  getReviewCounts,
  selectAdaptiveItems,
} from './reviewScheduler';
import { analyzeItalianMistake, getProgressiveMistakeHint } from './mistakeEngine';

const LEVELS = ['A1', 'A2', 'B1', 'B2'];
const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const LISTENING_ACCESSORY_ID = 'listening-dictation-accent-accessory';
const SPEAKER = require('../assets/speaker.png');
const MAX_LISTENING_SESSION_ITEMS = 12;

const normalize = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?]/g, '')
    .replace(/\s+/g, ' ');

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

const sentenceKey = item =>
  `${item?.level || ''}|${normalize(item?.category)}|${normalize(item?.italian)}|${normalize(item?.english)}`;

const cleanSentenceTokens = sentence =>
  String(sentence || '')
    .replace(/[.!?,;:]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

const buildChoiceOptions = (item, pool) => {
  const correct = item?.english;
  if (!correct) return [];

  const distractors = uniqueBy(
    pool.filter(candidate => sentenceKey(candidate) !== sentenceKey(item)),
    candidate => normalize(candidate.english)
  )
    .map(candidate => candidate.english)
    .filter(Boolean);

  return shuffle([correct, ...shuffle(distractors).slice(0, 3)]);
};

const interleaveAudioDeck = groups => {
  const queues = {
    listen: [...(groups.listen || [])],
    listenBuild: [...(groups.listenBuild || [])],
    dictation: [...(groups.dictation || [])],
  };
  const result = [];
  let lastActivity = null;

  while (queues.listen.length || queues.listenBuild.length || queues.dictation.length) {
    const available = ['listen', 'listenBuild', 'dictation'].filter(
      activity => queues[activity].length
    );
    if (!available.length) break;

    for (let i = available.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }

    if (available.length > 1 && available[0] === lastActivity) {
      const swapIndex = available.findIndex(activity => activity !== lastActivity);
      if (swapIndex > 0) {
        [available[0], available[swapIndex]] = [available[swapIndex], available[0]];
      }
    }

    const activity = available[0];
    const item = queues[activity].shift();
    result.push({ activity, item });
    lastActivity = activity;
  }

  return result.slice(0, MAX_LISTENING_SESSION_ITEMS);
};

export function ListeningPracticeFlow({
  unlockedLevels = [],
  completedModules = [],
  reviewHistory = {},
  reviewHistoryHydrated = false,
  onReviewResult,
  onExit,
  speakItalian,
  speakItalianSlow,
}) {
  const [stage, setStage] = useState('levels');
  const [level, setLevel] = useState(null);
  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [choiceOptions, setChoiceOptions] = useState([]);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [choiceFeedback, setChoiceFeedback] = useState(null);
  const [audioBuildTiles, setAudioBuildTiles] = useState([]);
  const [audioBuildAnswer, setAudioBuildAnswer] = useState([]);
  const [audioBuildFeedback, setAudioBuildFeedback] = useState(null);
  const [input, setInput] = useState('');
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [dictationFeedback, setDictationFeedback] = useState(null);
  const [dictationAttempts, setDictationAttempts] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [currentHadMistake, setCurrentHadMistake] = useState(false);
  const inputRef = useRef(null);

  const current = deck[index] || null;
  const currentItem = current?.item || null;
  const currentActivity = current?.activity || null;

  const eligiblePoolForLevel = selectedLevel => {
    const completedSet = new Set(completedModules);
    return uniqueBy(
      sentences.filter(
        item => item.level === selectedLevel && completedSet.has(item.category)
      ),
      item => sentenceKey(item)
    );
  };

  const reviewCountsForLevel = selectedLevel => {
    const pool = eligiblePoolForLevel(selectedLevel);
    const listening = getReviewCounts(pool, 'listen', reviewHistory);
    const listenBuild = getReviewCounts(pool, 'listenBuild', reviewHistory);
    const dictation = getReviewCounts(pool, 'dictation', reviewHistory);
    return {
      total: pool.length,
      due: listening.due + listenBuild.due + dictation.due,
      newCount: listening.newCount + listenBuild.newCount + dictation.newCount,
    };
  };

  const resetQuestionState = () => {
    setSelectedChoice(null);
    setChoiceFeedback(null);
    setAudioBuildTiles([]);
    setAudioBuildAnswer([]);
    setAudioBuildFeedback(null);
    setInput('');
    setSelection({ start: 0, end: 0 });
    setDictationFeedback(null);
    setDictationAttempts(0);
    setShowTranscript(false);
    setCurrentHadMistake(false);
  };

  const startLevel = selectedLevel => {
    const pool = eligiblePoolForLevel(selectedLevel);
    if (!reviewHistoryHydrated || !unlockedLevels.includes(selectedLevel) || !pool.length) return;

    const perSkillTarget = Math.ceil(MAX_LISTENING_SESSION_ITEMS / 3);
    const usedSentenceKeys = new Set();

    const selectSkillItems = activity => {
      const freshPool = pool.filter(item => !usedSentenceKeys.has(sentenceKey(item)));
      let selected = selectAdaptiveItems(freshPool, activity, reviewHistory, perSkillTarget);

      if (selected.length < perSkillTarget) {
        const selectedKeys = new Set(selected.map(sentenceKey));
        const fallback = selectAdaptiveItems(pool, activity, reviewHistory, perSkillTarget).filter(
          item => !selectedKeys.has(sentenceKey(item))
        );
        selected = [...selected, ...fallback].slice(0, perSkillTarget);
      }

      selected.forEach(item => usedSentenceKeys.add(sentenceKey(item)));
      return selected;
    };

    const listeningItems = selectSkillItems('listen');
    const listenBuildItems = selectSkillItems('listenBuild');
    const dictationItems = selectSkillItems('dictation');

    const nextDeck = interleaveAudioDeck({
      listen: listeningItems,
      listenBuild: listenBuildItems,
      dictation: dictationItems,
    }).map(entry =>
      entry.activity === 'listen'
        ? { ...entry, options: buildChoiceOptions(entry.item, pool) }
        : entry
    );

    if (!nextDeck.length) return;

    setLevel(selectedLevel);
    setDeck(nextDeck);
    setIndex(0);
    resetQuestionState();
    setStage('session');
  };

  useEffect(() => {
    if (stage !== 'session' || !currentItem) return undefined;

    resetQuestionState();
    setChoiceOptions(current?.options || []);

    if (currentActivity === 'listenBuild') {
      const tokens = cleanSentenceTokens(currentItem.italian);
      setAudioBuildTiles(
        shuffle(
          tokens.map((text, tileIndex) => ({
            id: `${Date.now()}-${tileIndex}-${Math.random()}`,
            text,
          }))
        )
      );
    }

    const playTimer = setTimeout(() => {
      speakItalian?.(currentItem.italian);
    }, 180);

    let focusTimer;
    if (currentActivity === 'dictation') {
      focusTimer = setTimeout(() => inputRef.current?.focus(), 750);
    }

    return () => {
      clearTimeout(playTimer);
      if (focusTimer) clearTimeout(focusTimer);
    };
  }, [stage, index]);

  const back = () => {
    if (stage === 'session') {
      setStage('levels');
      setLevel(null);
      setDeck([]);
      setIndex(0);
      resetQuestionState();
      return;
    }
    onExit?.();
  };

  const advance = () => {
    if (index + 1 >= deck.length) {
      setStage('complete');
      return;
    }
    setIndex(previous => previous + 1);
  };

  const chooseMeaning = option => {
    if (!currentItem || choiceFeedback === 'correct') return;
    const correct = normalize(option) === normalize(currentItem.english);
    setSelectedChoice(option);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('listen', currentItem, 'correct', {
          source: 'listening-practice',
        });
      }
      setChoiceFeedback('correct');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return;
    }

    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      onReviewResult?.('listen', currentItem, 'incorrect', {
        source: 'listening-practice',
        errorType: 'listening-meaning',
        userAnswer: option,
        targetAnswer: currentItem.english || '',
      });
    }
    setChoiceFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const addAudioBuildTile = tile => {
    if (audioBuildFeedback === 'correct') return;
    setAudioBuildTiles(previous => previous.filter(item => item.id !== tile.id));
    setAudioBuildAnswer(previous => [...previous, tile]);
    setAudioBuildFeedback(null);
  };

  const removeAudioBuildTile = tile => {
    if (audioBuildFeedback === 'correct') return;
    setAudioBuildAnswer(previous => previous.filter(item => item.id !== tile.id));
    setAudioBuildTiles(previous => [...previous, tile]);
    setAudioBuildFeedback(null);
  };

  const checkAudioBuild = () => {
    if (!currentItem || !audioBuildAnswer.length) return;
    const answer = audioBuildAnswer.map(tile => tile.text).join(' ');
    const correct = normalize(answer) === normalize(currentItem.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('listenBuild', currentItem, 'correct', {
          source: 'listening-practice',
        });
      }
      setAudioBuildFeedback('correct');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return;
    }

    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      const listeningBuildMistake = analyzeItalianMistake(answer, currentItem.italian);
      onReviewResult?.('listenBuild', currentItem, 'incorrect', {
        source: 'listening-practice',
        errorType: listeningBuildMistake?.type || 'listening-word-order',
        userAnswer: answer,
        targetAnswer: currentItem.italian,
        hint: getProgressiveMistakeHint(listeningBuildMistake, 1),
      });
    }
    setAudioBuildFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const checkDictation = () => {
    if (!currentItem || !input.trim() || showTranscript) return;
    const correct = normalize(input) === normalize(currentItem.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('dictation', currentItem, 'correct', {
          source: 'listening-practice',
        });
      }
      setDictationFeedback('correct');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return;
    }

    const nextAttempt = dictationAttempts + 1;
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      const dictationMistake = analyzeItalianMistake(input, currentItem.italian);
      onReviewResult?.('dictation', currentItem, 'incorrect', {
        source: 'listening-practice',
        errorType: dictationMistake?.type || 'dictation',
        userAnswer: input,
        targetAnswer: currentItem.italian,
        hint: getProgressiveMistakeHint(dictationMistake, nextAttempt),
      });
    }
    setDictationAttempts(nextAttempt);
    setDictationFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const revealDictation = () => {
    if (!currentItem) return;
    setShowTranscript(true);
    setDictationFeedback('revealed');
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

  const renderAudioControls = () => (
    <View style={styles.audioPanel}>
      <TouchableOpacity
        style={styles.playButton}
        onPress={() => speakItalian?.(currentItem?.italian)}
      >
        <Image source={SPEAKER} style={styles.speakerIconLarge} resizeMode="contain" />
        <Text style={styles.playButtonText}>PLAY AGAIN</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.slowButton}
        onPress={() => speakItalianSlow?.(currentItem?.italian)}
      >
        <Text style={styles.slowButtonText}>SLOW</Text>
      </TouchableOpacity>
    </View>
  );

  if (stage === 'levels') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.levelScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar('LISTENING')}
            <Text style={styles.modeInstruction}>
              Train your ear without seeing the Italian first.
            </Text>
            <Text style={styles.chooseLabel}>CHOOSE YOUR LEVEL</Text>

            <View style={styles.levelList}>
              {LEVELS.map(levelOption => {
                const counts = reviewCountsForLevel(levelOption);
                const levelUnlocked = unlockedLevels.includes(levelOption);
                const hasData = counts.total > 0;
                const enabled = reviewHistoryHydrated && levelUnlocked && hasData;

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
                              : 'Upper Intermediate'}
                      </Text>
                      <Text style={[styles.levelSubtitle, !enabled && styles.lockedText]}>
                        {!reviewHistoryHydrated
                          ? 'Loading review history…'
                          : enabled
                            ? counts.due > 0
                              ? `${counts.due} audio reviews due · ${counts.total} sentences learned`
                              : `${counts.total} sentences learned · 3 audio skills`
                            : levelUnlocked && !hasData
                              ? `Complete a ${levelOption} lesson to add audio material`
                              : 'Complete the previous course level to unlock'}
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

  if (stage === 'complete') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={{ paddingHorizontal: 25, paddingTop: 55 }}>
            {renderTopBar(`LISTENING · ${level}`)}
          </View>
          <View style={styles.completeScreen}>
            <Text style={styles.completeEyebrow}>LISTENING · {level}</Text>
            <Text style={styles.completeTitle}>Session complete</Text>
            <Text style={styles.completeText}>
              You trained meaning recognition, audio word order, and exact dictation. Missed items are already scheduled to return sooner.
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

  const progressLabel = `${index + 1} / ${deck.length}`;

  if (currentActivity === 'listen') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar(`LISTENING · ${level}`)}
            <View style={styles.progressRow}>
              <Text style={styles.progressText}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>LISTEN & CHOOSE</Text>
            </View>

            <Text style={styles.instruction}>Listen first. Which meaning matches what you heard?</Text>
            {renderAudioControls()}

            <View style={styles.choiceList}>
              {choiceOptions.map(option => {
                const isSelected = selectedChoice === option;
                const isCorrectOption = normalize(option) === normalize(currentItem?.english);
                const showCorrect = choiceFeedback === 'correct' && isCorrectOption;
                const showIncorrect = choiceFeedback === 'incorrect' && isSelected && !isCorrectOption;
                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.choiceButton,
                      showCorrect && styles.choiceButtonCorrect,
                      showIncorrect && styles.choiceButtonIncorrect,
                    ]}
                    disabled={choiceFeedback === 'correct'}
                    onPress={() => chooseMeaning(option)}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        showCorrect && styles.choiceTextCorrect,
                        showIncorrect && styles.choiceTextIncorrect,
                      ]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {choiceFeedback === 'incorrect' ? (
              <Text style={styles.tryAgainText}>Not quite. Listen again and try another meaning.</Text>
            ) : choiceFeedback === 'correct' ? (
              <View style={styles.transcriptCard}>
                <Text style={styles.transcriptLabel}>YOU HEARD</Text>
                <Text style={styles.transcriptItalian}>{currentItem?.italian}</Text>
              </View>
            ) : null}

            {choiceFeedback === 'correct' ? (
              <TouchableOpacity style={styles.primaryButton} onPress={advance}>
                <Text style={styles.primaryButtonText}>NEXT</Text>
              </TouchableOpacity>
            ) : null}
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (currentActivity === 'listenBuild') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar(`LISTENING · ${level}`)}
            <View style={styles.progressRow}>
              <Text style={styles.progressText}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>LISTEN & BUILD</Text>
            </View>

            <Text style={styles.instruction}>Listen and build the Italian sentence you heard.</Text>
            {renderAudioControls()}

            <View style={styles.answerArea}>
              {audioBuildAnswer.length === 0 ? (
                <Text style={styles.answerPlaceholder}>Tap the words below to build what you heard</Text>
              ) : (
                <View style={styles.tileWrap}>
                  {audioBuildAnswer.map(tile => (
                    <TouchableOpacity
                      key={tile.id}
                      style={[styles.tile, styles.answerTile]}
                      onPress={() => removeAudioBuildTile(tile)}
                    >
                      <Text style={styles.tileText}>{tile.text}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.tileBank}>
              {audioBuildTiles.map(tile => (
                <TouchableOpacity
                  key={tile.id}
                  style={styles.tile}
                  onPress={() => addAudioBuildTile(tile)}
                >
                  <Text style={styles.tileText}>{tile.text}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {audioBuildFeedback === 'correct' ? (
              <View style={styles.transcriptCard}>
                <Text style={styles.transcriptLabel}>CORRECT</Text>
                <Text style={styles.transcriptItalian}>{currentItem?.italian}</Text>
              </View>
            ) : audioBuildFeedback === 'incorrect' ? (
              <View style={styles.hintCard}>
                <Text style={styles.hintLabel}>LISTEN AGAIN</Text>
                <Text style={styles.hintText}>
                  {getProgressiveMistakeHint(
                    analyzeItalianMistake(
                      audioBuildAnswer.map(tile => tile.text).join(' '),
                      currentItem?.italian || ''
                    ),
                    1
                  )}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={audioBuildFeedback === 'correct' ? advance : checkAudioBuild}
            >
              <Text style={styles.primaryButtonText}>
                {audioBuildFeedback === 'correct' ? 'NEXT' : 'CHECK'}
              </Text>
            </TouchableOpacity>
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
            {renderTopBar(`LISTENING · ${level}`)}
            <View style={styles.progressRow}>
              <Text style={styles.progressText}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>DICTATION</Text>
            </View>

            <Text style={styles.instruction}>Type exactly what you hear in Italian.</Text>
            {renderAudioControls()}

            <TextInput
              ref={inputRef}
              style={styles.dictationInput}
              value={input}
              selection={selection}
              onChangeText={value => {
                setInput(value);
                if (dictationFeedback !== 'correct' && dictationFeedback !== 'revealed') {
                  setDictationFeedback(null);
                }
              }}
              onSelectionChange={event => setSelection(event.nativeEvent.selection)}
              placeholder="Type what you hear…"
              placeholderTextColor="#AAA095"
              autoCapitalize="sentences"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              textContentType="none"
              multiline
              editable={!showTranscript && dictationFeedback !== 'correct'}
              inputAccessoryViewID={Platform.OS === 'ios' ? LISTENING_ACCESSORY_ID : undefined}
            />

            {Platform.OS === 'ios' ? (
              <InputAccessoryView nativeID={LISTENING_ACCESSORY_ID}>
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

            {dictationFeedback === 'correct' ? (
              <View style={styles.transcriptCard}>
                <Text style={styles.transcriptLabel}>CORRECT</Text>
                <Text style={styles.transcriptItalian}>{currentItem?.italian}</Text>
                <Text style={styles.transcriptEnglish}>{currentItem?.english}</Text>
              </View>
            ) : dictationFeedback === 'incorrect' ? (
              <View style={styles.hintCard}>
                <Text style={styles.hintLabel}>LISTEN AGAIN</Text>
                <Text style={styles.hintText}>
                  {getProgressiveMistakeHint(
                    analyzeItalianMistake(input, currentItem?.italian || ''),
                    dictationAttempts
                  )}
                </Text>
              </View>
            ) : null}

            {showTranscript ? (
              <View style={styles.transcriptCard}>
                <Text style={styles.transcriptLabel}>TRANSCRIPT</Text>
                <Text style={styles.transcriptItalian}>{currentItem?.italian}</Text>
                <Text style={styles.transcriptEnglish}>{currentItem?.english}</Text>
              </View>
            ) : null}

            {dictationAttempts >= 2 && !showTranscript && dictationFeedback !== 'correct' ? (
              <TouchableOpacity style={styles.revealButton} onPress={revealDictation}>
                <Text style={styles.revealButtonText}>SHOW TRANSCRIPT</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={
                dictationFeedback === 'correct' || showTranscript ? advance : checkDictation
              }
            >
              <Text style={styles.primaryButtonText}>
                {dictationFeedback === 'correct' || showTranscript ? 'NEXT' : 'CHECK'}
              </Text>
            </TouchableOpacity>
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
    flexGrow: 1,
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
    marginBottom: 28,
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
    fontSize: 18,
    lineHeight: 27,
    color: '#3D433B',
    fontFamily: 'Lato_400Regular',
    marginBottom: 28,
  },
  chooseLabel: {
    fontSize: 10,
    letterSpacing: 1.2,
    color: '#7C8F73',
    fontFamily: 'Lato_700Bold',
    marginBottom: 12,
  },
  levelList: { width: '100%', gap: 10 },
  levelCard: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#DDD3C6',
    backgroundColor: '#FBF8F2',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  levelCardLocked: { opacity: 0.5 },
  levelBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  levelBadgeLocked: { backgroundColor: '#C7C0B6' },
  levelBadgeText: {
    fontSize: 17,
    color: '#F4EFE6',
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  levelBadgeTextLocked: { color: '#7E776D' },
  levelTextWrap: { flex: 1, paddingRight: 8 },
  levelTitle: {
    fontSize: 17,
    color: '#2B2B2B',
    fontFamily: 'Lato_700Bold',
    marginBottom: 4,
  },
  levelSubtitle: {
    fontSize: 11,
    lineHeight: 16,
    color: '#7F776D',
    fontFamily: 'Lato_400Regular',
  },
  lockedText: { color: '#8F877D' },
  levelChevron: {
    fontSize: 27,
    lineHeight: 30,
    color: '#274B3A',
    fontFamily: 'Lato_400Regular',
  },
  levelLockText: {
    fontSize: 9,
    letterSpacing: 0.7,
    color: '#918A81',
    fontFamily: 'Lato_700Bold',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  progressText: {
    fontSize: 13,
    color: '#7C8F73',
    fontFamily: 'Lato_700Bold',
  },
  activityBadge: {
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#F4EFE6',
    backgroundColor: '#274B3A',
    fontFamily: 'Lato_700Bold',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  instruction: {
    fontSize: 20,
    lineHeight: 29,
    color: '#2B2B2B',
    fontFamily: 'PlayfairDisplay_400Regular',
    marginBottom: 18,
  },
  audioPanel: {
    minHeight: 132,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D7D0C4',
    backgroundColor: '#EEF1E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  playButton: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 10,
  },
  speakerIconLarge: { width: 28, height: 28, tintColor: '#274B3A' },
  playButtonText: {
    fontSize: 12,
    letterSpacing: 1.1,
    color: '#274B3A',
    fontFamily: 'Lato_700Bold',
  },
  slowButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#B9C6B5',
    backgroundColor: '#F7F8F4',
  },
  slowButtonText: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#5D735A',
    fontFamily: 'Lato_700Bold',
  },
  choiceList: { gap: 10, marginBottom: 14 },
  choiceButton: {
    minHeight: 62,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#D8CFC2',
    backgroundColor: '#FBF8F2',
    paddingHorizontal: 15,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  choiceButtonCorrect: {
    borderColor: '#AFC3AA',
    backgroundColor: '#E7EFE5',
  },
  choiceButtonIncorrect: {
    borderColor: '#D5B1A8',
    backgroundColor: '#F7ECE8',
  },
  choiceText: {
    fontSize: 15,
    lineHeight: 21,
    color: '#37342F',
    fontFamily: 'Lato_400Regular',
  },
  choiceTextCorrect: { color: '#466344', fontFamily: 'Lato_700Bold' },
  choiceTextIncorrect: { color: '#8E594F' },
  tryAgainText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    color: '#9A6256',
    fontFamily: 'Lato_400Regular',
    marginBottom: 10,
  },
  transcriptCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#C6D3C2',
    backgroundColor: '#EAF0E7',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  transcriptLabel: {
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#60765E',
    fontFamily: 'Lato_700Bold',
    marginBottom: 6,
  },
  transcriptItalian: {
    fontSize: 19,
    lineHeight: 27,
    color: '#314331',
    fontFamily: 'PlayfairDisplay_600SemiBold',
  },
  transcriptEnglish: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: '#667063',
    fontFamily: 'Lato_400Regular',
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
    fontSize: 13,
    lineHeight: 19,
    color: '#A0988E',
    fontFamily: 'Lato_400Regular',
  },
  tileBank: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    minHeight: 104,
    alignContent: 'flex-start',
    marginBottom: 18,
  },
  tileWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    backgroundColor: '#FBF8F2',
    borderWidth: 1,
    borderColor: '#D6CCC0',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  answerTile: {
    backgroundColor: '#FFFFFF',
    borderColor: '#B9C5B5',
  },
  tileText: {
    fontSize: 16,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
  },
  dictationInput: {
    minHeight: 128,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D6CCC0',
    backgroundColor: '#FBF8F2',
    paddingHorizontal: 17,
    paddingVertical: 15,
    fontSize: 19,
    lineHeight: 27,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
    textAlignVertical: 'top',
    marginBottom: 12,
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
  hintCard: {
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#D9C0B7',
    backgroundColor: '#F7ECE8',
  },
  hintLabel: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#9A6256',
    fontFamily: 'Lato_700Bold',
    marginBottom: 5,
  },
  hintText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6C514A',
    fontFamily: 'Lato_400Regular',
  },
  revealButton: {
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CFC5B8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  revealButtonText: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#7B7369',
    fontFamily: 'Lato_700Bold',
  },
  primaryButton: {
    width: '100%',
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
  },
  primaryButtonText: {
    fontSize: 12,
    letterSpacing: 1.1,
    color: '#F4EFE6',
    fontFamily: 'Lato_700Bold',
  },
  secondaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingHorizontal: 16,
  },
  secondaryButtonText: {
    fontSize: 11,
    letterSpacing: 1,
    color: '#667063',
    fontFamily: 'Lato_700Bold',
  },
  completeScreen: {
    flex: 1,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeEyebrow: {
    fontSize: 10,
    letterSpacing: 1.3,
    color: '#7C8F73',
    fontFamily: 'Lato_700Bold',
    marginBottom: 12,
  },
  completeTitle: {
    fontSize: 34,
    lineHeight: 42,
    textAlign: 'center',
    color: '#2B2B2B',
    fontFamily: 'PlayfairDisplay_700Bold',
    marginBottom: 12,
  },
  completeText: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    color: '#7F776D',
    fontFamily: 'Lato_400Regular',
    marginBottom: 24,
  },
});
