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
import {
  buildMasteryCheckDeck,
  getMasteryModuleById,
  masteryLabelForScore,
} from './masteryModules';

const SPEAKER = require('../assets/speaker.png');
const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
const MASTERY_WRITE_ACCESSORY_ID = 'mastery-write-accent-accessory';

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

const cleanSentenceTokens = sentence =>
  String(sentence || '')
    .replace(/[.!?,;:]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

const activityLabel = activity => {
  if (activity === 'words') return 'WORD';
  if (activity === 'build') return 'BUILD';
  if (activity === 'write') return 'WRITE';
  if (activity === 'listen') return 'LISTEN';
  return 'CHECK';
};

export function MasteryCheckFlow({
  moduleId,
  attemptNumber = 1,
  learnerName = '',
  onComplete,
  onExit,
  onReviewResult,
  speakItalian,
  isAcceptableItalianAnswer,
  getAcceptedItalianAnswerNote,
}) {
  const module = getMasteryModuleById(moduleId);
  const [attemptSeed, setAttemptSeed] = useState(Math.max(1, Number(attemptNumber || 1)));
  const deck = useMemo(
    () => buildMasteryCheckDeck({ moduleId, attemptNumber: attemptSeed, learnerName }),
    [moduleId, attemptSeed, learnerName]
  );

  const [index, setIndex] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);
  const [builderTiles, setBuilderTiles] = useState([]);
  const [builderAnswer, setBuilderAnswer] = useState([]);
  const [writingInput, setWritingInput] = useState('');
  const [writingSelection, setWritingSelection] = useState({ start: 0, end: 0 });
  const [results, setResults] = useState([]);
  const [stage, setStage] = useState('session');
  const inputRef = useRef(null);
  const completionReportedRef = useRef(false);

  const current = deck[index] || null;
  const currentItem = current?.item || null;
  const currentActivity = current?.activity || null;

  const prepareCurrent = () => {
    setSubmitted(false);
    setWasCorrect(null);
    setSelectedOption(null);
    setWritingInput('');
    setWritingSelection({ start: 0, end: 0 });

    if (current?.activity === 'build') {
      const tokens = cleanSentenceTokens(current.item?.italian).map((text, tileIndex) => ({
        id: `${attemptSeed}-${index}-${tileIndex}-${Math.random()}`,
        text,
      }));
      setBuilderTiles(shuffle(tokens));
      setBuilderAnswer([]);
    } else {
      setBuilderTiles([]);
      setBuilderAnswer([]);
    }
  };

  useEffect(() => {
    if (!current || stage !== 'session') return undefined;
    prepareCurrent();

    let timer;
    if (current.activity === 'listen') {
      timer = setTimeout(() => speakItalian?.(current.item?.italian), 220);
    } else if (current.activity === 'write') {
      timer = setTimeout(() => inputRef.current?.focus(), 180);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [index, attemptSeed, stage]);

  const recordResult = correct => {
    if (!current || submitted) return;

    const result = {
      id: current.id,
      section: current.section,
      activity: current.activity,
      correct,
    };
    setResults(previous => [...previous, result]);
    setSubmitted(true);
    setWasCorrect(correct);

    onReviewResult?.(current.activity, current.item, correct ? 'correct' : 'incorrect', {
      source: 'mastery-check',
      targetAnswer: current.item?.italian,
    });

    if (correct) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  };

  const checkChoice = option => {
    if (submitted || !currentItem) return;
    setSelectedOption(option);
    recordResult(normalize(option) === normalize(currentItem.english));
  };

  const addBuilderTile = tile => {
    if (submitted) return;
    setBuilderTiles(previous => previous.filter(item => item.id !== tile.id));
    setBuilderAnswer(previous => [...previous, tile]);
  };

  const removeBuilderTile = tile => {
    if (submitted) return;
    setBuilderAnswer(previous => previous.filter(item => item.id !== tile.id));
    setBuilderTiles(previous => [...previous, tile]);
  };

  const checkBuild = () => {
    if (submitted || !builderAnswer.length || !currentItem) return;
    const answer = builderAnswer.map(tile => tile.text).join(' ');
    const correct = isAcceptableItalianAnswer
      ? isAcceptableItalianAnswer(answer, currentItem.italian)
      : normalize(answer) === normalize(currentItem.italian);
    recordResult(correct);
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
    if (submitted || !writingInput.trim() || !currentItem) return;
    const correct = isAcceptableItalianAnswer
      ? isAcceptableItalianAnswer(writingInput, currentItem.italian)
      : normalize(writingInput) === normalize(currentItem.italian);
    recordResult(correct);
  };

  const finishAttempt = nextResults => {
    const correct = nextResults.filter(result => result.correct).length;
    const total = nextResults.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    const lessonResults = {};

    nextResults.forEach(result => {
      if (!lessonResults[result.section]) {
        lessonResults[result.section] = { correct: 0, total: 0 };
      }
      lessonResults[result.section].total += 1;
      if (result.correct) lessonResults[result.section].correct += 1;
    });

    onComplete?.({
      score,
      correct,
      total,
      lessonResults,
      lastTakenAt: new Date().toISOString(),
    });
    completionReportedRef.current = true;
    setStage('complete');
  };

  const advance = () => {
    if (!submitted) return;
    const nextResults = results;
    if (index + 1 >= deck.length) {
      finishAttempt(nextResults);
      return;
    }
    setIndex(previous => previous + 1);
  };

  const retry = () => {
    completionReportedRef.current = false;
    setAttemptSeed(previous => previous + 1);
    setIndex(0);
    setResults([]);
    setStage('session');
  };

  const completedCorrect = results.filter(result => result.correct).length;
  const score = results.length ? Math.round((completedCorrect / results.length) * 100) : 0;

  if (!module) {
    return (
      <View style={styles.outer}>
        <View style={styles.container}>
          <View style={{ paddingHorizontal: 20, paddingTop: 54 }}>
            <View style={styles.headerRow}>
              <BackButton style={styles.backButton} onPress={onExit}>
                <Text style={styles.backText}>‹</Text>
              </BackButton>
              <Text style={styles.eyebrow}>MASTERY CHECK</Text>
              <View style={{ width: 48 }} />
            </View>
          </View>
          <View style={styles.emptyWrap}>
            <Text style={styles.title}>Mastery check unavailable</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={onExit}>
              <Text style={styles.primaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  if (stage === 'complete') {
    const finalCorrect = results.filter(result => result.correct).length;
    const finalScore = results.length ? Math.round((finalCorrect / results.length) * 100) : 0;
    const lessonRows = module.sections.map(section => {
      const sectionResults = results.filter(result => result.section === section);
      return {
        section,
        correct: sectionResults.filter(result => result.correct).length,
        total: sectionResults.length,
      };
    });

    return (
      <View style={styles.outer}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.headerRow}>
              <BackButton style={styles.backButton} onPress={onExit}>
                <Text style={styles.backText}>‹</Text>
              </BackButton>
              <Text style={styles.eyebrow}>MASTERY CHECK</Text>
              <View style={{ width: 48 }} />
            </View>
            <Text style={styles.eyebrow}>MASTERY CHECK COMPLETE</Text>
            <Text style={styles.title}>{module.title}</Text>

            <View style={styles.resultCard}>
              <Text style={styles.resultScore}>{finalScore}%</Text>
              <Text style={styles.resultLabel}>{masteryLabelForScore(finalScore)}</Text>
              <Text style={styles.resultDetail}>{finalCorrect} of {results.length} correct</Text>
            </View>

            <Text style={styles.sectionHeading}>LESSON CHECK</Text>
            <View style={styles.lessonCard}>
              {lessonRows.map((row, rowIndex) => (
                <View key={row.section} style={[styles.lessonRow, rowIndex > 0 && styles.lessonDivider]}>
                  <Text style={styles.lessonTitle}>{row.section}</Text>
                  <Text style={styles.lessonScore}>{row.correct}/{row.total}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.resultNote}>
              This is a short checkpoint, not a replay of the module. Retake it later if you want a fresh measure of what you still remember.
            </Text>

            <TouchableOpacity style={styles.primaryButton} onPress={onExit}>
              <Text style={styles.primaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryButton} onPress={retry}>
              <Text style={styles.secondaryButtonText}>CHECK AGAIN</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (!deck.length || !current) {
    return (
      <View style={styles.outer}>
        <View style={styles.container}>
          <View style={{ paddingHorizontal: 20, paddingTop: 54 }}>
            <View style={styles.headerRow}>
              <BackButton style={styles.backButton} onPress={onExit}>
                <Text style={styles.backText}>‹</Text>
              </BackButton>
              <Text style={styles.eyebrow}>MASTERY CHECK</Text>
              <View style={{ width: 48 }} />
            </View>
          </View>
          <View style={styles.emptyWrap}>
            <Text style={styles.title}>Not enough material yet</Text>
            <Text style={styles.intro}>This module does not have enough eligible review material for a mastery check.</Text>
            <TouchableOpacity style={styles.primaryButton} onPress={onExit}>
              <Text style={styles.primaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const progress = `${Math.round(((index + 1) / deck.length) * 100)}%`;
  const userBuildAnswer = builderAnswer.map(tile => tile.text).join(' ');
  const acceptedAlternativeNote = submitted && wasCorrect && (currentActivity === 'build' || currentActivity === 'write')
    ? getAcceptedItalianAnswerNote?.(
        currentActivity === 'build' ? userBuildAnswer : writingInput,
        currentItem?.italian
      )
    : null;

  return (
    <View style={styles.outer}>
      <View style={styles.container}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          <PinnedScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.headerRow}>
              <BackButton style={styles.backButton} onPress={onExit}>
                <Text style={styles.backText}>‹</Text>
              </BackButton>
              <Text style={styles.eyebrow}>MASTERY CHECK</Text>
              <Text style={styles.counter}>{index + 1}/{deck.length}</Text>
            </View>

            <Text style={styles.title}>{module.title}</Text>
            <Text style={styles.intro}>Two short checks from each lesson. No full lesson replay.</Text>

            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: progress }]} />
            </View>

            <View style={styles.promptCard}>
              <Text style={styles.activityLabel}>{activityLabel(currentActivity)} · {current.section}</Text>

              {currentActivity === 'words' ? (
                <>
                  <Text style={styles.italianPrompt}>{currentItem.italian}</Text>
                  <Text style={styles.promptInstruction}>Choose the meaning.</Text>
                  <View style={styles.optionsWrap}>
                    {(current.options || []).map(option => {
                      const selected = selectedOption === option;
                      const correctOption = normalize(option) === normalize(currentItem.english);
                      return (
                        <TouchableOpacity
                          key={option}
                          disabled={submitted}
                          style={[
                            styles.optionButton,
                            submitted && correctOption && styles.correctOption,
                            submitted && selected && !correctOption && styles.wrongOption,
                          ]}
                          onPress={() => checkChoice(option)}
                        >
                          <Text style={styles.optionText}>{option}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {currentActivity === 'build' ? (
                <>
                  <Text style={styles.englishPrompt}>{currentItem.english}</Text>
                  <Text style={styles.promptInstruction}>Build the Italian sentence.</Text>
                  <View style={styles.answerArea}>
                    {builderAnswer.length ? (
                      builderAnswer.map(tile => (
                        <TouchableOpacity key={tile.id} disabled={submitted} style={styles.answerTile} onPress={() => removeBuilderTile(tile)}>
                          <Text style={styles.tileText}>{tile.text}</Text>
                        </TouchableOpacity>
                      ))
                    ) : (
                      <Text style={styles.answerPlaceholder}>Tap the words below</Text>
                    )}
                  </View>
                  <View style={styles.tilesWrap}>
                    {builderTiles.map(tile => (
                      <TouchableOpacity key={tile.id} disabled={submitted} style={styles.tile} onPress={() => addBuilderTile(tile)}>
                        <Text style={styles.tileText}>{tile.text}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {!submitted ? (
                    <TouchableOpacity style={[styles.checkButton, !builderAnswer.length && styles.buttonDisabled]} disabled={!builderAnswer.length} onPress={checkBuild}>
                      <Text style={styles.checkButtonText}>CHECK</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              ) : null}

              {currentActivity === 'write' ? (
                <>
                  <Text style={styles.englishPrompt}>{currentItem.english}</Text>
                  <Text style={styles.promptInstruction}>Write it in Italian.</Text>
                  <TextInput
                    ref={inputRef}
                    value={writingInput}
                    selection={writingSelection}
                    onChangeText={setWritingInput}
                    onSelectionChange={event => setWritingSelection(event.nativeEvent.selection)}
                    editable={!submitted}
                    autoCorrect={false}
                    autoCapitalize="sentences"
                    spellCheck={false}
                    autoComplete="off"
                    textContentType="none"
                    style={styles.input}
                    placeholder="Type in Italian"
                    placeholderTextColor="#A39B90"
                    returnKeyType="done"
                    onSubmitEditing={checkWrite}
                    inputAccessoryViewID={
                      Platform.OS === 'ios' ? MASTERY_WRITE_ACCESSORY_ID : undefined
                    }
                  />
                  {!submitted ? (
                    Platform.OS === 'ios' ? (
                      <InputAccessoryView nativeID={MASTERY_WRITE_ACCESSORY_ID}>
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
                  {!submitted ? (
                    <TouchableOpacity style={[styles.checkButton, !writingInput.trim() && styles.buttonDisabled]} disabled={!writingInput.trim()} onPress={checkWrite}>
                      <Text style={styles.checkButtonText}>CHECK</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              ) : null}

              {currentActivity === 'listen' ? (
                <>
                  <TouchableOpacity style={styles.listenButton} onPress={() => speakItalian?.(currentItem.italian)}>
                    <Image source={SPEAKER} style={styles.speakerImage} resizeMode="contain" />
                    <Text style={styles.listenButtonText}>PLAY AGAIN</Text>
                  </TouchableOpacity>
                  <Text style={styles.promptInstruction}>Choose what you heard.</Text>
                  <View style={styles.optionsWrap}>
                    {(() => {
                      const correct = currentItem.english;
                      const alternatives = deck
                        .filter(entry => entry.item?.english && entry.id !== current.id)
                        .map(entry => entry.item.english)
                        .filter((value, optionIndex, array) => normalize(value) !== normalize(correct) && array.findIndex(v => normalize(v) === normalize(value)) === optionIndex)
                        .slice(0, 3);
                      const options = [correct, ...alternatives];
                      const rotated = options.length > 1 ? [...options.slice((index + attemptSeed) % options.length), ...options.slice(0, (index + attemptSeed) % options.length)] : options;
                      return rotated.map(option => {
                        const selected = selectedOption === option;
                        const correctOption = normalize(option) === normalize(correct);
                        return (
                          <TouchableOpacity
                            key={option}
                            disabled={submitted}
                            style={[
                              styles.optionButton,
                              submitted && correctOption && styles.correctOption,
                              submitted && selected && !correctOption && styles.wrongOption,
                            ]}
                            onPress={() => checkChoice(option)}
                          >
                            <Text style={styles.optionText}>{option}</Text>
                          </TouchableOpacity>
                        );
                      });
                    })()}
                  </View>
                </>
              ) : null}

              {submitted ? (
                <View style={[styles.feedbackBox, wasCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
                  <Text style={styles.feedbackTitle}>{wasCorrect ? 'Correct' : 'Not quite'}</Text>
                  {!wasCorrect ? (
                    <Text style={styles.feedbackText}>
                      {currentActivity === 'words' || currentActivity === 'listen'
                        ? `${currentItem.italian} = ${currentItem.english}`
                        : `Course answer: ${currentItem.italian}`}
                    </Text>
                  ) : null}
                  {acceptedAlternativeNote ? (
                    <Text style={styles.feedbackText}>{acceptedAlternativeNote}</Text>
                  ) : null}
                </View>
              ) : null}
            </View>

            {submitted ? (
              <TouchableOpacity style={styles.primaryButton} onPress={advance}>
                <Text style={styles.primaryButtonText}>{index + 1 >= deck.length ? 'SEE RESULT' : 'NEXT'}</Text>
              </TouchableOpacity>
            ) : null}

            <Text style={styles.runningScore}>Current score: {score}%</Text>
          </PinnedScrollView>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  outer: { flex: 1, backgroundColor: '#E8E2D5', alignItems: 'center' },
  container: { flex: 1, width: '100%', maxWidth: 440, backgroundColor: '#F4EFE6' },
  content: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 44 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 38 },
  backButton: { width: 38, height: 38, justifyContent: 'center' },
  backText: { fontSize: 34, lineHeight: 36, color: '#2B2B2B', fontFamily: 'Lato_400Regular' },
  eyebrow: { fontSize: 10, letterSpacing: 1.35, color: '#787167', fontFamily: 'Lato_700Bold' },
  counter: { width: 38, textAlign: 'right', fontSize: 11, color: '#80786E', fontFamily: 'Lato_700Bold' },
  title: { marginTop: 14, fontSize: 29, lineHeight: 36, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  intro: { marginTop: 7, fontSize: 14, lineHeight: 21, color: '#6D665E', fontFamily: 'Lato_400Regular' },
  progressTrack: { height: 6, borderRadius: 999, overflow: 'hidden', backgroundColor: '#DFD8CC', marginTop: 17 },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: '#789179' },
  promptCard: { marginTop: 20, backgroundColor: '#F9F6F0', borderRadius: 20, borderWidth: 1, borderColor: '#DCD3C7', padding: 17 },
  activityLabel: { fontSize: 9, letterSpacing: 1.2, color: '#7B746B', fontFamily: 'Lato_700Bold', marginBottom: 14 },
  italianPrompt: { fontSize: 28, lineHeight: 35, color: '#274B3A', fontFamily: 'PlayfairDisplay_600SemiBold' },
  englishPrompt: { fontSize: 20, lineHeight: 28, color: '#2F312E', fontFamily: 'PlayfairDisplay_600SemiBold' },
  promptInstruction: { marginTop: 7, marginBottom: 14, fontSize: 13, lineHeight: 19, color: '#7A736A', fontFamily: 'Lato_400Regular' },
  optionsWrap: { gap: 9 },
  optionButton: { minHeight: 52, borderRadius: 13, borderWidth: 1, borderColor: '#D8CFC3', backgroundColor: '#FFFFFF', paddingHorizontal: 13, justifyContent: 'center' },
  correctOption: { borderColor: '#95AB93', backgroundColor: '#EAF0E7' },
  wrongOption: { borderColor: '#C79C91', backgroundColor: '#F6EAE6' },
  optionText: { fontSize: 14, lineHeight: 20, color: '#393734', fontFamily: 'Lato_400Regular' },
  answerArea: { minHeight: 82, borderRadius: 14, borderWidth: 1, borderColor: '#D7CFC3', backgroundColor: '#FFFFFF', padding: 10, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', gap: 7 },
  answerPlaceholder: { fontSize: 13, color: '#A0978D', fontFamily: 'Lato_400Regular' },
  tilesWrap: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { borderRadius: 10, borderWidth: 1, borderColor: '#CDC4B8', backgroundColor: '#EFE9DF', paddingHorizontal: 11, paddingVertical: 9 },
  answerTile: { borderRadius: 10, borderWidth: 1, borderColor: '#AAB9A5', backgroundColor: '#EDF1EA', paddingHorizontal: 11, paddingVertical: 9 },
  tileText: { fontSize: 14, color: '#34332F', fontFamily: 'Lato_400Regular' },
  input: { minHeight: 56, borderRadius: 13, borderWidth: 1, borderColor: '#CDC4B8', backgroundColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 11, fontSize: 16, color: '#2F302D', fontFamily: 'Lato_400Regular' },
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
  checkButton: { marginTop: 14, minHeight: 50, borderRadius: 13, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center' },
  checkButtonText: { fontSize: 12, letterSpacing: 1, color: '#FFFFFF', fontFamily: 'Lato_700Bold' },
  buttonDisabled: { opacity: 0.42 },
  listenButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 13, borderWidth: 1, borderColor: '#CFC7BA', backgroundColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 10 },
  speakerImage: { width: 22, height: 22 },
  listenButtonText: { fontSize: 11, letterSpacing: 0.8, color: '#4D584B', fontFamily: 'Lato_700Bold' },
  feedbackBox: { marginTop: 15, borderRadius: 13, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 11 },
  feedbackCorrect: { borderColor: '#AFC0AA', backgroundColor: '#EDF2EA' },
  feedbackWrong: { borderColor: '#D4AEA4', backgroundColor: '#F8ECE8' },
  feedbackTitle: { fontSize: 13, color: '#403D38', fontFamily: 'Lato_700Bold' },
  feedbackText: { marginTop: 4, fontSize: 13, lineHeight: 19, color: '#625C54', fontFamily: 'Lato_400Regular' },
  primaryButton: { marginTop: 18, minHeight: 54, borderRadius: 15, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { fontSize: 12, letterSpacing: 1, color: '#FFFFFF', fontFamily: 'Lato_700Bold' },
  secondaryButton: { marginTop: 10, minHeight: 52, borderRadius: 15, borderWidth: 1, borderColor: '#BDB5A9', alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { fontSize: 12, letterSpacing: 1, color: '#5D5850', fontFamily: 'Lato_700Bold' },
  runningScore: { marginTop: 13, textAlign: 'center', fontSize: 11, color: '#938B81', fontFamily: 'Lato_400Regular' },
  resultCard: { marginTop: 22, borderRadius: 20, borderWidth: 1, borderColor: '#B8C6B3', backgroundColor: '#EDF2EA', alignItems: 'center', paddingVertical: 22, paddingHorizontal: 18 },
  resultScore: { fontSize: 44, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  resultLabel: { marginTop: 2, fontSize: 20, color: '#405840', fontFamily: 'PlayfairDisplay_600SemiBold' },
  resultDetail: { marginTop: 6, fontSize: 13, color: '#6A7467', fontFamily: 'Lato_400Regular' },
  sectionHeading: { marginTop: 24, marginBottom: 9, fontSize: 10, letterSpacing: 1.2, color: '#777066', fontFamily: 'Lato_700Bold' },
  lessonCard: { borderRadius: 17, borderWidth: 1, borderColor: '#DDD4C8', backgroundColor: '#F9F6F0', overflow: 'hidden' },
  lessonRow: { minHeight: 54, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lessonDivider: { borderTopWidth: 1, borderTopColor: '#E6DED3' },
  lessonTitle: { flex: 1, paddingRight: 12, fontSize: 13, lineHeight: 18, color: '#45413C', fontFamily: 'Lato_400Regular' },
  lessonScore: { fontSize: 13, color: '#274B3A', fontFamily: 'Lato_700Bold' },
  resultNote: { marginTop: 15, fontSize: 13, lineHeight: 20, color: '#746D64', fontFamily: 'Lato_400Regular' },
  emptyWrap: { flex: 1, paddingHorizontal: 20, justifyContent: 'center' },
});
