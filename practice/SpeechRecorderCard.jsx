import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Speech from 'expo-speech';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';

const MICROPHONE = require('../assets/microphone.png');
const SPEAKER = require('../assets/speaker.png');
const MAX_ATTEMPTS = 2;

const normalizeSpokenText = value =>
  String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/\b([ld])'\s+/g, "$1'")
    .replace(/\bun'\s+/g, "un'")
    .replace(/[.,，。/#!$%^&*;:{}=\-_~()?！？…“”“”"]/g, '')
    .replace(/\s+/g, ' ');

const fallbackSpokenMatch = (candidate, target) =>
  normalizeSpokenText(candidate) === normalizeSpokenText(target);

export function SpeechRecorderCard({
  item,
  mode = 'speaking',
  speakItalian,
  stopItalianSpeech,
  autoPlayModel = false,
  onRate,
  compact = false,
  isAcceptableItalianAnswer,
}) {
  const [recognizing, setRecognizing] = useState(false);
  const [holding, setHolding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [recognitionError, setRecognitionError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [pendingResult, setPendingResult] = useState(null);
  const [pendingMetadata, setPendingMetadata] = useState(null);

  const targetRef = useRef(item?.italian || '');
  const attemptsRef = useRef(0);
  const sessionActiveRef = useRef(false);
  const nativeActiveRef = useRef(false);
  const heldRef = useRef(false);
  const startingRef = useRef(false);
  const requestRef = useRef(0);
  const stopRequestedRef = useRef(false);
  const latestResultRef = useRef(null);
  const completedSegmentsRef = useRef([]);
  const finalResultTimerRef = useRef(null);
  const modelTimerRef = useRef(null);

  const isShadowing = mode === 'shadowing';
  const itemKey = useMemo(
    () => `${item?.level || ''}|${item?.category || ''}|${item?.italian || ''}|${mode}`,
    [item, mode]
  );

  useEffect(() => {
    targetRef.current = item?.italian || '';
  }, [item?.italian]);

  useEffect(() => {
    attemptsRef.current = attempts;
  }, [attempts]);

  const clearFinalResultTimer = () => {
    if (finalResultTimerRef.current) clearTimeout(finalResultTimerRef.current);
    finalResultTimerRef.current = null;
  };

  const cancelCapture = () => {
    requestRef.current += 1;
    heldRef.current = false;
    startingRef.current = false;
    sessionActiveRef.current = false;
    stopRequestedRef.current = false;
    clearFinalResultTimer();
    if (modelTimerRef.current) clearTimeout(modelTimerRef.current);
    modelTimerRef.current = null;
    if (nativeActiveRef.current) {
      nativeActiveRef.current = false;
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch (_) {
        // The native session may already have ended.
      }
    }
  };

  const spokenAnswerIsCorrect = candidate => {
    const target = targetRef.current;
    if (!candidate || !target) return false;
    const candidateLoose = normalizeSpokenText(candidate);
    const targetLoose = normalizeSpokenText(target);
    try {
      if (isAcceptableItalianAnswer?.(candidate, target)) return true;
      if (isAcceptableItalianAnswer?.(candidateLoose, targetLoose)) return true;
    } catch (error) {
      console.warn('Unable to evaluate a spoken alternative:', error);
    }
    return fallbackSpokenMatch(candidate, target);
  };

  const finishRecognitionAttempt = event => {
    if (!sessionActiveRef.current || heldRef.current) return;
    clearFinalResultTimer();
    const alternatives = (event?.results || [])
      .map(result => ({
        transcript: String(result?.transcript || '').trim(),
        confidence: Number(result?.confidence || 0),
      }))
      .filter(result => result.transcript);

    sessionActiveRef.current = false;
    setRecognizing(false);
    setBusy(false);
    setInterimTranscript('');
    if (!alternatives.length) {
      setRecognitionError("I couldn't make out a clear Italian sentence. Press and hold to try again.");
      return;
    }

    const top = alternatives[0];
    const matched = alternatives.find(result => spokenAnswerIsCorrect(result.transcript));
    const nextAttempt = attemptsRef.current + 1;
    attemptsRef.current = nextAttempt;
    setAttempts(nextAttempt);
    setTranscript(matched?.transcript || top.transcript);
    setRecognitionError('');

    if (matched) {
      setFeedback('correct');
      setPendingResult('correct');
      setPendingMetadata({
        userAnswer: matched.transcript,
        confidence: matched.confidence,
        recognitionAlternatives: alternatives.map(result => result.transcript),
        attempts: nextAttempt,
      });
    } else if (nextAttempt < MAX_ATTEMPTS) {
      setFeedback('retry');
      setPendingResult(null);
      setPendingMetadata(null);
    } else {
      setFeedback('incorrect');
      setPendingResult('incorrect');
      setPendingMetadata({
        userAnswer: top.transcript,
        confidence: top.confidence,
        recognitionAlternatives: alternatives.map(result => result.transcript),
        attempts: nextAttempt,
      });
    }
  };

  useSpeechRecognitionEvent('start', () => {
    if (!sessionActiveRef.current) {
      try { ExpoSpeechRecognitionModule.abort(); } catch (_) {}
      return;
    }
    nativeActiveRef.current = true;
    if (!heldRef.current || stopRequestedRef.current) {
      // Release may arrive before the native start event.
      try { ExpoSpeechRecognitionModule.stop(); } catch (_) {}
      return;
    }
    setRecognizing(true);
    setBusy(false);
  });

  useSpeechRecognitionEvent('result', event => {
    if (!sessionActiveRef.current) return;
    const results = (event?.results || []).filter(result => result?.transcript?.trim());
    if (!results.length) return;
    // Android continuous recognition returns separate utterance segments.
    const prefix = completedSegmentsRef.current.join(' ');
    const combined = {
      ...event,
      results: results.map(result => ({
        ...result,
        transcript: [prefix, result.transcript.trim()].filter(Boolean).join(' '),
      })),
    };
    latestResultRef.current = combined;
    setInterimTranscript(combined.results[0].transcript);
    if (Platform.OS === 'android' && event.isFinal && heldRef.current) {
      completedSegmentsRef.current.push(results[0].transcript.trim());
    }
    // A pause or a final segment never checks the answer while the finger is down.
    if (stopRequestedRef.current && event.isFinal) finishRecognitionAttempt(combined);
  });

  useSpeechRecognitionEvent('nomatch', () => {
    if (!sessionActiveRef.current) return;
    if (heldRef.current) return;
    finishRecognitionAttempt(latestResultRef.current);
  });

  useSpeechRecognitionEvent('error', event => {
    if (event?.error === 'aborted' || !sessionActiveRef.current) return;
    nativeActiveRef.current = false;
    if (stopRequestedRef.current && latestResultRef.current?.results?.length) {
      finishRecognitionAttempt(latestResultRef.current);
      return;
    }
    clearFinalResultTimer();
    sessionActiveRef.current = false;
    heldRef.current = false;
    setHolding(false);
    setRecognizing(false);
    setBusy(false);
    setRecognitionError(event?.error === 'no-speech'
      ? "I didn't hear enough speech. Press and hold to try again."
      : 'Speech recognition could not complete that attempt. Press and hold to try again.');
  });

  useSpeechRecognitionEvent('end', () => {
    nativeActiveRef.current = false;
    setRecognizing(false);
    if (sessionActiveRef.current && !heldRef.current) {
      finishRecognitionAttempt(latestResultRef.current);
    } else if (!startingRef.current) {
      setBusy(false);
    }
  });

  useEffect(() => {
    cancelCapture();
    attemptsRef.current = 0;
    latestResultRef.current = null;
    completedSegmentsRef.current = [];
    setAttempts(0);
    setHolding(false);
    setRecognizing(false);
    setBusy(false);
    setPermissionDenied(false);
    setTranscript('');
    setInterimTranscript('');
    setFeedback(null);
    setRecognitionError('');
    setPendingResult(null);
    setPendingMetadata(null);

    if (autoPlayModel && isShadowing && item?.italian) {
      modelTimerRef.current = setTimeout(() => {
        modelTimerRef.current = null;
        if (!heldRef.current && !sessionActiveRef.current) speakItalian?.(item.italian);
      }, 260);
    }
    return cancelCapture;
  }, [itemKey]);

  const startRecognition = async () => {
    if (startingRef.current || sessionActiveRef.current || nativeActiveRef.current || busy || pendingResult) return;
    const request = ++requestRef.current;
    heldRef.current = true;
    startingRef.current = true;
    stopRequestedRef.current = false;
    latestResultRef.current = null;
    completedSegmentsRef.current = [];
    if (modelTimerRef.current) clearTimeout(modelTimerRef.current);
    modelTimerRef.current = null;
    setHolding(true);
    setBusy(true);
    setRecognitionError('');
    setFeedback(null);
    setTranscript('');
    setInterimTranscript('');
    const stillHeld = () => request === requestRef.current && heldRef.current;

    try {
      if (ExpoSpeechRecognitionModule.isRecognitionAvailable?.() === false) {
        setRecognitionError('Speech recognition is not available on this device.');
        return;
      }
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!stillHeld()) return;
      if (!permission?.granted) {
        setPermissionDenied(true);
        Alert.alert('Speech access needed',
          'Speaking practice needs microphone and speech-recognition access so the phone can check your Italian.');
        return;
      }
      await (stopItalianSpeech ? stopItalianSpeech() : Speech.stop());
      if (!stillHeld()) return;
      sessionActiveRef.current = true;
      nativeActiveRef.current = true;
      ExpoSpeechRecognitionModule.start({
        lang: 'it-IT',
        interimResults: true,
        continuous: true,
        maxAlternatives: 5,
        addsPunctuation: false,
      });
    } catch (error) {
      if (request !== requestRef.current) return;
      console.warn('Unable to start speech recognition:', error);
      sessionActiveRef.current = false;
      nativeActiveRef.current = false;
      setRecognitionError('Speech recognition could not start. Press and hold to try again.');
    } finally {
      if (request === requestRef.current) {
        startingRef.current = false;
        if (!sessionActiveRef.current) {
          heldRef.current = false;
          setHolding(false);
          setBusy(false);
        }
      }
    }
  };

  const stopRecognition = () => {
    heldRef.current = false;
    setHolding(false);
    if (startingRef.current && !sessionActiveRef.current) {
      // Permission/audio setup must not start a microphone after release.
      requestRef.current += 1;
      startingRef.current = false;
      setBusy(false);
      return;
    }
    if (!sessionActiveRef.current || stopRequestedRef.current) return;
    stopRequestedRef.current = true;
    setRecognizing(false);
    setBusy(true);
    if (!nativeActiveRef.current) {
      finishRecognitionAttempt(latestResultRef.current);
      return;
    }
    finalResultTimerRef.current = setTimeout(() => {
      if (!sessionActiveRef.current) return;
      finishRecognitionAttempt(latestResultRef.current);
      if (nativeActiveRef.current) {
        nativeActiveRef.current = false;
        try { ExpoSpeechRecognitionModule.abort(); } catch (_) {}
      }
    }, 2500);
    try {
      // stop() ends audio capture and asks the service for its final result.
      ExpoSpeechRecognitionModule.stop();
    } catch (error) {
      console.warn('Unable to stop speech recognition:', error);
      nativeActiveRef.current = false;
      finishRecognitionAttempt(latestResultRef.current);
    }
  };

  const tryAgain = () => {
    setFeedback(null);
    setTranscript('');
    setInterimTranscript('');
    setRecognitionError('');
    setPendingResult(null);
    setPendingMetadata(null);
    // The next attempt starts only with another press-and-hold gesture.
  };

  const playModel = () => {
    cancelCapture();
    setHolding(false);
    setRecognizing(false);
    setBusy(false);
    speakItalian?.(item?.italian);
  };

  const continueAfterCheck = () => {
    if (!pendingResult) return;
    onRate?.(pendingResult, pendingMetadata || {});
  };

  const promptTitle = isShadowing ? 'Listen and shadow' : 'Say it in Italian';
  const promptText = isShadowing
    ? 'Repeat the model. Your phone will check the Italian words it hears.'
    : item?.english || '';

  const heardText = transcript || interimTranscript;
  const showModel = isShadowing || feedback === 'correct' || feedback === 'incorrect';

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <Text style={styles.eyebrow}>{isShadowing ? 'SHADOW' : 'SPEAK'}</Text>
      <Text style={styles.title}>{promptTitle}</Text>
      <Text style={styles.prompt}>{promptText}</Text>

      {isShadowing ? (
        <View style={styles.targetBox}>
          <Text style={styles.targetItalian}>{item?.italian}</Text>
          <TouchableOpacity style={styles.modelButton} onPress={playModel}>
            <Image source={SPEAKER} style={styles.smallSpeaker} resizeMode="contain" />
            <Text style={styles.modelButtonText}>HEAR MODEL</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <TouchableOpacity
        style={[
          styles.micButton,
          recognizing && styles.micButtonRecording,
          ((busy && !holding) || permissionDenied || Boolean(pendingResult)) && styles.micButtonDisabled,
        ]}
        activeOpacity={0.84}
        disabled={(busy && !holding) || permissionDenied || Boolean(pendingResult)}
        onPressIn={startRecognition}
        onPressOut={stopRecognition}
        pressRetentionOffset={{ top: 24, bottom: 24, left: 24, right: 24 }}
        accessibilityRole="button"
        accessibilityLabel="Press and hold to speak Italian"
        accessibilityHint="Keep holding while you speak. Release to stop recording and check your answer."
      >
        <Image source={MICROPHONE} style={styles.microphone} resizeMode="contain" />
      </TouchableOpacity>

      <Text style={styles.recordingInstruction}>
        {holding
          ? busy
            ? 'Getting the microphone ready… keep holding.'
            : recognizing
              ? 'Listening… release to stop and check.'
              : 'Release to check your sentence.'
          : busy
            ? 'Checking your speech…'
            : pendingResult
              ? 'Your phone has checked this answer.'
              : feedback === 'retry'
                ? 'Press and hold the microphone to try again.'
                : 'Press and hold to speak. Release to check.'}
      </Text>

      {heardText ? (
        <View style={styles.heardBox}>
          <Text style={styles.heardLabel}>I HEARD</Text>
          <Text style={styles.heardText}>{heardText}</Text>
        </View>
      ) : null}

      {recognitionError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{recognitionError}</Text>
          {!permissionDenied ? (
            <TouchableOpacity style={styles.tryAgainButton} onPress={tryAgain}>
              <Text style={styles.tryAgainText}>TRY AGAIN</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {feedback === 'retry' ? (
        <View style={styles.feedbackBoxRetry}>
          <Text style={styles.feedbackTitleRetry}>NOT QUITE</Text>
          <Text style={styles.feedbackText}>
            The phone heard a different sentence. Give it one more try before the model answer is shown.
          </Text>
          <TouchableOpacity style={styles.tryAgainButton} onPress={tryAgain}>
            <Text style={styles.tryAgainText}>TRY AGAIN</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {feedback === 'correct' ? (
        <View style={styles.feedbackBoxCorrect}>
          <Text style={styles.feedbackTitleCorrect}>CORRECT</Text>
          <Text style={styles.feedbackText}>The recognized Italian matches the answer.</Text>
        </View>
      ) : null}

      {feedback === 'incorrect' ? (
        <View style={styles.feedbackBoxIncorrect}>
          <Text style={styles.feedbackTitleIncorrect}>NEEDS REVIEW</Text>
          <Text style={styles.feedbackText}>
            The phone heard a different Italian sentence on both attempts.
          </Text>
        </View>
      ) : null}

      {showModel && !isShadowing ? (
        <View style={styles.revealBox}>
          <Text style={styles.revealLabel}>MODEL ANSWER</Text>
          <Text style={styles.targetItalian}>{item?.italian}</Text>
        </View>
      ) : null}

      {pendingResult ? (
        <>
          <TouchableOpacity style={styles.modelButtonStandalone} onPress={playModel}>
            <Image source={SPEAKER} style={styles.smallSpeaker} resizeMode="contain" />
            <Text style={styles.modelButtonText}>HEAR MODEL</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.continueButton} onPress={continueAfterCheck}>
            <Text style={styles.continueButtonText}>NEXT</Text>
          </TouchableOpacity>
        </>
      ) : null}

      <Text style={styles.accuracyNote}>
        {isShadowing
          ? 'This checks the words the phone recognizes, not accent quality or rhythm.'
          : 'The app compares the phone’s Italian transcription with the accepted answer.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: '#FBF8F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DDD3C6',
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  cardCompact: {
    paddingHorizontal: 16,
    paddingVertical: 17,
  },
  eyebrow: {
    fontSize: 9,
    letterSpacing: 1.25,
    color: '#7B756D',
    fontFamily: 'Lato_700Bold',
    marginBottom: 5,
    textAlign: 'center',
  },
  title: {
    fontSize: 23,
    lineHeight: 29,
    color: '#2B2B2B',
    fontFamily: 'PlayfairDisplay_600SemiBold',
    textAlign: 'center',
    marginBottom: 8,
  },
  prompt: {
    fontSize: 16,
    lineHeight: 23,
    color: '#55514C',
    fontFamily: 'Lato_400Regular',
    textAlign: 'center',
    marginBottom: 16,
  },
  targetBox: {
    width: '100%',
    backgroundColor: '#EEF1E9',
    borderWidth: 1,
    borderColor: '#C9D3C5',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 18,
  },
  revealBox: {
    width: '100%',
    backgroundColor: '#EEF1E9',
    borderWidth: 1,
    borderColor: '#C9D3C5',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 12,
  },
  revealLabel: {
    fontSize: 9,
    letterSpacing: 1.1,
    color: '#6F7E6A',
    fontFamily: 'Lato_700Bold',
    marginBottom: 5,
  },
  targetItalian: {
    fontSize: 20,
    lineHeight: 27,
    color: '#274B3A',
    fontFamily: 'PlayfairDisplay_600SemiBold',
    textAlign: 'center',
  },
  modelButton: {
    marginTop: 10,
    minHeight: 36,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFCAB9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F8FAF5',
  },
  modelButtonStandalone: {
    alignSelf: 'center',
    marginTop: 12,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFCAB9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F8FAF5',
  },
  smallSpeaker: {
    width: 18,
    height: 18,
    tintColor: '#274B3A',
  },
  modelButtonText: {
    fontSize: 10,
    letterSpacing: 0.8,
    color: '#274B3A',
    fontFamily: 'Lato_700Bold',
  },
  micButton: {
    alignSelf: 'center',
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 1,
    borderColor: '#BFCAB9',
    backgroundColor: '#EEF1E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micButtonRecording: {
    backgroundColor: '#F4E5E1',
    borderColor: '#C79A8E',
  },
  micButtonDisabled: {
    opacity: 0.55,
  },
  microphone: {
    width: 54,
    height: 54,
  },
  recordingInstruction: {
    marginTop: 10,
    fontSize: 11,
    lineHeight: 16,
    color: '#777066',
    fontFamily: 'Lato_400Regular',
    textAlign: 'center',
  },
  heardBox: {
    marginTop: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD3C6',
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  heardLabel: {
    fontSize: 9,
    letterSpacing: 1,
    color: '#81796F',
    fontFamily: 'Lato_700Bold',
    marginBottom: 4,
  },
  heardText: {
    fontSize: 16,
    lineHeight: 22,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
  },
  errorBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#D9BDB5',
    backgroundColor: '#F7ECE8',
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#875D54',
    fontFamily: 'Lato_400Regular',
    textAlign: 'center',
  },
  feedbackBoxRetry: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#D8CDBA',
    backgroundColor: '#F7F1E7',
    borderRadius: 13,
    padding: 13,
  },
  feedbackBoxCorrect: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#B9C9B5',
    backgroundColor: '#EAF0E7',
    borderRadius: 13,
    padding: 13,
  },
  feedbackBoxIncorrect: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#D9BDB5',
    backgroundColor: '#F7ECE8',
    borderRadius: 13,
    padding: 13,
  },
  feedbackTitleRetry: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#8B7756',
    fontFamily: 'Lato_700Bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  feedbackTitleCorrect: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#557055',
    fontFamily: 'Lato_700Bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  feedbackTitleIncorrect: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#8C5F55',
    fontFamily: 'Lato_700Bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  feedbackText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#625D56',
    fontFamily: 'Lato_400Regular',
    textAlign: 'center',
  },
  tryAgainButton: {
    alignSelf: 'center',
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CFC3B0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  tryAgainText: {
    fontSize: 10,
    letterSpacing: 0.9,
    color: '#655B4A',
    fontFamily: 'Lato_700Bold',
  },
  continueButton: {
    width: '100%',
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 11,
  },
  continueButtonText: {
    fontSize: 11,
    letterSpacing: 1,
    color: '#F8F4EC',
    fontFamily: 'Lato_700Bold',
  },
  accuracyNote: {
    marginTop: 13,
    fontSize: 10,
    lineHeight: 15,
    color: '#8A837A',
    fontFamily: 'Lato_400Regular',
    textAlign: 'center',
  },
});
