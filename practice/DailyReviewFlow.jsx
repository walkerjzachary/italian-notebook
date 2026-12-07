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
import { words } from '../words';
import { sentences } from '../sentences';
import { grammarNotes } from '../grammarNotes';
import { transformations } from './transformations';
import { dialogues } from './dialogues';
import {
  MAX_DAILY_REVIEW_ITEMS,
  selectDailyMixedReviewItems,
  selectMistakeReviewItems,
} from './reviewScheduler';
import { analyzeItalianMistake, getProgressiveMistakeHint } from './mistakeEngine';
import { SpeechRecorderCard } from './SpeechRecorderCard';

const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const DAILY_REVIEW_WRITE_ACCESSORY_ID = 'daily-review-write-accent-accessory';
const SPEAKER = require('../assets/speaker.png');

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

const shuffle = array => {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const cleanSentenceTokens = sentence =>
  String(sentence || '')
    .replace(/[.!?,;:]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

const sentenceKey = item =>
  `${item?.level || ''}|${normalize(item?.category)}|${normalize(item?.italian)}|${normalize(item?.english)}`;

const buildListeningOptions = (item, pool) => {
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

const grammarForToken = token => {
  const normalizedToken = normalize(token);
  const match = Object.entries(grammarNotes).find(([key]) => normalize(key) === normalizedToken);
  return match ? { key: match[0], note: match[1] } : null;
};

const ACTIVITY_LABELS = {
  words: 'WORDS',
  build: 'BUILD',
  write: 'WRITE',
  transform: 'TRANSFORM',
  dialogue: 'DIALOGUE',
  listen: 'LISTEN',
  listenBuild: 'LISTEN & BUILD',
  dictation: 'DICTATION',
  speaking: 'SAY IT',
  shadowing: 'SHADOW',
};

export function DailyReviewFlow({
  unlockedLevels = [],
  completedModules = [],
  reviewHistory = {},
  reviewHistoryHydrated = false,
  onReviewResult,
  onExit,
  speakItalian,
  stopItalianSpeech,
  speakItalianSlow,
  speakWord,
  isAcceptableItalianAnswer,
  getAcceptedItalianAnswerNote,
  getWritingHint,
  mistakesOnly = false,
  focusReviewItem = null,
}) {
  const [stage, setStage] = useState('loading');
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
  const [selectedListeningOption, setSelectedListeningOption] = useState(null);
  const [listeningFeedback, setListeningFeedback] = useState(null);
  const [selectedDialogueOption, setSelectedDialogueOption] = useState(null);
  const [dialogueFeedback, setDialogueFeedback] = useState(null);
  const [showDictationTranscript, setShowDictationTranscript] = useState(false);
  const [currentHadMistake, setCurrentHadMistake] = useState(false);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [missedCount, setMissedCount] = useState(0);
  const initializedRef = useRef(false);
  const inputRef = useRef(null);

  const current = deck[index] || null;
  const currentActivity = current?.activity || null;
  const currentItem = current?.item || null;
  const dialogueChoiceOptions = useMemo(
    () =>
      currentActivity === 'dialogue' && currentItem?.mode === 'choice'
        ? shuffle(currentItem.options || [])
        : [],
    [currentActivity, currentItem]
  );
  const acceptedBuildVariantNote =
    currentActivity === 'build' &&
    builderFeedback === 'correct' &&
    currentItem &&
    getAcceptedItalianAnswerNote
      ? getAcceptedItalianAnswerNote(
          builderAnswer.map(tile => tile.text).join(' '),
          currentItem.italian
        )
      : null;
  const acceptedWriteVariantNote =
    currentActivity === 'write' &&
    writingFeedback === 'correct' &&
    currentItem &&
    getAcceptedItalianAnswerNote
      ? getAcceptedItalianAnswerNote(writingInput, currentItem.italian)
      : null;

  const resetWriteState = () => {
    setWritingInput('');
    setWritingSelection({ start: 0, end: 0 });
    setWritingFeedback(null);
    setWritingHint(null);
    setWritingAttempts(0);
  };

  const prepareBuildSentence = sentence => {
    const tokens = cleanSentenceTokens(sentence?.italian);
    setBuilderTiles(
      shuffle(
        tokens.map((text, tileIndex) => ({
          id: `${Date.now()}-${tileIndex}-${Math.random()}`,
          text,
        }))
      )
    );
    setBuilderAnswer([]);
    setBuilderFeedback(null);
    setActiveGrammarNote(null);
  };

  useEffect(() => {
    if (!reviewHistoryHydrated || initializedRef.current) return;
    initializedRef.current = true;

    const completedModuleSet = new Set(completedModules);
    const unlockedLevelSet = new Set(unlockedLevels);
    const isEligible = item =>
      unlockedLevelSet.has(item.level) && completedModuleSet.has(item.category);

    const wordPool = uniqueBy(
      words.filter(isEligible),
      item => `${item.level}|${normalize(item.category)}|${normalize(item.italian)}|${normalize(item.english)}`
    );

    const sentencePool = uniqueBy(
      sentences.filter(isEligible),
      item => `${item.level}|${normalize(item.category)}|${normalize(item.italian)}|${normalize(item.english)}`
    );

    const transformationPool = transformations.filter(isEligible);
    const dialoguePool = dialogues.filter(isEligible);

    const pools = {
      words: wordPool,
      build: sentencePool,
      write: sentencePool,
      transform: transformationPool,
      dialogue: dialoguePool,
      listen: sentencePool,
      listenBuild: sentencePool,
      dictation: sentencePool,
      speaking: sentencePool,
      shadowing: sentencePool,
    };

    const selectedReviewItems = focusReviewItem?.item
      ? [{ activity: focusReviewItem.activity, item: focusReviewItem.item }]
      : mistakesOnly
        ? selectMistakeReviewItems(pools, reviewHistory, MAX_DAILY_REVIEW_ITEMS)
        : selectDailyMixedReviewItems(pools, reviewHistory, MAX_DAILY_REVIEW_ITEMS);

    const nextDeck = selectedReviewItems.map(entry =>
      entry.activity === 'listen'
        ? { ...entry, options: buildListeningOptions(entry.item, sentencePool) }
        : entry
    );

    if (!nextDeck.length) {
      setStage('empty');
      return;
    }

    setDeck(nextDeck);
    setIndex(0);
    setStage('session');
  }, [reviewHistoryHydrated]);

  useEffect(() => {
    if (stage !== 'session' || !current) return undefined;

    setRevealed(false);
    setCurrentHadMistake(false);
    setActiveGrammarNote(null);
    setSelectedListeningOption(null);
    setListeningFeedback(null);
    setSelectedDialogueOption(null);
    setDialogueFeedback(null);
    setShowDictationTranscript(false);
    resetWriteState();

    if (currentActivity === 'build' || currentActivity === 'listenBuild') {
      prepareBuildSentence(currentItem);
    } else {
      setBuilderTiles([]);
      setBuilderAnswer([]);
      setBuilderFeedback(null);
    }

    let speechTimer;
    let focusTimer;

    if (
      currentActivity === 'listen' ||
      currentActivity === 'listenBuild' ||
      currentActivity === 'dictation'
    ) {
      speechTimer = setTimeout(() => {
        speakItalian?.(currentItem?.italian);
      }, 180);
    }

    if (
      currentActivity === 'write' ||
      currentActivity === 'transform' ||
      (currentActivity === 'dialogue' && currentItem?.mode === 'write')
    ) {
      focusTimer = setTimeout(() => inputRef.current?.focus(), 180);
    } else if (currentActivity === 'dictation') {
      focusTimer = setTimeout(() => inputRef.current?.focus(), 750);
    }

    return () => {
      if (speechTimer) clearTimeout(speechTimer);
      if (focusTimer) clearTimeout(focusTimer);
    };
  }, [stage, index]);

  const markFirstResult = result => {
    if (result === 'correct') {
      setFirstTryCorrect(previous => previous + 1);
    } else {
      setMissedCount(previous => previous + 1);
    }
  };

  const advance = () => {
    if (!deck.length) return;
    if (index + 1 >= deck.length) {
      setStage('complete');
      return;
    }
    setIndex(previous => previous + 1);
  };

  const addBuilderTile = tile => {
    if (builderFeedback === 'correct') return;
    setBuilderTiles(previous => previous.filter(item => item.id !== tile.id));
    setBuilderAnswer(previous => [...previous, tile]);
    setBuilderFeedback(null);
  };

  const removeBuilderTile = tile => {
    if (builderFeedback === 'correct') return;
    setBuilderAnswer(previous => previous.filter(item => item.id !== tile.id));
    setBuilderTiles(previous => [...previous, tile]);
    setBuilderFeedback(null);
  };

  const showGrammar = tile => {
    const info = grammarForToken(tile.text);
    if (!info) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setActiveGrammarNote(info);
  };

  const checkBuild = () => {
    if (!currentItem || builderAnswer.length === 0) return;
    const answer = builderAnswer.map(tile => tile.text).join(' ');
    const correct = isAcceptableItalianAnswer
      ? isAcceptableItalianAnswer(answer, currentItem.italian)
      : normalize(answer) === normalize(currentItem.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('build', currentItem, 'correct', { source: 'daily-review' });
        markFirstResult('correct');
      }
      setBuilderFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(currentItem.italian);
      return;
    }

    const nextAttempt = writingAttempts + 1;
    const buildMistake = analyzeItalianMistake(answer, currentItem.italian);
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      onReviewResult?.('build', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: buildMistake?.type || 'build',
        userAnswer: answer,
        targetAnswer: currentItem.italian,
        hint: getProgressiveMistakeHint(buildMistake, nextAttempt),
      });
      markFirstResult('incorrect');
    }
    setWritingAttempts(nextAttempt);
    setWritingHint(getProgressiveMistakeHint(buildMistake, nextAttempt));
    setBuilderFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const checkListenBuild = () => {
    if (!currentItem || builderAnswer.length === 0) return;
    const answer = builderAnswer.map(tile => tile.text).join(' ');
    const correct = normalize(answer) === normalize(currentItem.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('listenBuild', currentItem, 'correct', { source: 'daily-review' });
        markFirstResult('correct');
      }
      setBuilderFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return;
    }

    const nextAttempt = writingAttempts + 1;
    const listenBuildMistake = analyzeItalianMistake(answer, currentItem.italian);
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      onReviewResult?.('listenBuild', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: listenBuildMistake?.type || 'listening-word-order',
        userAnswer: answer,
        targetAnswer: currentItem.italian,
        hint: getProgressiveMistakeHint(listenBuildMistake, nextAttempt),
      });
      markFirstResult('incorrect');
    }
    setWritingAttempts(nextAttempt);
    setWritingHint(getProgressiveMistakeHint(listenBuildMistake, nextAttempt));
    setBuilderFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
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
    if (!currentItem || !writingInput.trim()) return;
    const correct = isAcceptableItalianAnswer
      ? isAcceptableItalianAnswer(writingInput, currentItem.italian)
      : normalize(writingInput) === normalize(currentItem.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('write', currentItem, 'correct', { source: 'daily-review' });
        markFirstResult('correct');
      }
      setWritingFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(currentItem.italian);
      return;
    }

    const nextAttempt = writingAttempts + 1;
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      const writeMistake = analyzeItalianMistake(writingInput, currentItem.italian);
      onReviewResult?.('write', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: writeMistake?.type || 'writing',
        userAnswer: writingInput,
        targetAnswer: currentItem.italian,
        hint: getProgressiveMistakeHint(writeMistake, nextAttempt),
      });
      markFirstResult('incorrect');
    }
    setWritingAttempts(nextAttempt);
    setWritingFeedback('incorrect');
    setWritingHint(
      getWritingHint
        ? getWritingHint(writingInput, currentItem.italian, nextAttempt)
        : 'Compare the structure with the Italian you have learned and try again.'
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const checkTransform = () => {
    if (!currentItem || !writingInput.trim()) return;
    const answers = Array.isArray(currentItem.answers) ? currentItem.answers : [];
    const correct = answers.some(answer =>
      isAcceptableItalianAnswer
        ? isAcceptableItalianAnswer(writingInput, answer)
        : normalize(writingInput) === normalize(answer)
    );

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('transform', currentItem, 'correct', {
          source: 'daily-review',
          errorType: 'grammar',
        });
        markFirstResult('correct');
      }
      setWritingFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(answers[0]);
      return;
    }

    const nextAttempt = writingAttempts + 1;
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      const transformMistake = analyzeItalianMistake(writingInput, answers[0] || '');
      onReviewResult?.('transform', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: transformMistake?.type || 'grammar',
        userAnswer: writingInput,
        targetAnswer: answers[0] || '',
        hint: getProgressiveMistakeHint(transformMistake, nextAttempt),
      });
      markFirstResult('incorrect');
    }

    const authoredHints = Array.isArray(currentItem.hints) ? currentItem.hints : [];
    const authoredHint = authoredHints[Math.min(nextAttempt - 1, authoredHints.length - 1)];
    setWritingAttempts(nextAttempt);
    setWritingFeedback('incorrect');
    setWritingHint(
      authoredHint ||
        (getWritingHint
          ? getWritingHint(writingInput, answers[0] || '', nextAttempt)
          : 'Change only what the instruction asks for and try again.')
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const chooseDialogueOption = option => {
    if (!currentItem || dialogueFeedback === 'correct') return;
    const correct = normalize(option) === normalize(currentItem.answer);
    setSelectedDialogueOption(option);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('dialogue', currentItem, 'correct', { source: 'daily-review' });
        markFirstResult('correct');
      }
      setDialogueFeedback('correct');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(currentItem.answer);
      return;
    }

    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      onReviewResult?.('dialogue', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: 'conversation-choice',
        userAnswer: option,
        targetAnswer: currentItem.answer || '',
      });
      markFirstResult('incorrect');
    }
    setDialogueFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const checkDialogueWrite = () => {
    if (!currentItem || !writingInput.trim()) return;
    const answers = Array.isArray(currentItem.answers) ? currentItem.answers : [];
    const correct = answers.some(answer =>
      isAcceptableItalianAnswer
        ? isAcceptableItalianAnswer(writingInput, answer)
        : normalize(writingInput) === normalize(answer)
    );

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('dialogue', currentItem, 'correct', { source: 'daily-review' });
        markFirstResult('correct');
      }
      setWritingFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speakItalian?.(answers[0]);
      return;
    }

    const nextAttempt = writingAttempts + 1;
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      const dialogueMistake = analyzeItalianMistake(writingInput, answers[0] || '');
      onReviewResult?.('dialogue', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: dialogueMistake?.type || 'conversation-production',
        userAnswer: writingInput,
        targetAnswer: answers[0] || '',
        hint: getProgressiveMistakeHint(dialogueMistake, nextAttempt),
      });
      markFirstResult('incorrect');
    }
    setWritingAttempts(nextAttempt);
    setWritingFeedback('incorrect');
    setWritingHint(
      getWritingHint
        ? getWritingHint(writingInput, answers[0] || '', nextAttempt)
        : 'Use the conversational phrase you learned for this situation.'
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const chooseListeningMeaning = option => {
    if (!currentItem || listeningFeedback === 'correct') return;
    const correct = normalize(option) === normalize(currentItem.english);
    setSelectedListeningOption(option);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('listen', currentItem, 'correct', { source: 'daily-review' });
        markFirstResult('correct');
      }
      setListeningFeedback('correct');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return;
    }

    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      onReviewResult?.('listen', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: 'listening-meaning',
        userAnswer: option,
        targetAnswer: currentItem.english || '',
      });
      markFirstResult('incorrect');
    }
    setListeningFeedback('incorrect');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const checkDictation = () => {
    if (!currentItem || !writingInput.trim() || showDictationTranscript) return;
    const correct = normalize(writingInput) === normalize(currentItem.italian);

    if (correct) {
      if (!currentHadMistake) {
        onReviewResult?.('dictation', currentItem, 'correct', { source: 'daily-review' });
        markFirstResult('correct');
      }
      setWritingFeedback('correct');
      setWritingHint(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return;
    }

    const nextAttempt = writingAttempts + 1;
    if (!currentHadMistake) {
      setCurrentHadMistake(true);
      const dictationMistake = analyzeItalianMistake(writingInput, currentItem.italian);
      onReviewResult?.('dictation', currentItem, 'incorrect', {
        source: mistakesOnly ? 'mistake-review' : 'daily-review',
        errorType: dictationMistake?.type || 'dictation',
        userAnswer: writingInput,
        targetAnswer: currentItem.italian,
        hint: getProgressiveMistakeHint(dictationMistake, nextAttempt),
      });
      markFirstResult('incorrect');
    }
    setWritingAttempts(nextAttempt);
    setWritingFeedback('incorrect');
    setWritingHint(
      getProgressiveMistakeHint(
        analyzeItalianMistake(writingInput, currentItem.italian),
        nextAttempt
      )
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const revealDictationTranscript = () => {
    setShowDictationTranscript(true);
    setWritingFeedback('revealed');
  };

  const rateWord = result => {
    if (!currentItem) return;
    onReviewResult?.('words', currentItem, result, {
      source: mistakesOnly ? 'mistake-review' : 'daily-review',
      ...(result === 'incorrect' ? { errorType: 'vocabulary', targetAnswer: currentItem.italian } : {}),
    });
    markFirstResult(result);
    advance();
  };

  const rateSpeaking = (result, metadata = {}) => {
    if (!currentItem || !['speaking', 'shadowing'].includes(currentActivity)) return;
    onReviewResult?.(currentActivity, currentItem, result, {
      source: mistakesOnly ? 'mistake-review' : 'daily-review',
      targetAnswer: currentItem.italian || '',
      userAnswer: metadata.userAnswer || '',
      ...(result === 'incorrect'
        ? {
            errorType:
              currentActivity === 'shadowing'
                ? 'shadowing-recognition'
                : 'speaking-production',
          }
        : {}),
    });
    markFirstResult(result);
    advance();
  };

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

  const renderTopBar = () => (
    <View style={styles.topBar}>
      <BackButton
        style={styles.backButton}
        onPress={onExit}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Text style={styles.backGlyph}>‹</Text>
      </BackButton>
      <Text style={styles.topBarLabel}>{mistakesOnly ? 'MISTAKE REVIEW' : 'DAILY REVIEW'}</Text>
      <View style={styles.topBarSpacer} />
    </View>
  );

  if (stage === 'loading') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.fixedHeader}>{renderTopBar()}</View>
          <View style={styles.centerState}>
            <Text style={styles.centerTitle}>{mistakesOnly ? 'Preparing mistake review…' : 'Preparing your review…'}</Text>
            <Text style={styles.centerText}>Choosing the material that needs your attention most.</Text>
          </View>
        </View>
      </View>
    );
  }

  if (stage === 'empty') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.fixedHeader}>{renderTopBar()}</View>
          <View style={styles.centerState}>
            <Text style={styles.centerTitle}>{mistakesOnly ? 'No mistakes to review' : 'Nothing to review yet'}</Text>
            <Text style={styles.centerText}>{mistakesOnly ? 'Your notebook has no recorded mistakes in the material available to you.' : 'Complete your first lesson and its material will appear here.'}</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={onExit}>
              <Text style={styles.primaryButtonText}>{mistakesOnly ? 'BACK TO NOTEBOOK' : 'BACK HOME'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  if (stage === 'complete') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.fixedHeader}>{renderTopBar()}</View>
          <View style={styles.completeScreen}>
            <Text style={styles.completeEyebrow}>{mistakesOnly ? 'MISTAKE REVIEW' : 'DAILY REVIEW'}</Text>
            <Text style={styles.completeTitle}>{mistakesOnly ? 'Mistakes revisited' : 'Review complete'}</Text>
            <Text style={styles.completeSubtitle}>{mistakesOnly ? `You revisited ${deck.length} ${deck.length === 1 ? 'item' : 'items'} from your personal notebook.` : `Today you reviewed ${deck.length} items from across your completed lessons.`}</Text>

            <View style={styles.summaryCard}>
              <View style={styles.summaryColumn}>
                <Text style={styles.summaryNumber}>{firstTryCorrect}</Text>
                <Text style={styles.summaryLabel}>SOLID TODAY</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryColumn}>
                <Text style={styles.summaryNumber}>{missedCount}</Text>
                <Text style={styles.summaryLabel}>COMING BACK SOONER</Text>
              </View>
            </View>

            <Text style={styles.completeNote}>
              {mistakesOnly ? 'Items you still missed remain high priority in your notebook and adaptive schedule.' : 'Missed items have already been moved forward in your adaptive review schedule.'}
            </Text>

            <TouchableOpacity style={styles.primaryButton} onPress={onExit}>
              <Text style={styles.primaryButtonText}>{mistakesOnly ? 'BACK TO NOTEBOOK' : 'BACK HOME'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const progressLabel = `${index + 1} / ${deck.length}`;
  const activityLabel = ACTIVITY_LABELS[currentActivity] || 'REVIEW';

  if (currentActivity === 'words') {
    const direction = current?.direction || 'it-en';
    const front = direction === 'it-en' ? currentItem?.italian : currentItem?.english;
    const answer = direction === 'it-en' ? currentItem?.english : currentItem?.italian;

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar()}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>{activityLabel}</Text>
            </View>

            <TouchableOpacity
              style={styles.flashcard}
              activeOpacity={0.94}
              onPress={() => setRevealed(true)}
            >
              <Text style={styles.flashcardPrompt}>{front}</Text>

              {revealed ? (
                <>
                  {currentItem?.phonetic ? (
                    <Text style={styles.flashcardPhonetic}>{currentItem.phonetic}</Text>
                  ) : null}
                  <View style={styles.flashcardRule} />
                  <Text style={styles.flashcardAnswer}>{answer}</Text>
                  <TouchableOpacity
                    style={styles.listenButton}
                    onPress={() => speakWord?.(currentItem)}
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
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (currentActivity === 'build') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar()}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>{activityLabel}</Text>
            </View>

            <View style={styles.promptCard}>
              <Text style={styles.promptLabel}>ENGLISH</Text>
              <Text style={styles.promptText}>{currentItem?.english}</Text>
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
                {builderFeedback === 'correct' ? 'NEXT' : 'CHECK'}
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
            ) : null}
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (currentActivity === 'listen') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar()}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>{activityLabel}</Text>
            </View>

            <Text style={styles.audioInstruction}>
              Listen first. Which meaning matches what you heard?
            </Text>
            {renderAudioControls()}

            <View style={styles.choiceList}>
              {(current?.options || []).map(option => {
                const isSelected = selectedListeningOption === option;
                const isCorrectOption = normalize(option) === normalize(currentItem?.english);
                const showCorrect = listeningFeedback === 'correct' && isCorrectOption;
                const showIncorrect =
                  listeningFeedback === 'incorrect' && isSelected && !isCorrectOption;

                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.choiceButton,
                      showCorrect && styles.choiceButtonCorrect,
                      showIncorrect && styles.choiceButtonIncorrect,
                    ]}
                    disabled={listeningFeedback === 'correct'}
                    onPress={() => chooseListeningMeaning(option)}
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

            {listeningFeedback === 'incorrect' ? (
              <Text style={styles.incorrectText}>Not quite. Listen again and try another meaning.</Text>
            ) : listeningFeedback === 'correct' ? (
              <View style={styles.audioTranscriptCard}>
                <Text style={styles.audioTranscriptLabel}>YOU HEARD</Text>
                <Text style={styles.audioTranscriptItalian}>{currentItem?.italian}</Text>
              </View>
            ) : null}

            {listeningFeedback === 'correct' ? (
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
            {renderTopBar()}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>{activityLabel}</Text>
            </View>

            <Text style={styles.audioInstruction}>Listen and build the Italian sentence you heard.</Text>
            {renderAudioControls()}

            <View style={styles.answerArea}>
              {builderAnswer.length === 0 ? (
                <Text style={styles.answerPlaceholder}>Tap the words below to build what you heard</Text>
              ) : (
                <View style={styles.tileWrap}>
                  {builderAnswer.map(tile => (
                    <TouchableOpacity
                      key={tile.id}
                      style={[styles.tile, styles.answerTile]}
                      onPress={() => removeBuilderTile(tile)}
                    >
                      <Text style={styles.tileText}>{tile.text}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.tileBank}>
              {builderTiles.map(tile => (
                <TouchableOpacity
                  key={tile.id}
                  style={styles.tile}
                  onPress={() => addBuilderTile(tile)}
                >
                  <Text style={styles.tileText}>{tile.text}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {builderFeedback === 'correct' ? (
              <View style={styles.audioTranscriptCard}>
                <Text style={styles.audioTranscriptLabel}>CORRECT</Text>
                <Text style={styles.audioTranscriptItalian}>{currentItem?.italian}</Text>
              </View>
            ) : builderFeedback === 'incorrect' ? (
              <View style={styles.hintCard}>
                <Text style={styles.hintLabel}>LISTEN AGAIN</Text>
                <Text style={styles.hintText}>{writingHint || 'Replay the sentence and listen for the word order.'}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={builderFeedback === 'correct' ? advance : checkListenBuild}
            >
              <Text style={styles.primaryButtonText}>
                {builderFeedback === 'correct' ? 'NEXT' : 'CHECK'}
              </Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (currentActivity === 'dictation') {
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
              {renderTopBar()}
              <View style={styles.sessionProgressRow}>
                <Text style={styles.sessionProgress}>{progressLabel}</Text>
                <Text style={styles.activityBadge}>{activityLabel}</Text>
              </View>

              <Text style={styles.audioInstruction}>Type exactly what you hear in Italian.</Text>
              {renderAudioControls()}

              <TextInput
                ref={inputRef}
                style={styles.writeInput}
                value={writingInput}
                selection={writingSelection}
                onChangeText={value => {
                  setWritingInput(value);
                  if (writingFeedback !== 'correct' && writingFeedback !== 'revealed') {
                    setWritingFeedback(null);
                  }
                }}
                onSelectionChange={event => setWritingSelection(event.nativeEvent.selection)}
                placeholder="Type what you hear…"
                placeholderTextColor="#AAA095"
                autoCapitalize="sentences"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                textContentType="none"
                multiline
                editable={!showDictationTranscript && writingFeedback !== 'correct'}
                inputAccessoryViewID={
                  Platform.OS === 'ios' ? DAILY_REVIEW_WRITE_ACCESSORY_ID : undefined
                }
              />

              {Platform.OS === 'ios' ? (
                <InputAccessoryView nativeID={DAILY_REVIEW_WRITE_ACCESSORY_ID}>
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

              {writingFeedback === 'correct' ? (
                <View style={styles.audioTranscriptCard}>
                  <Text style={styles.audioTranscriptLabel}>CORRECT</Text>
                  <Text style={styles.audioTranscriptItalian}>{currentItem?.italian}</Text>
                  <Text style={styles.audioTranscriptEnglish}>{currentItem?.english}</Text>
                </View>
              ) : writingFeedback === 'incorrect' ? (
                <View style={styles.hintCard}>
                  <Text style={styles.hintLabel}>LISTEN AGAIN</Text>
                  <Text style={styles.hintText}>{writingHint}</Text>
                </View>
              ) : null}

              {showDictationTranscript ? (
                <View style={styles.audioTranscriptCard}>
                  <Text style={styles.audioTranscriptLabel}>TRANSCRIPT</Text>
                  <Text style={styles.audioTranscriptItalian}>{currentItem?.italian}</Text>
                  <Text style={styles.audioTranscriptEnglish}>{currentItem?.english}</Text>
                </View>
              ) : null}

              {writingAttempts >= 2 &&
              !showDictationTranscript &&
              writingFeedback !== 'correct' ? (
                <TouchableOpacity
                  style={styles.revealTranscriptButton}
                  onPress={revealDictationTranscript}
                >
                  <Text style={styles.revealTranscriptText}>SHOW TRANSCRIPT</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={
                  writingFeedback === 'correct' || showDictationTranscript
                    ? advance
                    : checkDictation
                }
              >
                <Text style={styles.primaryButtonText}>
                  {writingFeedback === 'correct' || showDictationTranscript ? 'NEXT' : 'CHECK'}
                </Text>
              </TouchableOpacity>
            </PinnedScrollView>
          </KeyboardAvoidingView>
        </View>
      </View>
    );
  }

  if (currentActivity === 'dialogue') {
    const dialogueTarget =
      currentItem?.mode === 'choice' ? currentItem?.answer : currentItem?.answers?.[0];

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
              {renderTopBar()}
              <View style={styles.sessionProgressRow}>
                <Text style={styles.sessionProgress}>{progressLabel}</Text>
                <Text style={styles.activityBadge}>{activityLabel}</Text>
              </View>

              <View style={styles.dialogueCard}>
                {(currentItem?.turns || []).map((turn, turnIndex) => (
                  <View key={`${turn.speaker}-${turnIndex}`} style={styles.dialogueTurnRow}>
                    <View style={styles.dialogueSpeakerBadge}>
                      <Text style={styles.dialogueSpeakerText}>{turn.speaker}</Text>
                    </View>
                    <View style={styles.dialogueBubble}>
                      <Text style={styles.dialogueTurnText}>{turn.italian}</Text>
                      <TouchableOpacity
                        style={styles.dialogueListenButton}
                        onPress={() => speakItalian?.(turn.italian)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Image source={SPEAKER} style={styles.dialogueSpeakerIcon} resizeMode="contain" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                <View style={styles.dialogueTurnRow}>
                  <View style={[styles.dialogueSpeakerBadge, styles.dialogueYouBadge]}>
                    <Text style={[styles.dialogueSpeakerText, styles.dialogueYouText]}>YOU</Text>
                  </View>
                  <View style={[styles.dialogueBubble, styles.dialogueYouBubble]}>
                    <Text style={styles.dialoguePlaceholder}>Your reply…</Text>
                  </View>
                </View>
              </View>

              <View style={styles.dialogueCueCard}>
                <Text style={styles.dialogueCueLabel}>WHAT TO SAY</Text>
                <Text style={styles.dialogueCueText}>{currentItem?.cue}</Text>
              </View>

              {currentItem?.mode === 'choice' ? (
                <View style={styles.choiceList}>
                  {dialogueChoiceOptions.map(option => {
                    const isSelected = selectedDialogueOption === option;
                    const isCorrectOption = normalize(option) === normalize(currentItem?.answer);
                    const showCorrect = dialogueFeedback === 'correct' && isCorrectOption;
                    const showIncorrect =
                      dialogueFeedback === 'incorrect' && isSelected && !isCorrectOption;

                    return (
                      <TouchableOpacity
                        key={option}
                        style={[
                          styles.choiceButton,
                          showCorrect && styles.choiceButtonCorrect,
                          showIncorrect && styles.choiceButtonIncorrect,
                        ]}
                        disabled={dialogueFeedback === 'correct'}
                        onPress={() => chooseDialogueOption(option)}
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
              ) : (
                <>
                  <TextInput
                    ref={inputRef}
                    style={styles.writeInput}
                    value={writingInput}
                    selection={writingSelection}
                    onChangeText={value => {
                      setWritingInput(value);
                      if (writingFeedback !== 'correct') setWritingFeedback(null);
                    }}
                    onSelectionChange={event => setWritingSelection(event.nativeEvent.selection)}
                    placeholder="Write your reply in Italian…"
                    placeholderTextColor="#AAA095"
                    autoCapitalize="sentences"
                    autoCorrect={false}
                    spellCheck={false}
                    autoComplete="off"
                    textContentType="none"
                    multiline
                    inputAccessoryViewID={
                      Platform.OS === 'ios' ? DAILY_REVIEW_WRITE_ACCESSORY_ID : undefined
                    }
                  />

                  {Platform.OS === 'ios' ? (
                    <InputAccessoryView nativeID={DAILY_REVIEW_WRITE_ACCESSORY_ID}>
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
                </>
              )}

              {
                (currentItem?.mode === 'choice' && dialogueFeedback === 'incorrect') ||
                (currentItem?.mode === 'write' && writingFeedback === 'incorrect')
              ? (
                <View style={styles.hintCard}>
                  <Text style={styles.hintLabel}>TRY AGAIN</Text>
                  <Text style={styles.hintText}>
                    {currentItem?.mode === 'choice'
                      ? 'That reply does not match the conversational intent. Read the exchange again.'
                      : writingHint}
                  </Text>
                </View>
              ) : null}

              {
                (currentItem?.mode === 'choice' && dialogueFeedback === 'correct') ||
                (currentItem?.mode === 'write' && writingFeedback === 'correct')
              ? (
                <View style={styles.dialogueAnswerCard}>
                  <Text style={styles.dialogueAnswerLabel}>NATURAL REPLY</Text>
                  <Text style={styles.dialogueAnswerItalian}>{dialogueTarget}</Text>
                  {currentItem?.answerEnglish ? (
                    <Text style={styles.dialogueAnswerEnglish}>{currentItem.answerEnglish}</Text>
                  ) : null}
                </View>
              ) : null}

              {currentItem?.mode === 'write' ? (
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={writingFeedback === 'correct' ? advance : checkDialogueWrite}
                >
                  <Text style={styles.primaryButtonText}>
                    {writingFeedback === 'correct' ? 'NEXT' : 'CHECK'}
                  </Text>
                </TouchableOpacity>
              ) : dialogueFeedback === 'correct' ? (
                <TouchableOpacity style={styles.primaryButton} onPress={advance}>
                  <Text style={styles.primaryButtonText}>NEXT</Text>
                </TouchableOpacity>
              ) : null}
            </PinnedScrollView>
          </KeyboardAvoidingView>
        </View>
      </View>
    );
  }

  if (currentActivity === 'speaking' || currentActivity === 'shadowing') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.sessionScreen} showsVerticalScrollIndicator={false}>
            {renderTopBar()}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>{activityLabel}</Text>
            </View>

            <SpeechRecorderCard
              key={`${currentActivity}|${index}|${currentItem?.italian || ''}`}
              item={currentItem}
              mode={currentActivity}
              speakItalian={speakItalian}
              stopItalianSpeech={stopItalianSpeech}
              autoPlayModel={currentActivity === 'shadowing'}
              compact
              onRate={rateSpeaking}
              isAcceptableItalianAnswer={isAcceptableItalianAnswer}
            />
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (currentActivity === 'transform') {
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
              {renderTopBar()}
              <View style={styles.sessionProgressRow}>
                <Text style={styles.sessionProgress}>{progressLabel}</Text>
                <Text style={styles.activityBadge}>{activityLabel}</Text>
              </View>

              <View style={[styles.promptCard, styles.transformSourceCard]}>
                <Text style={styles.promptLabel}>STARTING SENTENCE</Text>
                <Text style={styles.promptText}>{currentItem?.source}</Text>
              </View>

              <View style={styles.transformInstructionCard}>
                <Text style={styles.transformInstructionLabel}>CHANGE IT</Text>
                <Text style={styles.transformInstructionText}>{currentItem?.instruction}</Text>
              </View>

              <TextInput
                ref={inputRef}
                style={styles.writeInput}
                value={writingInput}
                selection={writingSelection}
                onChangeText={value => {
                  setWritingInput(value);
                  if (writingFeedback !== 'correct') setWritingFeedback(null);
                }}
                onSelectionChange={event => setWritingSelection(event.nativeEvent.selection)}
                placeholder="Write the changed sentence in Italian…"
                placeholderTextColor="#AAA095"
                autoCapitalize="sentences"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                textContentType="none"
                multiline
                autoFocus
                inputAccessoryViewID={
                  Platform.OS === 'ios' ? DAILY_REVIEW_WRITE_ACCESSORY_ID : undefined
                }
              />

              {Platform.OS === 'ios' ? (
                <InputAccessoryView nativeID={DAILY_REVIEW_WRITE_ACCESSORY_ID}>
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
                onPress={writingFeedback === 'correct' ? advance : checkTransform}
              >
                <Text style={styles.primaryButtonText}>
                  {writingFeedback === 'correct' ? 'NEXT' : 'CHECK'}
                </Text>
              </TouchableOpacity>

              {writingFeedback === 'correct' ? (
                <View style={styles.transformCorrectCard}>
                  <Text style={styles.transformCorrectLabel}>CORRECT</Text>
                  <Text style={styles.transformCorrectText}>{currentItem?.answers?.[0]}</Text>
                </View>
              ) : writingFeedback === 'incorrect' ? (
                <View style={styles.hintCard}>
                  <Text style={styles.hintLabel}>TRY AGAIN</Text>
                  <Text style={styles.hintText}>{writingHint}</Text>
                </View>
              ) : null}
            </PinnedScrollView>
          </KeyboardAvoidingView>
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
            {renderTopBar()}
            <View style={styles.sessionProgressRow}>
              <Text style={styles.sessionProgress}>{progressLabel}</Text>
              <Text style={styles.activityBadge}>{activityLabel}</Text>
            </View>

            <View style={styles.promptCard}>
              <Text style={styles.promptLabel}>ENGLISH</Text>
              <Text style={styles.promptText}>{currentItem?.english}</Text>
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
                Platform.OS === 'ios' ? DAILY_REVIEW_WRITE_ACCESSORY_ID : undefined
              }
            />

            {Platform.OS === 'ios' ? (
              <InputAccessoryView nativeID={DAILY_REVIEW_WRITE_ACCESSORY_ID}>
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
                {writingFeedback === 'correct' ? 'NEXT' : 'CHECK'}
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
  fixedHeader: { paddingHorizontal: 22, paddingTop: 58 },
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
    marginBottom: 30,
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
  activityBadge: {
    fontSize: 10,
    letterSpacing: 1.2,
    color: '#F4EFE6',
    backgroundColor: '#274B3A',
    fontFamily: 'Lato_700Bold',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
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
  ratingRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  ratingButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingMissButton: {
    backgroundColor: '#F7ECE8',
    borderColor: '#D7B8AD',
  },
  ratingKnowButton: {
    backgroundColor: '#E8EFE6',
    borderColor: '#B9CAB4',
  },
  ratingMissText: {
    fontSize: 12,
    letterSpacing: 0.9,
    color: '#975E52',
    fontFamily: 'Lato_700Bold',
  },
  ratingKnowText: {
    fontSize: 12,
    letterSpacing: 0.9,
    color: '#4E684D',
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
  transformSourceCard: {
    marginBottom: 12,
  },
  transformInstructionCard: {
    backgroundColor: '#EEF1E9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CBD5C7',
    paddingHorizontal: 16,
    paddingVertical: 15,
    marginBottom: 18,
  },
  transformInstructionLabel: {
    fontSize: 10,
    letterSpacing: 1.2,
    color: '#62745F',
    fontFamily: 'Lato_700Bold',
    marginBottom: 6,
  },
  transformInstructionText: {
    fontSize: 16,
    lineHeight: 23,
    color: '#3D493C',
    fontFamily: 'Lato_400Regular',
  },
  transformCorrectCard: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 13,
    backgroundColor: '#E7EFE5',
    borderWidth: 1,
    borderColor: '#C5D4C1',
  },
  transformCorrectLabel: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#5A7258',
    fontFamily: 'Lato_700Bold',
    marginBottom: 5,
  },
  transformCorrectText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#334532',
    fontFamily: 'Lato_400Regular',
  },
  audioInstruction: {
    fontSize: 20,
    lineHeight: 29,
    color: '#2B2B2B',
    fontFamily: 'PlayfairDisplay_400Regular',
    marginBottom: 18,
  },
  audioPanel: {
    minHeight: 126,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D7D0C4',
    backgroundColor: '#EEF1E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  playButton: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  speakerIconLarge: {
    width: 27,
    height: 27,
    tintColor: '#274B3A',
  },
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
  choiceList: {
    gap: 10,
    marginBottom: 12,
  },
  choiceButton: {
    minHeight: 60,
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
  choiceTextCorrect: {
    color: '#466344',
    fontFamily: 'Lato_700Bold',
  },
  choiceTextIncorrect: {
    color: '#8E594F',
  },
  audioTranscriptCard: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#C6D3C2',
    backgroundColor: '#EAF0E7',
    paddingHorizontal: 15,
    paddingVertical: 13,
    marginTop: 12,
    marginBottom: 12,
  },
  audioTranscriptLabel: {
    fontSize: 10,
    letterSpacing: 1.1,
    color: '#60765E',
    fontFamily: 'Lato_700Bold',
    marginBottom: 6,
  },
  audioTranscriptItalian: {
    fontSize: 18,
    lineHeight: 26,
    color: '#314331',
    fontFamily: 'PlayfairDisplay_600SemiBold',
  },
  audioTranscriptEnglish: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: '#667063',
    fontFamily: 'Lato_400Regular',
  },
  revealTranscriptButton: {
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CFC5B8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  revealTranscriptText: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#7B7369',
    fontFamily: 'Lato_700Bold',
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
  grammarTileText: {
    textDecorationLine: 'underline',
    textDecorationColor: '#7C8F73',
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
  primaryButtonMuted: { opacity: 0.42 },
  primaryButtonText: {
    fontSize: 12,
    letterSpacing: 1.1,
    color: '#F4EFE6',
    fontFamily: 'Lato_700Bold',
  },
  correctText: {
    marginTop: 13,
    textAlign: 'center',
    fontSize: 14,
    color: '#557055',
    fontFamily: 'Lato_700Bold',
  },
  incorrectText: {
    marginTop: 13,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#9A6256',
    fontFamily: 'Lato_400Regular',
  },
  grammarCard: {
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CBD8CA',
    backgroundColor: '#EEF3ED',
  },
  grammarCardLabel: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#5F765F',
    fontFamily: 'Lato_700Bold',
    marginBottom: 5,
  },
  grammarCardText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#465346',
    fontFamily: 'Lato_400Regular',
  },
  writeInput: {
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
    marginTop: 14,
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
  dialogueCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDD4C8',
    backgroundColor: '#FFFDF9',
    padding: 14,
    marginBottom: 12,
  },
  dialogueTurnRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  dialogueSpeakerBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E4EAE1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
    marginTop: 2,
  },
  dialogueSpeakerText: {
    fontSize: 10,
    color: '#274B3A',
    fontFamily: 'Lato_700Bold',
  },
  dialogueYouBadge: {
    backgroundColor: '#274B3A',
  },
  dialogueYouText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontFamily: 'Lato_700Bold',
  },
  dialogueBubble: {
    flex: 1,
    minHeight: 44,
    borderRadius: 13,
    backgroundColor: '#F1EEE8',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dialogueYouBubble: {
    backgroundColor: '#EEF3ED',
    borderWidth: 1,
    borderColor: '#D1DBCE',
  },
  dialogueTurnText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 23,
    color: '#30312E',
    fontFamily: 'Lato_400Regular',
  },
  dialoguePlaceholder: {
    fontSize: 14,
    lineHeight: 20,
    color: '#879084',
    fontFamily: 'Lato_400Regular',
    fontStyle: 'italic',
  },
  dialogueListenButton: {
    width: 30,
    height: 30,
    marginLeft: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogueSpeakerIcon: {
    width: 19,
    height: 19,
    tintColor: '#637260',
  },
  dialogueCueCard: {
    borderRadius: 14,
    backgroundColor: '#ECE7DE',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  dialogueCueLabel: {
    fontSize: 9,
    letterSpacing: 1,
    color: '#857D72',
    fontFamily: 'Lato_700Bold',
    marginBottom: 4,
  },
  dialogueCueText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#48443F',
    fontFamily: 'Lato_400Regular',
  },
  dialogueAnswerCard: {
    marginTop: 14,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 13,
    backgroundColor: '#E7EFE5',
    borderWidth: 1,
    borderColor: '#C5D4C1',
  },
  dialogueAnswerLabel: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#5A7258',
    fontFamily: 'Lato_700Bold',
    marginBottom: 5,
  },
  dialogueAnswerItalian: {
    fontSize: 16,
    lineHeight: 23,
    color: '#334532',
    fontFamily: 'PlayfairDisplay_600SemiBold',
  },
  dialogueAnswerEnglish: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    color: '#687066',
    fontFamily: 'Lato_400Regular',
  },
  centerState: {
    flex: 1,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTitle: {
    fontSize: 29,
    lineHeight: 36,
    textAlign: 'center',
    color: '#2B2B2B',
    fontFamily: 'PlayfairDisplay_700Bold',
    marginBottom: 12,
  },
  centerText: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: '#7F776D',
    fontFamily: 'Lato_400Regular',
    marginBottom: 26,
  },
  completeScreen: {
    flex: 1,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeEyebrow: {
    fontSize: 11,
    letterSpacing: 1.5,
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
    marginBottom: 10,
  },
  completeSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: '#7F776D',
    fontFamily: 'Lato_400Regular',
    marginBottom: 24,
  },
  summaryCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FBF8F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDD3C6',
    marginBottom: 18,
  },
  summaryColumn: {
    flex: 1,
    minHeight: 112,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  summaryDivider: {
    width: 1,
    marginVertical: 18,
    backgroundColor: '#DDD3C6',
  },
  summaryNumber: {
    fontSize: 32,
    color: '#274B3A',
    fontFamily: 'PlayfairDisplay_700Bold',
    marginBottom: 5,
  },
  summaryLabel: {
    fontSize: 9,
    lineHeight: 13,
    letterSpacing: 0.8,
    textAlign: 'center',
    color: '#81786F',
    fontFamily: 'Lato_700Bold',
  },
  completeNote: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    color: '#81786F',
    fontFamily: 'Lato_400Regular',
    marginBottom: 20,
  },
});
