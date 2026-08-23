import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Image, PanResponder, Animated, InputAccessoryView } from 'react-native';
import Reanimated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { words } from './words';
import { sentences } from './sentences';
import { grammarNotes } from './grammarNotes';

// App assets (expected in ./assets/)
const APP_LOGO = require('./assets/logo.png');
const APP_SPEAKER = require('./assets/speaker.png');
const APP_STREAK_LAUREL = require('./assets/streak_laurel.png');
const APP_A1_ESSENTIALS = require('./assets/a1_essentials.png');
const APP_A1_ESSENTIALS_BADGE = require('./assets/ai_essentials_badge.png');
const APP_A1_COMPLETION = require('./assets/a1_completition.png');
const APP_DAILY_LIFE = require('./assets/daily_life.png');
const APP_PEOPLE_DESCRIPTIONS = require('./assets/people_descriptions.png');
const APP_DAILY_LIFE_BADGE = require('./assets/daily_life_badge.png');
const APP_GETTING_AROUND = require('./assets/getting_around.png');
const APP_GETTING_BADGE = require('./assets/getting_badge.png');
const APP_SHOPPING_SERVICES = require('./assets/shopping_services.png');
const APP_SHOPPING_BADGE = require('./assets/shopping_badge.png');
const APP_PLANS = require('./assets/plans.png');
const APP_PLANS_BADGE = APP_PLANS;
const APP_PEOPLE_BADGE = require('./assets/people_badge.png');

// All sections that make up the complete A1 course.
// This is used to detect the one-time full A1 completion celebration.
const A1_ALL_SECTIONS = [
  'Everyday Essentials',
  'Food & Drink',
  'People & Family',
  'At Home',
  'Around Town',
  'Simple Needs & Problems',
  'Daily Routine',
  'Time & Schedules',
  'Work & Study',
  'Free Time',
  'Appearance',
  'Personality',
  'Clothes & Colors',
  'Describing People',
  'Transport',
  'Directions',
  'Tickets & Stations',
  'Simple Travel',
  'Numbers & Prices',
  'In a Shop',
  'Clothes & Sizes',
  'Everyday Services',
  'Paying & Asking for Help',
  'Days & Dates',
  'Weather',
  'Making Plans',
  'Invitations & Responses',
  'Messages & Simple Communication',
];

import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { setAudioModeAsync } from 'expo-audio';
import { useFonts, PlayfairDisplay_400Regular, PlayfairDisplay_700Bold, PlayfairDisplay_400Regular_Italic } from '@expo-google-fonts/playfair-display';
import { Lato_400Regular, Lato_700Bold } from '@expo-google-fonts/lato';

const shuffleArray = (array) => {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export default function App() {
  let [fontsLoaded] = useFonts({
    PlayfairDisplay_400Regular,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_400Regular_Italic,
    Lato_400Regular,
    Lato_700Bold,
  });

  const [currentScreen, setCurrentScreen] = useState('auth'); 
  const [authMode, setAuthMode] = useState('login'); 
  const [selectedCategory, setSelectedCategory] = useState(null);

  const [wordIndex, setWordIndex] = useState(0);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [italianVoiceId, setItalianVoiceId] = useState(null);
  const [wordInput, setWordInput] = useState('');
  const [wordFeedback, setWordFeedback] = useState(null);
  const [completedModules, setCompletedModules] = useState([]);
  const [showA1Completion, setShowA1Completion] = useState(false);
  const [a1CompletionAwarded, setA1CompletionAwarded] = useState(false);
  
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [learnerName, setLearnerName] = useState('');
  
  const [learningTime, setLearningTime] = useState(0);

  // Streamlined A1 learning flow
  const [recognitionQueue, setRecognitionQueue] = useState([]);
  const [recognitionIndex, setRecognitionIndex] = useState(0);
  const [recognitionChoices, setRecognitionChoices] = useState([]);
  const [recognitionFeedback, setRecognitionFeedback] = useState(null);

  const [builderIndex, setBuilderIndex] = useState(0);
  const [builderQueue, setBuilderQueue] = useState([]);
  const [builderRetryQueue, setBuilderRetryQueue] = useState([]);
  const [builderRound, setBuilderRound] = useState(0);
  const [builderTiles, setBuilderTiles] = useState([]);
  const [builderAnswer, setBuilderAnswer] = useState([]);
  const [builderFeedback, setBuilderFeedback] = useState(null);
  const [activeGrammarNote, setActiveGrammarNote] = useState(null);
  const [wordOrderHint, setWordOrderHint] = useState(null);
  const [wordOrderHintLevel, setWordOrderHintLevel] = useState(0);

  const [writingIndex, setWritingIndex] = useState(0);
  const [inputSelection, setInputSelection] = useState({ start: 0, end: 0 });
  const [writingHint, setWritingHint] = useState(null);
  const [writingAttemptCount, setWritingAttemptCount] = useState(0);

  // Keep course cards compact until the learner opens one.
  const [expandedCollection, setExpandedCollection] = useState(null);
  const [expandedLevel, setExpandedLevel] = useState(null);

  const italianKeyboardAccessoryID = 'italian-accent-keyboard';

  // Swipe animation for Study Mode cards
  const cardTranslateX = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const swipeHintX = useRef(new Animated.Value(0)).current;

  // Reanimated values for collection-badge celebrations.
  const badgeScale = useSharedValue(0.78);
  const badgeOpacity = useSharedValue(0);
  const badgeTranslateY = useSharedValue(12);
  const badgeRotation = useSharedValue(-2);
  const badgeRingScale = useSharedValue(0.82);
  const badgeRingOpacity = useSharedValue(0);
  const badgeTextOpacity = useSharedValue(0);
  const badgeTextTranslateY = useSharedValue(8);

  // Larger animation values used only when the entire A1 course is completed.
  const a1BadgeScale = useSharedValue(0.46);
  const a1BadgeOpacity = useSharedValue(0);
  const a1BadgeTranslateY = useSharedValue(28);
  const a1BadgeRotation = useSharedValue(-8);
  const a1BurstScale = useSharedValue(0.55);
  const a1BurstOpacity = useSharedValue(0);
  const a1TextOpacity = useSharedValue(0);
  const a1TextTranslateY = useSharedValue(14);
  const a1SummaryOpacity = useSharedValue(0);
  const a1ButtonOpacity = useSharedValue(0);

  const badgeCelebratedRef = useRef(false);

  const badgeImageAnimatedStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [
      { translateY: badgeTranslateY.value },
      { scale: badgeScale.value },
      { rotate: `${badgeRotation.value}deg` },
    ],
  }));

  const badgeRingAnimatedStyle = useAnimatedStyle(() => ({
    opacity: badgeRingOpacity.value,
    transform: [{ scale: badgeRingScale.value }],
  }));

  const badgeTextAnimatedStyle = useAnimatedStyle(() => ({
    opacity: badgeTextOpacity.value,
    transform: [{ translateY: badgeTextTranslateY.value }],
  }));

  const a1BadgeAnimatedStyle = useAnimatedStyle(() => ({
    opacity: a1BadgeOpacity.value,
    transform: [
      { translateY: a1BadgeTranslateY.value },
      { scale: a1BadgeScale.value },
      { rotate: `${a1BadgeRotation.value}deg` },
    ],
  }));

  const a1BurstAnimatedStyle = useAnimatedStyle(() => ({
    opacity: a1BurstOpacity.value,
    transform: [{ scale: a1BurstScale.value }],
  }));

  const a1TextAnimatedStyle = useAnimatedStyle(() => ({
    opacity: a1TextOpacity.value,
    transform: [{ translateY: a1TextTranslateY.value }],
  }));

  const a1SummaryAnimatedStyle = useAnimatedStyle(() => ({
    opacity: a1SummaryOpacity.value,
  }));

  const a1ButtonAnimatedStyle = useAnimatedStyle(() => ({
    opacity: a1ButtonOpacity.value,
  }));

  const inputRef = useRef(null);
  const wordInputRef = useRef(null);

  const getSentenceInsight = (italian = '') => {
    const normalized = italian
      .trim()
      .toLowerCase()
      .replace(/[.!?,;:]/g, '');

    if (normalized.startsWith('ho bisogno di ')) {
      return 'Literally: “I have need of …” Italian uses avere (to have) in this expression.';
    }

    if (normalized === 'ho fame') {
      return 'Literally: “I have hunger.” Italian uses avere rather than “to be hungry.”';
    }

    if (normalized === 'ho sete') {
      return 'Literally: “I have thirst.” Italian uses avere rather than “to be thirsty.”';
    }

    if (normalized.startsWith('mi chiamo ')) {
      return 'Literally: “I call myself …” Learn mi chiamo as the natural way to say “My name is …”';
    }

    if (normalized.includes(' si chiama ')) {
      return 'Si chiama uses the idea of “calls himself / herself.” It is the natural way to say someone’s name.';
    }

    if (normalized.startsWith("c'è ")) {
      return 'C’è is the everyday way to say “there is.”';
    }

    if (normalized.startsWith("dov'è ")) {
      return 'Dov’è combines dove + è: literally “where is.”';
    }

    if (normalized.includes('ho bisogno di')) {
      return 'Ho bisogno di literally means “I have need of.”';
    }

    if (normalized.includes(' a casa')) {
      return 'A casa means “at home / home.” Italian often uses a where English may not.';
    }

    if (normalized.includes(' alle ')) {
      return 'Alle is the normal way to say “at” with clock times.';
    }

    if (normalized.includes(' e mezza')) {
      return 'E mezza means “and a half,” so it is used for “half past.”';
    }

    if (normalized.includes(' in treno')) {
      return 'In treno means “by train.” Italian often uses in for transport.';
    }

    if (normalized.includes(' a scuola')) {
      return 'A scuola means “at school.” Italian often says this without an article.';
    }

    if (normalized.includes(' sul ')) {
      return 'Sul is a contraction of su + il and means “on the.”';
    }

    if (normalized.includes(' nel ')) {
      return 'Nel is a contraction of in + il and means “in the.”';
    }

    if (normalized.includes('ha i capelli')) {
      return 'Italian normally uses the definite article with body parts: ha i capelli = “has hair.”';
    }

    if (normalized.includes('ha gli occhi')) {
      return 'Italian normally uses the definite article with body parts: ha gli occhi = “has eyes.”';
    }

    if (normalized.includes('indossa ')) {
      return 'Indossa is a useful everyday form meaning “he/she wears” or “is wearing.”';
    }

    if (normalized.includes(' a piedi')) {
      return 'A piedi is the fixed everyday expression for “on foot.”';
    }

    if (
      normalized.includes(' in macchina') ||
      normalized.includes(' in autobus') ||
      normalized.includes(' in treno') ||
      normalized.includes(' in metro') ||
      normalized.includes(' in bicicletta') ||
      normalized.includes(' in taxi')
    ) {
      return 'Italian commonly uses in with most transport: in macchina, in autobus, in treno, in metro, in bicicletta, in taxi. The common exception here is a piedi.';
    }

    if (normalized.includes(' per roma')) {
      return 'With a destination, per can mean “for / to”: parto per Roma = “I leave for Rome.”';
    }

    if (/\b(due|tre|cinque|dieci|venti|cinquanta|cento) euro\b/.test(normalized)) {
      return 'Euro stays unchanged after numbers in Italian: due euro, venti euro, cento euro.';
    }

    if (normalized.includes('mi sta bene')) {
      return 'Mi sta bene is a fixed expression meaning that something fits or looks good on you.';
    }

    if (/\b(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\b/.test(normalized)) {
      return 'With a specific day, Italian normally uses the day directly: lunedì, venerdì, domenica — no word for English “on.”';
    }

    if (normalized.includes('fa caldo')) {
      return 'Italian uses fare in this weather expression: fa caldo literally works like “it makes heat,” but naturally means “it’s hot.”';
    }

    if (normalized.includes('fa freddo')) {
      return 'Italian uses fare in this weather expression: fa freddo naturally means “it’s cold.”';
    }

    if (normalized.includes('andiamo ')) {
      return 'Andiamo literally means “we go,” but it is also the normal everyday way to suggest “shall we go?” or “let’s go.”';
    }

    if (normalized.includes('ci vediamo')) {
      return 'Ci vediamo literally means “we see each other.” In everyday Italian it is used for “see you” or arranging to meet.';
    }

    if (normalized.startsWith('ti chiamo') || normalized.startsWith('ti scrivo')) {
      return 'Italian often uses the present tense for a clear near-future plan: ti chiamo dopo = “I’ll call you later.”';
    }

    if (normalized === 'pronto') {
      return 'Pronto? is the standard Italian greeting when answering the phone.';
    }

    return null;
  };


  useEffect(() => {
    (async () => {
      try {
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, staysActiveInBackground: false });
      } catch (e) {}

      try {
        const voices = await Speech.getAvailableVoicesAsync();
        const italianVoices = voices.filter(v => v.language && v.language.toLowerCase().startsWith('it'));
        const bestVoice = italianVoices.find(v => v.name && v.name.toLowerCase().includes('federica')) || italianVoices[0];
        if (bestVoice) setItalianVoiceId(bestVoice.identifier);
      } catch (e) {}
    })();
  }, []);

  useEffect(() => {
    let timer;

    const learningScreens = [
      'learnWords',
      'recognizeWords',
      'buildSentences',
      'sentenceWriting',
    ];

    if (learningScreens.includes(currentScreen)) {
      timer = setInterval(() => {
        setLearningTime(prev => prev + 1);
      }, 1000);
    }

    return () => clearInterval(timer);
  }, [currentScreen]);

  useEffect(() => {
    const a1EssentialsSections = [
      'Everyday Essentials',
      'Food & Drink',
      'People & Family',
      'At Home',
      'Around Town',
      'Simple Needs & Problems',
    ];

    const dailyLifeSections = [
      'Daily Routine',
      'Time & Schedules',
      'Work & Study',
      'Free Time',
    ];

    const peopleDescriptionsSections = [
      'Appearance',
      'Personality',
      'Clothes & Colors',
      'Describing People',
    ];

    const gettingAroundSections = [
      'Transport',
      'Directions',
      'Tickets & Stations',
      'Simple Travel',
    ];

    const shoppingServicesSections = [
      'Numbers & Prices',
      'In a Shop',
      'Clothes & Sizes',
      'Everyday Services',
      'Paying & Asking for Help',
    ];

    const plansCommunicationSections = [
      'Days & Dates',
      'Weather',
      'Making Plans',
      'Invitations & Responses',
      'Messages & Simple Communication',
    ];

    const earnedEssentialsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Simple Needs & Problems' &&
      a1EssentialsSections.every(section => completedModules.includes(section));

    const earnedDailyLifeBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Free Time' &&
      dailyLifeSections.every(section => completedModules.includes(section));

    const earnedPeopleDescriptionsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Describing People' &&
      peopleDescriptionsSections.every(section => completedModules.includes(section));

    const earnedGettingAroundBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Simple Travel' &&
      gettingAroundSections.every(section => completedModules.includes(section));

    const earnedShoppingServicesBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Paying & Asking for Help' &&
      shoppingServicesSections.every(section => completedModules.includes(section));

    const earnedPlansCommunicationBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Messages & Simple Communication' &&
      plansCommunicationSections.every(section => completedModules.includes(section));

    const badgeEarned =
      earnedEssentialsBadge ||
      earnedDailyLifeBadge ||
      earnedPeopleDescriptionsBadge ||
      earnedGettingAroundBadge ||
      earnedShoppingServicesBadge ||
      earnedPlansCommunicationBadge;

    if (currentScreen !== 'sectionComplete' || badgeCelebratedRef.current) return;
    if (!showA1Completion && !badgeEarned) return;

    badgeCelebratedRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Give the new screen and badge image a moment to render before the
    // animation starts. This is especially useful in Expo Go / slower reloads.
    const celebrationStartDelay = 700;

    if (showA1Completion) {
      // Full A1 completion: intentionally larger and more ceremonial.
      a1BadgeScale.value = 0.46;
      a1BadgeOpacity.value = 0;
      a1BadgeTranslateY.value = 28;
      a1BadgeRotation.value = -8;
      a1BurstScale.value = 0.55;
      a1BurstOpacity.value = 0;
      a1TextOpacity.value = 0;
      a1TextTranslateY.value = 14;
      a1SummaryOpacity.value = 0;
      a1ButtonOpacity.value = 0;

      a1BadgeOpacity.value = withDelay(
        celebrationStartDelay,
        withTiming(1, {
          duration: 260,
          easing: Easing.out(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      );

      a1BadgeTranslateY.value = withDelay(
        celebrationStartDelay,
        withSpring(0, {
          damping: 13,
          stiffness: 115,
          mass: 0.9,
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      );

      a1BadgeScale.value = withDelay(
        celebrationStartDelay,
        withSequence(
          withSpring(1.14, {
            damping: 9,
            stiffness: 120,
            mass: 0.85,
            reduceMotion: ReduceMotion.System,
          }),
          withSpring(1, {
            damping: 14,
            stiffness: 165,
            mass: 0.8,
            reduceMotion: ReduceMotion.System,
          })
        ),
        ReduceMotion.System
      );

      a1BadgeRotation.value = withDelay(
        celebrationStartDelay,
        withSequence(
          withTiming(5, {
            duration: 180,
            easing: Easing.out(Easing.cubic),
            reduceMotion: ReduceMotion.System,
          }),
          withTiming(-2.5, {
            duration: 160,
            easing: Easing.inOut(Easing.quad),
            reduceMotion: ReduceMotion.System,
          }),
          withTiming(0, {
            duration: 170,
            easing: Easing.out(Easing.quad),
            reduceMotion: ReduceMotion.System,
          })
        ),
        ReduceMotion.System
      );

      a1BurstOpacity.value = withDelay(
        celebrationStartDelay,
        withSequence(
          withTiming(0.9, {
            duration: 180,
            reduceMotion: ReduceMotion.System,
          }),
          withDelay(
            220,
            withTiming(0, {
              duration: 520,
              reduceMotion: ReduceMotion.System,
            }),
            ReduceMotion.System
          )
        ),
        ReduceMotion.System
      );

      a1BurstScale.value = withDelay(
        celebrationStartDelay,
        withTiming(1.35, {
          duration: 820,
          easing: Easing.out(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      );

      a1TextOpacity.value = withDelay(
        celebrationStartDelay + 480,
        withTiming(1, {
          duration: 320,
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      );
      a1TextTranslateY.value = withDelay(
        celebrationStartDelay + 480,
        withTiming(0, {
          duration: 360,
          easing: Easing.out(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      );
      a1SummaryOpacity.value = withDelay(
        celebrationStartDelay + 720,
        withTiming(1, {
          duration: 300,
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      );
      a1ButtonOpacity.value = withDelay(
        celebrationStartDelay + 900,
        withTiming(1, {
          duration: 280,
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      );

      return;
    }

    // Collection badge: a smaller, restrained pop.
    badgeScale.value = 0.78;
    badgeOpacity.value = 0;
    badgeTranslateY.value = 12;
    badgeRotation.value = -2;
    badgeRingScale.value = 0.82;
    badgeRingOpacity.value = 0;
    badgeTextOpacity.value = 0;
    badgeTextTranslateY.value = 8;

    badgeOpacity.value = withDelay(
      celebrationStartDelay,
      withTiming(1, {
        duration: 190,
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );

    badgeTranslateY.value = withDelay(
      celebrationStartDelay,
      withSpring(0, {
        damping: 16,
        stiffness: 180,
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );

    badgeScale.value = withDelay(
      celebrationStartDelay,
      withSpring(1, {
        damping: 12,
        stiffness: 185,
        mass: 0.75,
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );

    badgeRotation.value = withDelay(
      celebrationStartDelay,
      withTiming(0, {
        duration: 260,
        easing: Easing.out(Easing.quad),
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );

    badgeRingOpacity.value = withDelay(
      celebrationStartDelay,
      withSequence(
        withTiming(0.34, {
          duration: 150,
          reduceMotion: ReduceMotion.System,
        }),
        withTiming(0, {
          duration: 390,
          reduceMotion: ReduceMotion.System,
        })
      ),
      ReduceMotion.System
    );

    badgeRingScale.value = withDelay(
      celebrationStartDelay,
      withTiming(1.24, {
        duration: 540,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );

    badgeTextOpacity.value = withDelay(
      celebrationStartDelay + 250,
      withTiming(1, {
        duration: 260,
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );

    badgeTextTranslateY.value = withDelay(
      celebrationStartDelay + 250,
      withTiming(0, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );
  }, [currentScreen, selectedCategory, completedModules, showA1Completion]);

  // Build stable multiple-choice options only when the question changes.
  useEffect(() => {
    if (currentScreen !== 'sectionComplete') {
      badgeCelebratedRef.current = false;
      setShowA1Completion(false);
    }
  }, [currentScreen]);

  useEffect(() => {
    if (currentScreen !== 'recognizeWords' || recognitionQueue.length === 0) return;

    const target = recognitionQueue[recognitionIndex];
    if (!target) return;

    const pool = words
      .filter(w => w.category === selectedCategory && w.italian !== target.italian);

    setRecognitionChoices(
      shuffleArray([target, ...shuffleArray(pool).slice(0, 3)])
    );
  }, [currentScreen, recognitionIndex, recognitionQueue, selectedCategory]);


  useEffect(() => {
    if (currentScreen !== 'buildSentences' || builderQueue.length === 0) return;

    const target = builderQueue[builderIndex];
    if (!target) return;

    const personalizedItalian = personalizeText(target.italian);

    const tokens = personalizedItalian
      .replace(/[.!?,;:]/g, '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const vocabularyPool = [
      ...new Set(
        words
          .filter(w => w.category === selectedCategory)
          .flatMap(w =>
            w.italian
              .replace(/[.!?,;:]/g, '')
              .toLowerCase()
              .split(/\s+/)
              .filter(token => token && token !== '/')
          )
      ),
    ].filter(word => !tokens.includes(word));

    const distractorCount = builderIndex < 2 ? 0 : builderIndex < 4 ? 1 : 2;
    const distractors = shuffleArray(vocabularyPool).slice(
      0,
      Math.min(distractorCount, vocabularyPool.length)
    );

    setBuilderTiles(shuffleArray([...tokens, ...distractors]));
    setBuilderAnswer([]);
    setBuilderFeedback(null);
    setActiveGrammarNote(null);

    // Do not show word-order hints before the learner has attempted the sentence.
    setWordOrderHint(null);
    setWordOrderHintLevel(0);
  }, [
    currentScreen,
    builderIndex,
    builderQueue,
    selectedCategory,
    learnerName,
  ]);

  // Automatically pronounce each word when it appears in Study Mode.
  useEffect(() => {
    if (currentScreen !== 'learnWords') return;

    const studyWords = words.filter(w => w.category === selectedCategory);
    const currentWord = studyWords[wordIndex];

    if (!currentWord || isMuted) return;

    // Punctuation helps iOS TTS treat very short entries such as "è" as a word.
    const speechText = currentWord.speech || `${currentWord.italian}.`;

    Speech.stop();
    Speech.speak(speechText, {
      language: 'it-IT',
      voice: italianVoiceId || undefined,
      rate: 0.88,
    });
  }, [wordIndex, currentScreen, selectedCategory, italianVoiceId, isMuted]);


  useEffect(() => {
    if (currentScreen !== 'learnWords' || wordIndex !== 0) {
      swipeHintX.setValue(0);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(swipeHintX, {
          toValue: 14,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(swipeHintX, {
          toValue: -14,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(swipeHintX, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [currentScreen, wordIndex, swipeHintX]);

  if (!fontsLoaded) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#1F403A" />
      </View>
    );
  }

  const speakItalian = (text) => {
    if (isMuted || !text) return;
    Speech.stop();
    Speech.speak(text, { language: 'it-IT', voice: italianVoiceId || undefined, rate: 0.92 });
  };

  const speakWord = (word) => {
    if (isMuted || !word) return;
    const speechText = word.speech || `${word.italian}.`;
    Speech.stop();
    Speech.speak(speechText, {
      language: 'it-IT',
      voice: italianVoiceId || undefined,
      rate: 0.88,
    });
  };

  const capitalizeFirst = (text) => text ? text.charAt(0).toUpperCase() + text.slice(1) : '';

  const displayName = learnerName.trim() || 'Giorgio';

  const personalizeText = (text = '') =>
    text.replace(/\{name\}/g, displayName);

  // Normalize typed answers before comparing them.
  // iOS/macOS often converts a straight apostrophe (') into a smart one (’),
  // so l'appuntamento and l’appuntamento should be treated as identical.
  const normalizeAnswerText = (value = '') =>
    value
      .normalize('NFC')
      .trim()
      .toLowerCase()
      .replace(/[’‘‛`´]/g, "'")
      .replace(/[.,\/#!$%\^&\*;:{}=\-_~()?]/g, '')
      .replace(/\s+/g, ' ');



  const getWritingHint = (userText = '', targetText = '', attempt = 1) => {
    const user = normalizeAnswerText(userText);
    const target = normalizeAnswerText(targetText);

    const genderPairs = [
      ['un ', 'una '],
      ['una ', 'un '],
      ['il ', 'la '],
      ['la ', 'il '],
      ['mio ', 'mia '],
      ['mia ', 'mio '],
      ['questo ', 'questa '],
      ['questa ', 'questo '],
      ['quello ', 'quella '],
      ['quella ', 'quello '],
    ];

    const adjectivePairs = [
      ['alto', 'alta'],
      ['basso', 'bassa'],
      ['simpatico', 'simpatica'],
      ['tranquillo', 'tranquilla'],
      ['timido', 'timida'],
      ['serio', 'seria'],
      ['rosso', 'rossa'],
      ['nero', 'nera'],
      ['bianco', 'bianca'],
      ['medio', 'media'],
      ['stretto', 'stretta'],
      ['largo', 'larga'],
      ['lungo', 'lunga'],
      ['corto', 'corta'],
      ['sbagliato', 'sbagliata'],
      ['prossimo', 'prossima'],
      ['nuvoloso', 'nuvolosa'],
    ];

    if (
      genderPairs.some(([correct, wrong]) =>
        target.includes(correct) && user.includes(wrong)
      )
    ) {
      return attempt >= 2
        ? 'Look again at the noun’s masculine or feminine label and make the article or possessive agree with it.'
        : 'Check the noun’s gender.';
    }

    if (
      adjectivePairs.some(([masculine, feminine]) =>
        (target.includes(masculine) && user.includes(feminine)) ||
        (target.includes(feminine) && user.includes(masculine))
      )
    ) {
      return attempt >= 2
        ? 'The adjective ending must agree with the person or noun: -o for masculine here, -a for feminine here.'
        : 'Check the adjective ending.';
    }

    if (
      (target.includes("l'") || target.includes("un'")) &&
      !user.includes("l'") &&
      !user.includes("un'")
    ) {
      return attempt >= 2
        ? 'Before a vowel, an article may shorten with an apostrophe.'
        : 'Remember what happens to the article before a vowel.';
    }

    if (target.includes('non ') && user.includes(' non') && !user.startsWith('non ')) {
      return attempt >= 2
        ? 'In this sentence, non goes directly before the verb.'
        : 'Check where non goes in a negative sentence.';
    }

    if (
      (target.includes('mio ') || target.includes('mia ')) &&
      (user.includes('mio ') || user.includes('mia '))
    ) {
      return attempt >= 2
        ? 'The possessive must agree with the noun: masculine or feminine.'
        : 'Check that the possessive agrees with the noun.';
    }

    const weekdayPattern = '(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)';
    const targetHasWeekday = new RegExp(`\\b${weekdayPattern}\\b`).test(target);
    const userAddsDayPreposition = new RegExp(`\\b(a|in|su)\\s+${weekdayPattern}\\b`).test(user);

    if (targetHasWeekday && userAddsDayPreposition) {
      return attempt >= 2
        ? 'For a specific day, Italian normally says the day directly: lunedì, venerdì, domenica — without “on.”'
        : 'Italian does not normally add a word for English “on” before a specific day.';
    }

    const targetWords = target.split(' ');
    const userWords = user.split(' ');
    const articles = ['il', 'la', 'un', 'una', "l'", "un'"];

    if (
      articles.some(article =>
        targetWords.some(word => word === article || word.startsWith(article))
      ) &&
      userWords.length < targetWords.length
    ) {
      return attempt >= 2
        ? 'Compare the noun phrase carefully. A small article is missing.'
        : 'Is an article needed here?';
    }

    const sortedUser = [...userWords].sort().join('|');
    const sortedTarget = [...targetWords].sort().join('|');

    if (sortedUser === sortedTarget && user !== target) {
      return attempt >= 2
        ? 'You have the right words. Put them in the Italian word order.'
        : 'Check the word order.';
    }

    return attempt >= 3
      ? 'Compare the sentence one chunk at a time: verb, article, noun, then any extra information.'
      : attempt === 2
        ? 'Check the small grammar words as well as the vocabulary.'
        : 'Look closely at the grammar pattern from the earlier exercises.';
  };

  const normalizeGrammarToken = (token = '') =>
    token
      .normalize('NFC')
      .toLowerCase()
      .replace(/[’‘‛`´]/g, "'")
      .replace(/[.,!?;:]/g, '');

  const getGrammarInfo = (token = '') => {
    const normalized = normalizeGrammarToken(token);

    if (grammarNotes[normalized]) {
      return { key: normalized, note: grammarNotes[normalized] };
    }

    // Handle elisions that stay attached to the following noun, e.g. l'acqua / un'acqua.
    const prefixKey = Object.keys(grammarNotes).find(
      key => key.endsWith("'") && normalized.startsWith(key)
    );

    if (prefixKey) {
      return { key: prefixKey, note: grammarNotes[prefixKey] };
    }

    return null;
  };


  const getMissingGrammarHint = (targetSentence = '', answerWords = []) => {
    const targetTokens = targetSentence
      .replace(/[.!?,;:]/g, '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const answerTokens = answerWords
      .map(word => normalizeGrammarToken(word))
      .filter(Boolean);

    // Compare token counts so repeated grammar words (e.g. "per ... per favore")
    // are handled correctly rather than treated as one occurrence.
    const answerCounts = answerTokens.reduce((counts, token) => {
      counts[token] = (counts[token] || 0) + 1;
      return counts;
    }, {});

    for (const token of targetTokens) {
      const grammarInfo = getGrammarInfo(token);

      if (answerCounts[token] > 0) {
        answerCounts[token] -= 1;
        continue;
      }

      if (grammarInfo) {
        return grammarInfo;
      }
    }

    return null;
  };


  const getWordOrderHintForSentence = (sentence = '') => {
    const normalized = sentence.toLowerCase().replace(/[.!?,;:]/g, '');

    // A1 adjective placement: most basic descriptive adjectives follow the noun.
    if (/\b(libro|casa|borsa|porta|tavolo|caffè)\s+(grande|piccolo|piccola)\b/.test(normalized)) {
      return {
        short: 'In Italian, the noun usually comes before a basic descriptive adjective.',
        example: 'libro grande · casa piccola',
      };
    }

    // "vorrei + thing" structure.
    if (/\bvorrei\b/.test(normalized)) {
      return {
        short: 'Vorrei comes before the thing you would like.',
        example: 'vorrei un caffè · vorrei un\'acqua',
      };
    }

    // Basic question pattern.
    if (/\bcome\s+stai\b/.test(normalized)) {
      return {
        short: 'Italian question words usually come before the verb.',
        example: null,
      };
    }

    // "dov'è" asks where one singular place/thing is.
    if (/\bdov['’]?è\b/.test(normalized)) {
      return {
        short: 'Dov’è means “where is.” It comes before the place or thing you are asking about.',
        example: 'dov’è + noun',
      };
    }

    // "ho bisogno di" is a fixed expression for "I need."
    if (/\bho\s+bisogno\s+di\b/.test(normalized)) {
      return {
        short: 'Ho bisogno di is a fixed expression meaning “I need.”',
        example: 'ho bisogno di + noun',
      };
    }

    // "non" comes directly before the verb.
    if (/\bnon\s+(capisco|so|posso)\b/.test(normalized)) {
      return {
        short: 'Italian usually places non directly before the verb.',
        example: 'non + verb',
      };
    }

    // English uses "on" before a weekday; Italian normally does not.
    if (/\b(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)\b/.test(normalized)) {
      return {
        short: 'With a specific day, Italian normally uses the day directly — no word for English “on.”',
        example: 'lunedì · venerdì · domenica',
      };
    }

    // Daily routine sentences often follow subject + verb + time/place.
    if (/\b(mangio|bevo|lavoro|studio|vado|torno|dormo)\b/.test(normalized)) {
      return {
        short: 'In a simple routine sentence, the verb usually comes before the time or place information.',
        example: 'verb + time/place',
      };
    }

    // "vado a" is a useful movement chunk.
    if (/\bvado\s+a\b/.test(normalized)) {
      return {
        short: 'Vado a means “I go to.” Learn it as one useful movement pattern.',
        example: 'vado a + place',
      };
    }

    // "c'è" introduces one thing that is present.
    if (/\bc['’]?è\b/.test(normalized)) {
      return {
        short: 'C’è means “there is.” It comes before the thing you are introducing.',
        example: 'c’è + noun',
      };
    }

    // Simple adjective placement after a noun.
    if (/\b(grande|piccola|piccolo)\b/.test(normalized)) {
      return {
        short: 'In these simple descriptions, the adjective comes after the noun.',
        example: 'noun + adjective',
      };
    }

    // Possessive family phrases: mio/mia agree with the family noun.
    if (/\b(mio|mia)\b/.test(normalized)) {
      return {
        short: 'Mio is used with a masculine singular noun; mia with a feminine singular noun.',
        example: 'mio + masculine / mia + feminine',
      };
    }

    // "si chiama" is the third-person version of the earlier "mi chiamo" chunk.
    if (/\bsi\s+chiama\b/.test(normalized)) {
      return {
        short: 'Si chiama means “his/her name is.” The reflexive word comes before the verb.',
        example: 'si + verb',
      };
    }

    // Basic food actions: verb before the food/drink.
    if (/\b(mangio|bevo)\b/.test(normalized)) {
      return {
        short: 'In a simple statement, the verb comes before the food or drink.',
        example: null,
      };
    }

    // "ho fame / ho sete" are useful fixed beginner chunks.
    if (/\bho\s+(fame|sete)\b/.test(normalized)) {
      return {
        short: 'Learn ho fame and ho sete as complete everyday expressions.',
        example: 'ho + noun',
      };
    }

    // Basic state + adverb pattern from greetings.
    if (/\bsto\s+(bene|male)\b/.test(normalized)) {
      return {
        short: 'With sto, the describing word comes after the verb.',
        example: null,
      };
    }

    // "mi chiamo" fixed phrase.
    if (/\bmi\s+chiamo\b/.test(normalized)) {
      return {
        short: 'The reflexive word comes before the verb in this phrase.',
        example: 'mi + verb',
      };
    }

    return null;
  };

  const insertItalianCharacter = (character) => {
    const start = inputSelection?.start ?? userInput.length;
    const end = inputSelection?.end ?? start;

    const nextValue =
      userInput.slice(0, start) +
      character +
      userInput.slice(end);

    const nextPosition = start + character.length;

    setUserInput(nextValue);
    setInputSelection({ start: nextPosition, end: nextPosition });

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };


  const categories = [...new Set(sentences.map(s => s.category))];
  const moduleSentences = sentences.filter(s => s.category === selectedCategory);
  const moduleWords = words.filter(w => w.category === selectedCategory).length > 0 
    ? words.filter(w => w.category === selectedCategory) 
    : words.slice(0, 10);

  const getLevelInfo = (index) => {
    const levels = [
      { text: 'A1', color: '#274B3A' }, 
      { text: 'A2', color: '#748366' }, 
      { text: 'B1', color: '#C04B35' }, 
      { text: 'B2', color: '#3A7C75' }, 
      { text: 'C1', color: '#2B2B2B' }  
    ];
    return levels[index] || levels[levels.length - 1];
  };

  // --- SCREEN: INITIAL STARTUP ---
  if (currentScreen === 'auth') {
    return (
      <View style={styles.startupOuterWrapper}>
        <View style={styles.startupScreen}>
          <Image
            source={require('./assets/startup_screen.png')}
            resizeMode="cover"
            style={styles.startupBackgroundImage}
          />

          <View style={styles.startupTaglineWrap} pointerEvents="none">
            <Text style={styles.startupTagline}>
              Learn Italian.{'\n'}Write your story.
            </Text>
          </View>

          <View style={[styles.startupControls, styles.startupControlsInitial]}>
            <View style={styles.startupDots}>
              <View style={[styles.startupDot, styles.startupDotActive]} />
              <View style={styles.startupDot} />
            </View>

            <TouchableOpacity
              style={styles.startupButton}
              onPress={() => {
                setAuthMode('signup');
                setCurrentScreen('loginCard');
              }}
            >
              <Text style={styles.startupButtonText}>Start</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.startupExistingAccount}
              onPress={() => {
                setAuthMode('login');
                setCurrentScreen('loginCard');
              }}
            >
              <Text style={styles.startupExistingAccountText}>
                Already have an account?{' '}
                <Text style={styles.startupAccediText}>Accedi.</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // --- SCREEN: LOGIN / CREATE ACCOUNT POPUP CARD ---
  if (currentScreen === 'loginCard') {
    return (
      <View style={styles.startupOuterWrapper}>
        <View style={styles.startupScreen}>
          <Image
            source={require('./assets/startup_screen.png')}
            resizeMode="cover"
            style={styles.startupBackgroundImage}
          />

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.startupAuthOverlay}
          >
            <View style={styles.startupAuthCard}>
              <View style={styles.authTabRow}>
                <TouchableOpacity
                  style={[styles.authTabBtn, authMode === 'login' && styles.authTabBtnActive]}
                  onPress={() => setAuthMode('login')}
                >
                  <Text style={[styles.authTabText, authMode === 'login' && styles.authTabTextActive]}>
                    Sign In
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.authTabBtn, authMode === 'signup' && styles.authTabBtnActive]}
                  onPress={() => setAuthMode('signup')}
                >
                  <Text style={[styles.authTabText, authMode === 'signup' && styles.authTabTextActive]}>
                    Create Account
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.authInstruction}>
                {authMode === 'login'
                  ? 'Welcome back to your notebook.'
                  : 'Begin your Italian story.'}
              </Text>

              {authMode === 'signup' ? (
                <TextInput
                  style={styles.textInputBuilder}
                  placeholder="First name"
                  placeholderTextColor="#A0A0A0"
                  value={learnerName}
                  onChangeText={setLearnerName}
                  autoCapitalize="words"
                  autoCorrect={false}
                />
              ) : null}

              <TextInput
                style={styles.textInputBuilder}
                placeholder="Email address"
                placeholderTextColor="#A0A0A0"
                value={emailInput}
                onChangeText={setEmailInput}
                autoCapitalize="none"
                keyboardType="email-address"
              />

              <TextInput
                style={styles.textInputBuilder}
                placeholder="Password"
                placeholderTextColor="#A0A0A0"
                value={passwordInput}
                onChangeText={setPasswordInput}
                secureTextEntry
              />

              <TouchableOpacity
                style={styles.authSkipButton}
                onPress={() => setCurrentScreen('dashboard')}
              >
                <Text style={styles.authSkipText}>Skip for now</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>

          <View style={styles.startupControls}>
            <View style={styles.startupDots}>
              <View style={styles.startupDot} />
              <View style={[styles.startupDot, styles.startupDotActive]} />
            </View>

            <TouchableOpacity
              style={styles.startupButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.startupButtonText}>
                {authMode === 'login' ? 'Enter Notebook' : 'Create Notebook'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.startupAuthBack}
              onPress={() => setCurrentScreen('auth')}
            >
              <Text style={styles.startupAuthBackText}>Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // --- SCREEN 1: WORD STUDY MODE ---
  if (currentScreen === 'learnWords') {
    const studyWords = words
      .filter(w => w.category === selectedCategory)
      .slice(0, 10);
    const currentWord = studyWords[wordIndex] || studyWords[0];

    const startQuickCheck = () => {
      const learnedWords = studyWords.slice(0, 10);
      const sample = shuffleArray(learnedWords).slice(0, Math.min(8, learnedWords.length));
      setRecognitionQueue(sample);
      setRecognitionIndex(0);
      setRecognitionFeedback(null);
      setCurrentScreen('recognizeWords');
    };

    const moveCard = (direction) => {
      const isNext = direction === 'next';

      if (!isNext && wordIndex === 0) return;

      Animated.parallel([
        Animated.timing(cardTranslateX, {
          toValue: isNext ? -420 : 420,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(cardOpacity, {
          toValue: 0.2,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(() => {
        if (isNext) {
          if (wordIndex === studyWords.length - 1) {
            cardTranslateX.setValue(0);
            cardOpacity.setValue(1);
            startQuickCheck();
            return;
          }
          setWordIndex(prev => prev + 1);
        } else {
          setWordIndex(prev => prev - 1);
        }

        cardTranslateX.setValue(isNext ? 80 : -80);
        cardOpacity.setValue(0);

        Animated.parallel([
          Animated.spring(cardTranslateX, {
            toValue: 0,
            friction: 8,
            tension: 70,
            useNativeDriver: true,
          }),
          Animated.timing(cardOpacity, {
            toValue: 1,
            duration: 150,
            useNativeDriver: true,
          }),
        ]).start();
      });
    };

    const swipeResponder = PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 8 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy),

      onPanResponderMove: (_, gestureState) => {
        cardTranslateX.setValue(gestureState.dx);
        cardOpacity.setValue(Math.max(0.45, 1 - Math.abs(gestureState.dx) / 350));
      },

      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -70) {
          moveCard('next');
        } else if (gestureState.dx > 70 && wordIndex > 0) {
          moveCard('previous');
        } else {
          Animated.parallel([
            Animated.spring(cardTranslateX, {
              toValue: 0,
              friction: 7,
              tension: 65,
              useNativeDriver: true,
            }),
            Animated.timing(cardOpacity, {
              toValue: 1,
              duration: 120,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    });

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.studyScreen}>

            <View style={styles.studyHeader}>
              <TouchableOpacity
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => setCurrentScreen('dashboard')}
              >
                <Text style={styles.studyBack}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.studyProgress}>
                LEARN · {wordIndex + 1}/{studyWords.length}
              </Text>

              <TouchableOpacity onPress={() => setIsMuted(!isMuted)}>
                <Text style={styles.studySoundToggle}>
                  {isMuted ? 'Muted' : 'Sound'}
                </Text>
              </TouchableOpacity>
            </View>

            <Animated.View
              style={[
                styles.studyCard,
                {
                  transform: [{ translateX: cardTranslateX }],
                  opacity: cardOpacity,
                },
              ]}
              {...swipeResponder.panHandlers}
            >
              <Text style={styles.studyItalian}>{currentWord?.italian}</Text>

              {currentWord?.phonetic ? (
                <Text style={styles.studyPhonetic}>{currentWord.phonetic}</Text>
              ) : null}

              <Text style={styles.studyEnglish}>{currentWord?.english}</Text>

              {currentWord?.gender === 'm' || currentWord?.gender === 'f' ? (
                <View style={styles.studyGenderBadge}>
                  <Text style={styles.studyGenderText}>
                    {currentWord.gender === 'm' ? 'MASCULINE' : 'FEMININE'}
                  </Text>
                </View>
              ) : null}

              <View style={styles.studyCardSpacer} />

              <TouchableOpacity
                style={styles.studyAudioButton}
                onPress={() => speakWord(currentWord)}
              >
                <Image source={APP_SPEAKER} style={styles.speakerIconImage} resizeMode="contain" />
              </TouchableOpacity>
            </Animated.View>

            {wordIndex === 0 ? (
              <View style={styles.swipeHintContainer} pointerEvents="none">
                <Animated.Text
                  style={[
                    styles.swipeHintArrows,
                    { transform: [{ translateX: swipeHintX }] }
                  ]}
                >
                  ‹   ›
                </Animated.Text>
                <Text style={styles.swipeHintText}>
                  Swipe to move between cards
                </Text>
              </View>
            ) : (
              <View style={styles.swipeHintSpacer} />
            )}

          </View>
        </View>
      </View>
    );
  }

  // --- SCREEN 2: QUICK CHECK ---
  if (currentScreen === 'recognizeWords') {
    const targetWord = recognitionQueue[recognitionIndex];

    const chooseAnswer = (choice) => {
      if (recognitionFeedback || !targetWord) return;

      const correct = choice.italian === targetWord.italian;
      setRecognitionFeedback(correct ? 'correct' : 'incorrect');

      if (correct) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        speakWord(targetWord);
      } else {
        // A missed word is banked at the end of Quick Check.
        // If it is missed again later, it is added again until answered correctly.
        setRecognitionQueue(prev => [...prev, targetWord]);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    };

    const continueRecognition = () => {
      if (recognitionIndex < recognitionQueue.length - 1) {
        setRecognitionIndex(prev => prev + 1);
        setRecognitionFeedback(null);
        return;
      }

      const initialBuilderQueue = moduleSentences
        .slice(0, 8)
        .filter(
          (sentence, index, array) =>
            array.findIndex(
              item => item.italian === sentence.italian
            ) === index
        );

      setBuilderQueue(initialBuilderQueue);
      setBuilderRetryQueue([]);
      setBuilderRound(0);
      setBuilderIndex(0);
      setBuilderAnswer([]);
      setBuilderFeedback(null);
      setWordOrderHint(null);
      setWordOrderHintLevel(0);
      setCurrentScreen('buildSentences');
    };

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.recognitionScreen}>

            <View style={styles.studyHeader}>
              <TouchableOpacity
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => setCurrentScreen('dashboard')}
              >
                <Text style={styles.studyBack}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.studyProgress}>
                QUICK CHECK · {recognitionIndex + 1}/{recognitionQueue.length}
              </Text>

              <View style={styles.headerSpacer} />
            </View>

            <View
              style={[
                styles.recognitionPromptCard,
                recognitionFeedback === 'correct' && styles.feedbackCardCorrect,
                recognitionFeedback === 'incorrect' && styles.feedbackCardIncorrect,
              ]}
            >
              <Text style={styles.recognitionEyebrow}>WHAT DOES THIS MEAN?</Text>

              <TouchableOpacity onPress={() => speakWord(targetWord)}>
                <Text style={styles.recognitionWord}>{targetWord?.italian}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.recognitionAudioButton}
                onPress={() => speakWord(targetWord)}
              >
                <Image source={APP_SPEAKER} style={styles.speakerIconImage} resizeMode="contain" />
              </TouchableOpacity>
            </View>

            <View style={styles.recognitionChoices}>
              {recognitionChoices.map(choice => {
                const isCorrect =
                  recognitionFeedback && choice.italian === targetWord?.italian;

                return (
                  <TouchableOpacity
                    key={choice.italian}
                    style={[
                      styles.recognitionChoice,
                      isCorrect && styles.recognitionChoiceCorrect,
                    ]}
                    onPress={() => chooseAnswer(choice)}
                  >
                    <Text style={styles.recognitionChoiceText}>
                      {choice.english}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {recognitionFeedback && (
              <View style={styles.recognitionFeedbackArea}>
                <TouchableOpacity
                  style={styles.recognitionContinueButton}
                  onPress={continueRecognition}
                >
                  <Text style={styles.recognitionContinueText}>
                    {recognitionIndex === recognitionQueue.length - 1
                      ? 'Continue'
                      : 'Next'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

          </View>
        </View>
      </View>
    );
  }

  // --- SCREEN 3: GUIDED SENTENCE BUILDER ---
  if (currentScreen === 'buildSentences') {
    const currentSentence = builderQueue[builderIndex] || builderQueue[0];

    const currentItalian = personalizeText(currentSentence?.italian || '');
    const currentEnglish = personalizeText(currentSentence?.english || '');
    const sentenceInsight = getSentenceInsight(currentItalian);

    const normalizedTarget = currentItalian
      .replace(/[.!?,;:]/g, '')
      .trim()
      .toLowerCase();

    const normalizedAnswer = builderAnswer
      .join(' ')
      .trim()
      .toLowerCase();

    const addTile = (tile, tileIndex) => {
      if (builderFeedback) return;

      const grammarInfo = getGrammarInfo(tile);
      if (grammarInfo) {
        setActiveGrammarNote({
          token: grammarInfo.key,
          note: grammarInfo.note,
        });
      }

      setBuilderAnswer(prev => [...prev, tile]);
      setBuilderTiles(prev => prev.filter((_, index) => index !== tileIndex));
    };

    const removeAnswerWord = (word, answerIndex) => {
      if (builderFeedback) return;

      setBuilderAnswer(prev => prev.filter((_, index) => index !== answerIndex));
      setBuilderTiles(prev => [...prev, word]);
    };

    const checkBuiltSentence = () => {
      if (!currentSentence || builderAnswer.length === 0) return;

      const correct = normalizedAnswer === normalizedTarget;

      if (correct) {
        setBuilderFeedback('correct');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        speakItalian(currentItalian);
      } else {
        const missingGrammar = getMissingGrammarHint(
          currentItalian,
          builderAnswer
        );
        const orderHint = getWordOrderHintForSentence(currentSentence.italian);

        // Bank a missed sentence once for the next retry round.
        // This prevents the live Build queue from growing to 9, 10, 11...
        // and prevents the same sentence from being duplicated several times
        // inside a single round.
        setBuilderRetryQueue(prev => {
          const alreadyBanked = prev.some(
            sentence => sentence.italian === currentSentence.italian
          );

          return alreadyBanked ? prev : [...prev, currentSentence];
        });

        // If the learner omitted grammar glue that is required by the target,
        // surface that grammar note automatically. This teaches the rule
        // without revealing the complete sentence.
        if (missingGrammar) {
          setActiveGrammarNote({
            token: missingGrammar.key,
            note: missingGrammar.note,
          });
          setWordOrderHint(null);
        } else if (orderHint) {
          setWordOrderHint(orderHint);
          setWordOrderHintLevel(prev => prev + 1);
        }

        setBuilderFeedback('incorrect');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    };


    const nextBuiltSentence = () => {
      if (builderIndex < builderQueue.length - 1) {
        setBuilderIndex(prev => prev + 1);
        return;
      }

      if (builderRetryQueue.length > 0) {
        setBuilderQueue(builderRetryQueue);
        setBuilderRetryQueue([]);
        setBuilderRound(prev => prev + 1);
        setBuilderIndex(0);
        return;
      }

      setWritingIndex(0);
      setFeedback(null);
      setUserInput('');
      setCurrentScreen('sentenceWriting');
    };

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <ScrollView
            contentContainerStyle={styles.practiceScreen}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.studyHeader}>
              <TouchableOpacity
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => setCurrentScreen('dashboard')}
              >
                <Text style={styles.studyBack}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.studyProgress}>
                {builderRound === 0
                  ? `BUILD · ${builderIndex + 1}/${builderQueue.length}`
                  : `BUILD RETRY · ${builderIndex + 1}/${builderQueue.length}`}
              </Text>

              <TouchableOpacity onPress={() => setIsMuted(!isMuted)}>
                <Text style={styles.studySoundToggle}>
                  {isMuted ? 'Muted' : 'Sound'}
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.practicePromptCard,
                builderFeedback === 'correct' && styles.feedbackCardCorrect,
                (builderFeedback === 'incorrect' || builderFeedback === 'hint') &&
                  styles.feedbackCardIncorrect,
              ]}
            >
              <Text style={styles.recognitionEyebrow}>BUILD THIS SENTENCE</Text>
              <Text style={styles.practiceEnglish}>
                {capitalizeFirst(currentEnglish)}
              </Text>

              <View style={styles.answerArea}>
                {builderAnswer.length === 0 ? (
                  <Text style={styles.answerPlaceholder}>Tap words below</Text>
                ) : (
                  <View style={styles.tileWrap}>
                    {builderAnswer.map((word, index) => {
                      const grammarInfo = getGrammarInfo(word);

                      return (
                        <TouchableOpacity
                          key={`${word}-${index}`}
                          style={[
                            styles.answerTile,
                            grammarInfo && styles.answerGrammarTile,
                          ]}
                          onPress={() => {
                            if (grammarInfo) {
                              setActiveGrammarNote({
                                token: grammarInfo.key,
                                note: grammarInfo.note,
                              });
                            }
                            removeAnswerWord(word, index);
                          }}
                        >
                          <Text
                            style={[
                              styles.answerTileText,
                              grammarInfo && styles.grammarTileTextSelected,
                            ]}
                          >
                            {word}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>

            {builderFeedback === 'correct' && sentenceInsight ? (
              <View style={styles.sentenceInsightCard}>
                <Text style={styles.sentenceInsightLabel}>WHY THIS WORKS</Text>
                <Text style={styles.sentenceInsightText}>{sentenceInsight}</Text>
              </View>
            ) : null}

            <View style={styles.tileWrap}>
              {builderTiles.map((word, index) => {
                const grammarInfo = getGrammarInfo(word);

                return (
                  <TouchableOpacity
                    key={`${word}-${index}`}
                    style={[
                      styles.wordTile,
                      grammarInfo && styles.grammarWordTile,
                    ]}
                    onPress={() => addTile(word, index)}
                  >
                    <Text
                      style={[
                        styles.wordTileText,
                        grammarInfo && styles.grammarTileText,
                      ]}
                    >
                      {word}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeGrammarNote && (
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.grammarNoteCard}
                onPress={() => setActiveGrammarNote(null)}
              >
                <Text style={styles.grammarNoteEyebrow}>GRAMMAR NOTE</Text>
                <Text style={styles.grammarNoteToken}>
                  {activeGrammarNote.token}
                </Text>
                <Text style={styles.grammarNoteText}>
                  {activeGrammarNote.note}
                </Text>
                <Text style={styles.grammarNoteDismiss}>
                  tap to close
                </Text>
              </TouchableOpacity>
            )}

            {wordOrderHint && (
              <View style={styles.wordOrderHintCard}>
                <Text style={styles.wordOrderHintLabel}>
                  WORD ORDER
                </Text>
                <Text style={styles.wordOrderHintText}>
                  {wordOrderHint.short}
                </Text>
                {wordOrderHint.example ? (
                  <Text style={styles.wordOrderHintExample}>
                    {wordOrderHint.example}
                  </Text>
                ) : null}
              </View>
            )}

            {!builderFeedback ? (
              <TouchableOpacity
                style={styles.practicePrimaryButton}
                onPress={checkBuiltSentence}
              >
                <Text style={styles.practicePrimaryButtonText}>CHECK</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.practiceFeedbackArea}>
                <TouchableOpacity
                  style={styles.practicePrimaryButton}
                  onPress={nextBuiltSentence}
                >
                  <Text style={styles.practicePrimaryButtonText}>
                    {builderFeedback === 'correct' &&
                    builderIndex === builderQueue.length - 1 &&
                    builderRetryQueue.length === 0
                      ? 'Write Sentences'
                      : builderIndex === builderQueue.length - 1 &&
                          builderRetryQueue.length > 0
                        ? 'Retry Missed'
                        : 'Next Sentence'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

          </ScrollView>
        </View>
      </View>
    );
  }

  // --- SCREEN 4: SENTENCE WRITING ---
  if (currentScreen === 'sentenceWriting') {
    const writingCount =
      selectedCategory === 'Everyday Essentials'
        ? 2
        : selectedCategory === 'Food & Drink' || selectedCategory === 'People & Family'
          ? 3
          : 5;

    const writingSet = moduleSentences.slice(8, 8 + writingCount);
    const currentSentence = writingSet[writingIndex] || writingSet[0];
    const currentItalian = personalizeText(currentSentence?.italian || '');
    const currentEnglish = personalizeText(currentSentence?.english || '');
    const sentenceInsight = getSentenceInsight(currentItalian);

    const checkAnswer = () => {
      const cleanUser = normalizeAnswerText(userInput);
      const cleanTarget = normalizeAnswerText(currentItalian);

      if (cleanUser === cleanTarget) {
        setWritingHint(null);
        setWritingAttemptCount(0);
        setFeedback('correct');
        speakItalian(currentItalian);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        const nextAttempt = writingAttemptCount + 1;
        setWritingAttemptCount(nextAttempt);
        setWritingHint(getWritingHint(userInput, currentItalian, nextAttempt));
        setFeedback('incorrect');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    };

    const continueWriting = () => {
      if (feedback === 'incorrect') {
        setFeedback(null);
        setWritingHint(null);
        setUserInput('');
        setInputSelection({ start: 0, end: 0 });

        requestAnimationFrame(() => {
          inputRef.current?.focus();
        });
        return;
      }

      if (writingIndex < writingSet.length - 1) {
        setWritingIndex(prev => prev + 1);
        setFeedback(null);
        setWritingHint(null);
        setWritingAttemptCount(0);
        setUserInput('');
        setInputSelection({ start: 0, end: 0 });
      } else {
        const moduleWasAlreadyComplete = completedModules.includes(selectedCategory);
        const nextCompletedModules = moduleWasAlreadyComplete
          ? completedModules
          : [...completedModules, selectedCategory];

        if (!moduleWasAlreadyComplete) {
          setCompletedModules(nextCompletedModules);
        }

        const completedA1ForFirstTime =
          !a1CompletionAwarded &&
          A1_ALL_SECTIONS.every(section => nextCompletedModules.includes(section));

        if (completedA1ForFirstTime) {
          setA1CompletionAwarded(true);
          setShowA1Completion(true);
        } else {
          setShowA1Completion(false);
        }

        setFeedback(null);
        setWritingHint(null);
        setWritingAttemptCount(0);
        setUserInput('');
        setInputSelection({ start: 0, end: 0 });
        setCurrentScreen('sectionComplete');
      }
    };

    return (
      <View style={styles.outerWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <ScrollView
            contentContainerStyle={styles.practiceScreen}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.studyHeader}>
              <TouchableOpacity
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => setCurrentScreen('dashboard')}
              >
                <Text style={styles.studyBack}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.studyProgress}>
                WRITE · {writingIndex + 1}/{writingSet.length}
              </Text>

              <TouchableOpacity onPress={() => setIsMuted(!isMuted)}>
                <Text style={styles.studySoundToggle}>
                  {isMuted ? 'Muted' : 'Sound'}
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.practicePromptCard,
                feedback === 'correct' && styles.feedbackCardCorrect,
                feedback === 'incorrect' && styles.feedbackCardIncorrect,
              ]}
            >
              <Text style={styles.recognitionEyebrow}>TRANSLATE INTO ITALIAN</Text>
              <Text style={styles.practiceEnglish}>
                {capitalizeFirst(currentEnglish)}
              </Text>

              <TextInput
                ref={inputRef}
                style={[
                  styles.practiceTextInput,
                  feedback === 'correct' && styles.feedbackInputCorrect,
                  feedback === 'incorrect' && styles.feedbackInputIncorrect,
                ]}
                placeholder="Write the sentence in Italian..."
                placeholderTextColor="#A69D91"
                value={userInput}
                onChangeText={setUserInput}
                selection={inputSelection}
                onSelectionChange={(event) =>
                  setInputSelection(event.nativeEvent.selection)
                }
                inputAccessoryViewID={
                  Platform.OS === 'ios' ? italianKeyboardAccessoryID : undefined
                }
                autoCapitalize="sentences"
                autoCorrect={false}
              />

              {feedback === 'incorrect' && writingHint ? (
                <View style={styles.writingHintBox}>
                  <Text style={styles.writingHintLabel}>HINT</Text>
                  <Text style={styles.writingHintText}>{writingHint}</Text>
                </View>
              ) : null}

              {Platform.OS !== 'ios' && (
                <View style={styles.accentKeyboardFallback}>
                  {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                    <TouchableOpacity
                      key={character}
                      style={styles.accentKey}
                      onPress={() => insertItalianCharacter(character)}
                    >
                      <Text style={styles.accentKeyText}>{character}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {feedback === 'correct' && sentenceInsight ? (
              <View style={styles.sentenceInsightCard}>
                <Text style={styles.sentenceInsightLabel}>WHY THIS WORKS</Text>
                <Text style={styles.sentenceInsightText}>{sentenceInsight}</Text>
              </View>
            ) : null}

            {!feedback ? (
              <TouchableOpacity
                style={styles.practicePrimaryButton}
                onPress={checkAnswer}
              >
                <Text style={styles.practicePrimaryButtonText}>CHECK</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.practiceFeedbackArea}>
                <TouchableOpacity
                  style={styles.practicePrimaryButton}
                  onPress={continueWriting}
                >
                  <Text style={styles.practicePrimaryButtonText}>
                    {feedback === 'incorrect'
                      ? 'TRY AGAIN'
                      : writingIndex === writingSet.length - 1
                        ? 'Finish Module'
                        : 'Next Sentence'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

          </ScrollView>

          {Platform.OS === 'ios' && (
            <InputAccessoryView nativeID={italianKeyboardAccessoryID}>
              <View style={styles.accentKeyboardBar}>
                {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                  <TouchableOpacity
                    key={character}
                    style={styles.accentKey}
                    onPress={() => insertItalianCharacter(character)}
                  >
                    <Text style={styles.accentKeyText}>{character}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </InputAccessoryView>
          )}
        </KeyboardAvoidingView>
      </View>
    );
  }

  // --- SCREEN 5: SECTION COMPLETE ---
  if (currentScreen === 'sectionComplete') {
    const a1EssentialsSections = [
      'Everyday Essentials',
      'Food & Drink',
      'People & Family',
      'At Home',
      'Around Town',
      'Simple Needs & Problems',
    ];

    const dailyLifeSections = [
      'Daily Routine',
      'Time & Schedules',
      'Work & Study',
      'Free Time',
    ];

    const peopleDescriptionsSections = [
      'Appearance',
      'Personality',
      'Clothes & Colors',
      'Describing People',
    ];

    const gettingAroundSections = [
      'Transport',
      'Directions',
      'Tickets & Stations',
      'Simple Travel',
    ];

    const shoppingServicesSections = [
      'Numbers & Prices',
      'In a Shop',
      'Clothes & Sizes',
      'Everyday Services',
      'Paying & Asking for Help',
    ];

    const plansCommunicationSections = [
      'Days & Dates',
      'Weather',
      'Making Plans',
      'Invitations & Responses',
      'Messages & Simple Communication',
    ];

    const activeCollection =
      plansCommunicationSections.includes(selectedCategory)
        ? 'Plans & Simple Communication'
        : shoppingServicesSections.includes(selectedCategory)
          ? 'Shopping & Services'
          : gettingAroundSections.includes(selectedCategory)
          ? 'Getting Around'
          : peopleDescriptionsSections.includes(selectedCategory)
            ? 'People & Descriptions'
            : dailyLifeSections.includes(selectedCategory)
              ? 'Daily Life'
              : 'A1 Essentials';

    const activeSections =
      activeCollection === 'Plans & Simple Communication'
        ? plansCommunicationSections
        : activeCollection === 'Shopping & Services'
          ? shoppingServicesSections
          : activeCollection === 'Getting Around'
          ? gettingAroundSections
          : activeCollection === 'People & Descriptions'
            ? peopleDescriptionsSections
            : activeCollection === 'Daily Life'
              ? dailyLifeSections
              : a1EssentialsSections;

    const completedCount = activeSections.filter(section =>
      completedModules.includes(section)
    ).length;

    const remainingSections = Math.max(activeSections.length - completedCount, 0);
    const completionPercent = `${(completedCount / activeSections.length) * 100}%`;
    const earnedA1EssentialsBadge =
      activeCollection === 'A1 Essentials' &&
      completedCount === a1EssentialsSections.length;

    const earnedDailyLifeBadge =
      activeCollection === 'Daily Life' &&
      completedCount === dailyLifeSections.length;

    const earnedPeopleDescriptionsBadge =
      activeCollection === 'People & Descriptions' &&
      completedCount === peopleDescriptionsSections.length;

    const earnedGettingAroundBadge =
      activeCollection === 'Getting Around' &&
      completedCount === gettingAroundSections.length;

    const earnedShoppingServicesBadge =
      activeCollection === 'Shopping & Services' &&
      completedCount === shoppingServicesSections.length;

    const earnedPlansCommunicationBadge =
      activeCollection === 'Plans & Simple Communication' &&
      completedCount === plansCommunicationSections.length;

    const collectionBadgeImage =
      activeCollection === 'Plans & Simple Communication'
        ? APP_PLANS_BADGE
        : activeCollection === 'Shopping & Services'
          ? APP_SHOPPING_BADGE
          : activeCollection === 'Getting Around'
          ? APP_GETTING_BADGE
          : activeCollection === 'People & Descriptions'
            ? APP_PEOPLE_BADGE
            : activeCollection === 'Daily Life'
              ? APP_DAILY_LIFE_BADGE
              : APP_A1_ESSENTIALS_BADGE;

    const collectionBadgeTitle =
      activeCollection === 'Plans & Simple Communication'
        ? 'Plans & Communication Badge'
        : activeCollection === 'Shopping & Services'
          ? 'Shopping & Services Badge'
          : activeCollection === 'Getting Around'
          ? 'Getting Around Badge'
          : activeCollection === 'People & Descriptions'
            ? 'People & Descriptions Badge'
            : activeCollection === 'Daily Life'
              ? 'Daily Life Badge'
              : 'Essentials Badge';

    const earnedCurrentCollectionBadge =
      activeCollection === 'Plans & Simple Communication'
        ? earnedPlansCommunicationBadge
        : activeCollection === 'Shopping & Services'
          ? earnedShoppingServicesBadge
          : activeCollection === 'Getting Around'
          ? earnedGettingAroundBadge
          : activeCollection === 'People & Descriptions'
            ? earnedPeopleDescriptionsBadge
            : activeCollection === 'Daily Life'
              ? earnedDailyLifeBadge
              : earnedA1EssentialsBadge;

    if (showA1Completion) {
      return (
        <View style={styles.outerWrapper}>
          <View style={styles.container}>
            <View style={styles.a1FullCompletionScreen}>
              <Text style={styles.a1FullCompletionEyebrow}>COURSE COMPLETE</Text>

              <View style={styles.a1FullCompletionStage}>
                <Reanimated.View
                  pointerEvents="none"
                  style={[styles.a1CelebrationBurst, a1BurstAnimatedStyle]}
                >
                  <View style={[styles.a1Spark, styles.a1SparkTop]} />
                  <View style={[styles.a1Spark, styles.a1SparkUpperRight]} />
                  <View style={[styles.a1Spark, styles.a1SparkRight]} />
                  <View style={[styles.a1Spark, styles.a1SparkLowerRight]} />
                  <View style={[styles.a1Spark, styles.a1SparkLowerLeft]} />
                  <View style={[styles.a1Spark, styles.a1SparkLeft]} />
                  <View style={[styles.a1Spark, styles.a1SparkUpperLeft]} />
                </Reanimated.View>

                <Reanimated.Image
                  source={APP_A1_COMPLETION}
                  resizeMode="contain"
                  style={[styles.a1FullCompletionBadge, a1BadgeAnimatedStyle]}
                />
              </View>

              <Reanimated.View style={[styles.a1FullCompletionTextWrap, a1TextAnimatedStyle]}>
                <Text style={styles.a1FullCompletionTitle}>A1 Complete</Text>
                <Text style={styles.a1FullCompletionSubtitle}>
                  You’ve completed every A1 collection and earned the full Beginner medal.
                </Text>
              </Reanimated.View>

              <Reanimated.View style={[styles.a1FullCompletionSummary, a1SummaryAnimatedStyle]}>
                <View style={styles.a1FullCompletionStat}>
                  <Text style={styles.a1FullCompletionStatNumber}>28</Text>
                  <Text style={styles.a1FullCompletionStatLabel}>SECTIONS</Text>
                </View>
                <View style={styles.a1FullCompletionDivider} />
                <View style={styles.a1FullCompletionStat}>
                  <Text style={styles.a1FullCompletionStatNumber}>6</Text>
                  <Text style={styles.a1FullCompletionStatLabel}>BADGES</Text>
                </View>
              </Reanimated.View>

              <Reanimated.View style={[styles.a1FullCompletionButtonWrap, a1ButtonAnimatedStyle]}>
                <TouchableOpacity
                  style={styles.practicePrimaryButton}
                  onPress={() => {
                    setShowA1Completion(false);
                    setCurrentScreen('dashboard');
                  }}
                >
                  <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
                </TouchableOpacity>
              </Reanimated.View>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.sectionCompleteScreen}>
            <View style={styles.sectionCompleteCheck}>
              <Text style={styles.sectionCompleteCheckText}>✓</Text>
            </View>

            <Text style={styles.sectionCompleteEyebrow}>SECTION COMPLETE</Text>
            <Text style={styles.sectionCompleteTitle}>{selectedCategory}</Text>

            <Text style={styles.sectionCompleteSubtitle}>
              {activeCollection === 'Plans & Simple Communication'
                ? 'You’ve completed a section of Plans & Simple Communication.'
                : activeCollection === 'Shopping & Services'
                  ? 'You’ve completed a section of Shopping & Services.'
                  : activeCollection === 'Getting Around'
                  ? 'You’ve completed a section of Getting Around.'
                  : activeCollection === 'People & Descriptions'
                    ? 'You’ve completed a section of People & Descriptions.'
                    : activeCollection === 'Daily Life'
                      ? 'You’ve completed a section of Daily Life.'
                      : selectedCategory === 'Everyday Essentials'
                        ? 'You’ve finished the first section of Essentials.'
                        : 'Another section of Essentials is complete.'}
            </Text>

            <View style={styles.sectionCompleteProgressCard}>
              <View style={styles.sectionCompleteProgressTop}>
                <Text style={styles.sectionCompleteProgressLabel}>
                  {activeCollection.toUpperCase()}
                </Text>
                <Text style={styles.sectionCompleteProgressValue}>
                  {completedCount} of {activeSections.length}
                </Text>
              </View>

              <View style={styles.a1CourseProgressTrack}>
                <View
                  style={[
                    styles.a1CourseProgressFill,
                    { width: completionPercent }
                  ]}
                />
              </View>
            </View>

            {earnedCurrentCollectionBadge ? (
              <View style={styles.badgeCelebrationWrap}>
                <View style={styles.badgeAnimationStage}>
                  <Reanimated.View
                    pointerEvents="none"
                    style={[styles.badgeCelebrationRing, badgeRingAnimatedStyle]}
                  />

                  <Reanimated.Image
                    source={collectionBadgeImage}
                    resizeMode="contain"
                    style={[styles.badgeCelebrationImage, badgeImageAnimatedStyle]}
                  />
                </View>

                <Reanimated.View
                  style={[styles.badgeCelebrationTextWrap, badgeTextAnimatedStyle]}
                >
                  <Text style={styles.badgeCelebrationTitle}>
                    {activeCollection === 'Plans & Simple Communication'
                      ? 'Plans & Simple Communication Complete'
                      : activeCollection === 'Shopping & Services'
                        ? 'Shopping & Services Complete'
                        : activeCollection === 'Getting Around'
                        ? 'Getting Around Complete'
                        : activeCollection === 'People & Descriptions'
                          ? 'People & Descriptions Complete'
                          : activeCollection === 'Daily Life'
                            ? 'Daily Life Complete'
                            : 'Essentials Complete'}
                  </Text>
                  <Text style={styles.badgeCelebrationSubtitle}>
                    Badge earned
                  </Text>
                </Reanimated.View>
              </View>
            ) : (
              <View style={styles.sectionCompleteBadgePreview}>
                <Image
                  source={collectionBadgeImage}
                  style={styles.sectionCompleteBadgeImage}
                  resizeMode="contain"
                />

                <View style={styles.sectionCompleteBadgeTextWrap}>
                  <Text style={styles.sectionCompleteBadgeTitle}>{collectionBadgeTitle}</Text>
                  <Text style={styles.sectionCompleteBadgeSubtitle}>
                    {`${remainingSections} section${remainingSections === 1 ? '' : 's'} to go`}
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // --- SCREEN: MAIN DASHBOARD ---
  const currentMinutes = Math.floor(learningTime / 60);
  const goalMinutes = 20;
  const progressPercent = Math.min((learningTime / (goalMinutes * 60)) * 100, 100);

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          {/* Top Navigation Header */}
          <View style={styles.topHeader}>
            <TouchableOpacity style={styles.hamburgerMenu}>
              <View style={styles.hamburgerLine} />
              <View style={styles.hamburgerLine} />
              <View style={styles.hamburgerLine} />
            </TouchableOpacity>

            <View style={styles.streakContainer}>
              <View style={styles.streakTextColumn}>
                <View style={styles.streakVisualWrap} pointerEvents="none">
                  <Image
                    source={APP_STREAK_LAUREL}
                    style={styles.streakLaurelImage}
                    resizeMode="contain"
                  />
                  <Text style={styles.streakNumber}>28</Text>
                </View>
                <Text style={styles.streakLabel}>Streak</Text>
              </View>
            </View>
          </View>

          <View style={styles.dashboardLogoWrap} pointerEvents="none">
            <Image
              source={APP_LOGO}
              resizeMode="contain"
              style={styles.dashboardLogoImage}
            />
          </View>

{/* Welcome Dashboard Card */}
<View style={styles.welcomeHeroShadow}>
  <View style={styles.welcomeHeroCard}>

    {/* Village illustration */}
    <Image
      source={require('./assets/welcome_village.png')}
      resizeMode="contain"
      style={styles.welcomeVillage}
    />

    {/* Left-side content */}
    <View style={styles.welcomeContent}>

      <Text style={styles.welcomeLabel}>
        BENVENUTO!
      </Text>

      <Text style={styles.welcomeHeadline}>
        Ogni parola ti avvicina{'\n'}
        a una nuova avventura.
      </Text>

      {/* Italian flag line */}
      <View style={styles.flagLineContainer}>
        <View style={[styles.colorSegment, { backgroundColor: '#7C8F73' }]} />
        <View style={[styles.colorSegment, { backgroundColor: '#F4EFE6' }]} />
        <View style={[styles.colorSegment, { backgroundColor: '#C94B3C' }]} />
      </View>

      {/* Daily goal */}
      <View style={styles.timerOverlayContainer}>
        <Text style={styles.dailyGoalLabel}>
          DAILY GOAL
        </Text>

        <Text style={styles.timerTextMain}>
          {currentMinutes}
          <Text style={styles.timerTextSub}>
            {' / '}{goalMinutes} min
          </Text>
        </Text>

        <View style={styles.timerBarTrack}>
          <View
            style={[
              styles.timerBarFill,
              { width: `${progressPercent}%` }
            ]}
          />
        </View>
      </View>

    </View>

  </View>
</View>

          {/* Course hierarchy */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>COURSES</Text>
          </View>

          {(() => {
            const firstSectionComplete = completedModules.includes('Everyday Essentials');
            const foodSectionComplete = completedModules.includes('Food & Drink');
            const peopleSectionComplete = completedModules.includes('People & Family');
            const homeSectionComplete = completedModules.includes('At Home');
            const townSectionComplete = completedModules.includes('Around Town');
            const needsSectionComplete = completedModules.includes('Simple Needs & Problems');
            const dailyRoutineComplete = completedModules.includes('Daily Routine');
            const timeSchedulesComplete = completedModules.includes('Time & Schedules');
            const workStudyComplete = completedModules.includes('Work & Study');
            const freeTimeComplete = completedModules.includes('Free Time');

            const appearanceComplete = completedModules.includes('Appearance');
            const personalityComplete = completedModules.includes('Personality');
            const clothesColorsComplete = completedModules.includes('Clothes & Colors');
            const describingPeopleComplete = completedModules.includes('Describing People');

            const transportComplete = completedModules.includes('Transport');
            const directionsComplete = completedModules.includes('Directions');
            const ticketsStationsComplete = completedModules.includes('Tickets & Stations');
            const simpleTravelComplete = completedModules.includes('Simple Travel');

            const numbersPricesComplete = completedModules.includes('Numbers & Prices');
            const inAShopComplete = completedModules.includes('In a Shop');
            const clothesSizesComplete = completedModules.includes('Clothes & Sizes');
            const everydayServicesComplete = completedModules.includes('Everyday Services');
            const payingHelpComplete = completedModules.includes('Paying & Asking for Help');

            const daysDatesComplete = completedModules.includes('Days & Dates');
            const weatherComplete = completedModules.includes('Weather');
            const makingPlansComplete = completedModules.includes('Making Plans');
            const invitationsResponsesComplete = completedModules.includes('Invitations & Responses');
            const messagesCommunicationComplete = completedModules.includes('Messages & Simple Communication');

            const foodUnlocked = true;
            const peopleUnlocked = true;
            const homeUnlocked = true;
            const townUnlocked = true;
            const needsUnlocked = true;

            // TEMPORARY DEVELOPMENT MODE:
            // Keep every currently built lesson accessible for testing.
            // Restore sequential prerequisite locks before production.
            const dailyRoutineUnlocked = true;
            const timeSchedulesUnlocked = true;
            const workStudyUnlocked = true;
            const freeTimeUnlocked = true;

            const appearanceUnlocked = true;
            const personalityUnlocked = true;
            const clothesColorsUnlocked = true;
            const describingPeopleUnlocked = true;

            const transportUnlocked = true;
            const directionsUnlocked = true;
            const ticketsStationsUnlocked = true;
            const simpleTravelUnlocked = true;

            const numbersPricesUnlocked = true;
            const inAShopUnlocked = true;
            const clothesSizesUnlocked = true;
            const everydayServicesUnlocked = true;
            const payingHelpUnlocked = true;

            const daysDatesUnlocked = true;
            const weatherUnlocked = true;
            const makingPlansUnlocked = true;
            const invitationsResponsesUnlocked = true;
            const messagesCommunicationUnlocked = true;

            const essentialsCompleted = [
              firstSectionComplete,
              foodSectionComplete,
              peopleSectionComplete,
              homeSectionComplete,
              townSectionComplete,
              needsSectionComplete,
            ].filter(Boolean).length;

            const essentialsTotal = 6;
            const essentialsProgress = `${(essentialsCompleted / essentialsTotal) * 100}%`;

            const dailyLifeCompleted = [
              dailyRoutineComplete,
              timeSchedulesComplete,
              workStudyComplete,
              freeTimeComplete,
            ].filter(Boolean).length;

            const peopleDescriptionsCompleted = [
              appearanceComplete,
              personalityComplete,
              clothesColorsComplete,
              describingPeopleComplete,
            ].filter(Boolean).length;

            const gettingAroundCompleted = [
              transportComplete,
              directionsComplete,
              ticketsStationsComplete,
              simpleTravelComplete,
            ].filter(Boolean).length;

            const shoppingServicesCompleted = [
              numbersPricesComplete,
              inAShopComplete,
              clothesSizesComplete,
              everydayServicesComplete,
              payingHelpComplete,
            ].filter(Boolean).length;

            const plansCommunicationCompleted = [
              daysDatesComplete,
              weatherComplete,
              makingPlansComplete,
              invitationsResponsesComplete,
              messagesCommunicationComplete,
            ].filter(Boolean).length;

            const a1BuiltCompleted =
              essentialsCompleted +
              dailyLifeCompleted +
              peopleDescriptionsCompleted +
              gettingAroundCompleted +
              shoppingServicesCompleted +
              plansCommunicationCompleted;

            // Planned A1 core: 6 Essentials + 4 Daily Life + 4 People +
            // 4 Getting Around + 5 Shopping & Services + 5 Plans & Communication.
            const a1BuiltTotal = 28;
            const a1Progress = `${Math.min((a1BuiltCompleted / a1BuiltTotal) * 100, 100)}%`;

            const openSection = (category) => {
              setSelectedCategory(category);
              setWordIndex(0);
              setWordInput('');
              setWordFeedback(null);
              setRecognitionQueue([]);
              setRecognitionIndex(0);
              setRecognitionFeedback(null);
              setBuilderQueue([]);
              setBuilderRetryQueue([]);
              setBuilderRound(0);
              setBuilderIndex(0);
              setBuilderAnswer([]);
              setBuilderFeedback(null);
              setWritingIndex(0);
              setFeedback(null);
              setWritingHint(null);
              setWritingAttemptCount(0);
              setUserInput('');
              setCurrentScreen('learnWords');
            };

            const continueEssentials = !firstSectionComplete
              ? 'Everyday Essentials'
              : !foodSectionComplete
                ? 'Food & Drink'
                : !peopleSectionComplete
                  ? 'People & Family'
                  : !homeSectionComplete
                    ? 'At Home'
                    : !townSectionComplete
                      ? 'Around Town'
                      : !needsSectionComplete
                        ? 'Simple Needs & Problems'
                        : 'Everyday Essentials';

            const LockedIcon = () => (
              <View style={styles.lockIconWrap}>
                <View style={styles.lockShackle} />
                <View style={styles.lockBody}>
                  <View style={styles.lockKeyhole} />
                </View>
              </View>
            );

            const SectionRow = ({
              number,
              title,
              subtitle,
              complete,
              unlocked,
              category,
            }) => (
              <TouchableOpacity
                style={[
                  styles.a1SectionRow,
                  !unlocked && styles.a1SectionRowLocked,
                ]}
                disabled={!unlocked}
                onPress={() => unlocked && openSection(category)}
              >
                <View style={styles.a1SectionLeft}>
                  {complete ? (
                    <View style={styles.sectionCompleteMiniCheck}>
                      <Text style={styles.sectionCompleteMiniCheckText}>✓</Text>
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.sectionNumberCircle,
                        !unlocked && styles.sectionNumberCircleLocked,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sectionNumberText,
                          !unlocked && styles.sectionNumberTextLocked,
                        ]}
                      >
                        {number}
                      </Text>
                    </View>
                  )}

                  <View style={styles.courseSectionTextWrap}>
                    <Text
                      style={[
                        styles.a1SectionTitle,
                        !unlocked && styles.a1SectionTitleLocked,
                      ]}
                    >
                      {title}
                    </Text>
                    <Text style={styles.a1SectionSubtitle}>{subtitle}</Text>
                  </View>
                </View>

                {unlocked ? (
                  <Text style={styles.a1SectionChevron}>›</Text>
                ) : (
                  <LockedIcon />
                )}
              </TouchableOpacity>
            );

            const LockedCollectionRow = ({ title, subtitle, artwork }) => (
              <View style={[styles.collectionCompactRow, styles.a1SectionRowLocked]}>
                <View style={styles.collectionCompactTextWrap}>
                  <Text style={styles.a1SectionTitleLocked}>{title}</Text>
                  <Text style={styles.a1SectionSubtitle}>{subtitle}</Text>
                </View>

                <View style={styles.lockedCollectionRight}>
                  {artwork ? (
                    <Image
                      source={artwork}
                      style={styles.lockedCollectionArtwork}
                      resizeMode="contain"
                    />
                  ) : null}
                  <LockedIcon />
                </View>
              </View>
            );

            return (
              <>
                {/* A1 LEVEL */}
                <View style={styles.levelCard}>
                  <TouchableOpacity
                    style={styles.levelHeader}
                    activeOpacity={0.8}
                    onPress={() =>
                      setExpandedLevel(prev => (prev === 'A1' ? null : 'A1'))
                    }
                  >
                    <View style={styles.levelBadge}>
                      <Text style={styles.levelBadgeText}>A1</Text>
                    </View>

                    <View style={styles.levelInfo}>
                      <Text style={styles.levelTitle}>Beginner</Text>
                      <Text style={styles.levelProgressText}>
                        Italian foundations
                      </Text>

                      <View style={styles.a1CourseProgressTrack}>
                        <View
                          style={[
                            styles.a1CourseProgressFill,
                            { width: a1Progress },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.levelRight}>
                      <Image
                        source={APP_A1_COMPLETION}
                        style={styles.levelCompletionBadge}
                        resizeMode="contain"
                      />
                      <Text style={styles.courseExpandChevron}>
                        {expandedLevel === 'A1' ? '⌃' : '⌄'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {expandedLevel === 'A1' ? (
                    <View style={styles.levelCollectionsWrap}>
                      {/* ESSENTIALS COLLECTION */}
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'Essentials' ? null : 'Essentials'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Essentials</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {essentialsCompleted} of {essentialsTotal} sections completed
                            </Text>

                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: essentialsProgress },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.courseHeaderRight}>
                            <Image
                              source={APP_A1_ESSENTIALS}
                              style={styles.collectionArtwork}
                              resizeMode="contain"
                            />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'Essentials' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'Essentials' ? (
                          <>
                            <TouchableOpacity
                              style={styles.a1ContinueButton}
                              onPress={() => openSection(continueEssentials)}
                            >
                              <Text style={styles.a1ContinueButtonText}>
                                {essentialsCompleted === essentialsTotal
                                  ? 'Practice Again'
                                  : 'Continue Learning'}
                              </Text>
                            </TouchableOpacity>

                            <View style={styles.a1SectionList}>
                              <SectionRow
                                number="1"
                                title="Everyday Essentials"
                                subtitle="Greetings, introductions & simple requests"
                                complete={firstSectionComplete}
                                unlocked={true}
                                category="Everyday Essentials"
                              />
                              <SectionRow
                                number="2"
                                title="Food & Drink"
                                subtitle="Food, drinks & simple restaurant language"
                                complete={foodSectionComplete}
                                unlocked={foodUnlocked}
                                category="Food & Drink"
                              />
                              <SectionRow
                                number="3"
                                title="People & Family"
                                subtitle="Family, friends & simple relationships"
                                complete={peopleSectionComplete}
                                unlocked={peopleUnlocked}
                                category="People & Family"
                              />
                              <SectionRow
                                number="4"
                                title="At Home"
                                subtitle="Rooms, objects & simple descriptions"
                                complete={homeSectionComplete}
                                unlocked={homeUnlocked}
                                category="At Home"
                              />
                              <SectionRow
                                number="5"
                                title="Around Town"
                                subtitle="Places, directions & getting around"
                                complete={townSectionComplete}
                                unlocked={townUnlocked}
                                category="Around Town"
                              />
                              <SectionRow
                                number="6"
                                title="Simple Needs & Problems"
                                subtitle="Asking for help & handling simple problems"
                                complete={needsSectionComplete}
                                unlocked={needsUnlocked}
                                category="Simple Needs & Problems"
                              />
                            </View>

                            <View style={styles.a1MilestoneRow}>
                              <View style={styles.a1MiniBadge}>
                                <Image
                                  source={APP_A1_ESSENTIALS_BADGE}
                                  style={styles.a1MiniBadgeImage}
                                  resizeMode="contain"
                                />
                              </View>

                              <View style={styles.a1MilestoneTextWrap}>
                                <Text style={styles.a1MilestoneTitle}>
                                  Essentials Badge
                                </Text>
                                <Text style={styles.a1MilestoneSubtitle}>
                                  Complete all six sections to earn this badge
                                </Text>
                              </View>
                            </View>
                          </>
                        ) : null}
                      </View>

                      {/* DAILY LIFE COLLECTION */}
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'Daily Life' ? null : 'Daily Life'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Daily Life</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {dailyLifeCompleted} of 4 sections completed
                            </Text>

                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: `${dailyLifeCompleted * 25}%` },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.courseHeaderRight}>
                            <Image
                              source={APP_DAILY_LIFE}
                              style={styles.dailyLifeArtwork}
                              resizeMode="contain"
                            />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'Daily Life' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'Daily Life' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow
                              number="1"
                              title="Daily Routine"
                              subtitle="Everyday actions & simple routines"
                              complete={dailyRoutineComplete}
                              unlocked={dailyRoutineUnlocked}
                              category="Daily Routine"
                            />

                            <SectionRow
                              number="2"
                              title="Time & Schedules"
                              subtitle="Time, appointments & getting there"
                              complete={timeSchedulesComplete}
                              unlocked={timeSchedulesUnlocked}
                              category="Time & Schedules"
                            />

                            <SectionRow
                              number="3"
                              title="Work & Study"
                              subtitle="School, classes & study tools"
                              complete={workStudyComplete}
                              unlocked={workStudyUnlocked}
                              category="Work & Study"
                            />

                            <SectionRow
                              number="4"
                              title="Free Time"
                              subtitle="Hobbies, music & simple leisure"
                              complete={freeTimeComplete}
                              unlocked={freeTimeUnlocked}
                              category="Free Time"
                            />

                            <View style={styles.a1MilestoneRow}>
                              <View style={styles.a1MiniBadge}>
                                <Image
                                  source={APP_DAILY_LIFE_BADGE}
                                  style={styles.a1MiniBadgeImage}
                                  resizeMode="contain"
                                />
                              </View>

                              <View style={styles.a1MilestoneTextWrap}>
                                <Text style={styles.a1MilestoneTitle}>
                                  Daily Life Badge
                                </Text>
                                <Text style={styles.a1MilestoneSubtitle}>
                                  Complete all four sections to earn this badge
                                </Text>
                              </View>
                            </View>
                          </View>
                        ) : null}
                      </View>

                      {/* PEOPLE & DESCRIPTIONS COLLECTION */}
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'People & Descriptions' ? null : 'People & Descriptions'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>People & Descriptions</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {peopleDescriptionsCompleted} of 4 sections completed
                            </Text>

                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: `${peopleDescriptionsCompleted * 25}%` },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.courseHeaderRight}>
                            <Image
                              source={APP_PEOPLE_DESCRIPTIONS}
                              style={styles.collectionArtwork}
                              resizeMode="contain"
                            />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'People & Descriptions' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'People & Descriptions' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow
                              number="1"
                              title="Appearance"
                              subtitle="Height, hair, eyes & simple appearance"
                              complete={appearanceComplete}
                              unlocked={appearanceUnlocked}
                              category="Appearance"
                            />

                            <SectionRow
                              number="2"
                              title="Personality"
                              subtitle="Simple traits & describing character"
                              complete={personalityComplete}
                              unlocked={personalityUnlocked}
                              category="Personality"
                            />

                            <SectionRow
                              number="3"
                              title="Clothes & Colors"
                              subtitle="Common clothes, colors & what people wear"
                              complete={clothesColorsComplete}
                              unlocked={clothesColorsUnlocked}
                              category="Clothes & Colors"
                            />

                            <SectionRow
                              number="4"
                              title="Describing People"
                              subtitle="Combine appearance, personality & clothing"
                              complete={describingPeopleComplete}
                              unlocked={describingPeopleUnlocked}
                              category="Describing People"
                            />

                            <View style={styles.a1MilestoneRow}>
                              <View style={styles.a1MiniBadge}>
                                <Image
                                  source={APP_PEOPLE_BADGE}
                                  style={styles.a1MiniBadgeImage}
                                  resizeMode="contain"
                                />
                              </View>

                              <View style={styles.a1MilestoneTextWrap}>
                                <Text style={styles.a1MilestoneTitle}>
                                  People & Descriptions Badge
                                </Text>
                                <Text style={styles.a1MilestoneSubtitle}>
                                  Complete all four sections to earn this badge
                                </Text>
                              </View>
                            </View>
                          </View>
                        ) : null}
                      </View>

                      {/* Remaining A1 collections */}
                      {/* GETTING AROUND COLLECTION */}
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'Getting Around' ? null : 'Getting Around'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Getting Around</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {gettingAroundCompleted} of 4 sections completed
                            </Text>

                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: `${gettingAroundCompleted * 25}%` },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.courseHeaderRight}>
                            <Image
                              source={APP_GETTING_AROUND}
                              style={styles.collectionArtwork}
                              resizeMode="contain"
                            />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'Getting Around' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'Getting Around' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow
                              number="1"
                              title="Transport"
                              subtitle="Common ways to travel around town"
                              complete={transportComplete}
                              unlocked={transportUnlocked}
                              category="Transport"
                            />

                            <SectionRow
                              number="2"
                              title="Directions"
                              subtitle="Turn, go straight & locate places"
                              complete={directionsComplete}
                              unlocked={directionsUnlocked}
                              category="Directions"
                            />

                            <SectionRow
                              number="3"
                              title="Tickets & Stations"
                              subtitle="Tickets, platforms & departure information"
                              complete={ticketsStationsComplete}
                              unlocked={ticketsStationsUnlocked}
                              category="Tickets & Stations"
                            />

                            <SectionRow
                              number="4"
                              title="Simple Travel"
                              subtitle="Airports, hotels & basic travel plans"
                              complete={simpleTravelComplete}
                              unlocked={simpleTravelUnlocked}
                              category="Simple Travel"
                            />

                            <View style={styles.a1MilestoneRow}>
                              <View style={styles.a1MiniBadge}>
                                <Image
                                  source={APP_GETTING_BADGE}
                                  style={styles.a1MiniBadgeImage}
                                  resizeMode="contain"
                                />
                              </View>

                              <View style={styles.a1MilestoneTextWrap}>
                                <Text style={styles.a1MilestoneTitle}>
                                  Getting Around Badge
                                </Text>
                                <Text style={styles.a1MilestoneSubtitle}>
                                  Complete all four sections to earn this badge
                                </Text>
                              </View>
                            </View>
                          </View>
                        ) : null}
                      </View>
                      {/* SHOPPING & SERVICES COLLECTION */}
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'Shopping & Services' ? null : 'Shopping & Services'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Shopping & Services</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {shoppingServicesCompleted} of 5 sections completed
                            </Text>

                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: `${shoppingServicesCompleted * 20}%` },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.courseHeaderRight}>
                            <Image
                              source={APP_SHOPPING_SERVICES}
                              style={styles.collectionArtwork}
                              resizeMode="contain"
                            />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'Shopping & Services' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'Shopping & Services' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow
                              number="1"
                              title="Numbers & Prices"
                              subtitle="Useful numbers, euros & simple prices"
                              complete={numbersPricesComplete}
                              unlocked={numbersPricesUnlocked}
                              category="Numbers & Prices"
                            />

                            <SectionRow
                              number="2"
                              title="In a Shop"
                              subtitle="Find, choose & ask to see things"
                              complete={inAShopComplete}
                              unlocked={inAShopUnlocked}
                              category="In a Shop"
                            />

                            <SectionRow
                              number="3"
                              title="Clothes & Sizes"
                              subtitle="Sizes, fitting rooms & how clothes fit"
                              complete={clothesSizesComplete}
                              unlocked={clothesSizesUnlocked}
                              category="Clothes & Sizes"
                            />

                            <SectionRow
                              number="4"
                              title="Everyday Services"
                              subtitle="Post office, bank & common local services"
                              complete={everydayServicesComplete}
                              unlocked={everydayServicesUnlocked}
                              category="Everyday Services"
                            />

                            <SectionRow
                              number="5"
                              title="Paying & Asking for Help"
                              subtitle="Cards, cash, receipts & simple problems"
                              complete={payingHelpComplete}
                              unlocked={payingHelpUnlocked}
                              category="Paying & Asking for Help"
                            />

                            <View style={styles.a1MilestoneRow}>
                              <View style={styles.a1MiniBadge}>
                                <Image
                                  source={APP_SHOPPING_BADGE}
                                  style={styles.a1MiniBadgeImage}
                                  resizeMode="contain"
                                />
                              </View>

                              <View style={styles.a1MilestoneTextWrap}>
                                <Text style={styles.a1MilestoneTitle}>
                                  Shopping & Services Badge
                                </Text>
                                <Text style={styles.a1MilestoneSubtitle}>
                                  Complete all five sections to earn this badge
                                </Text>
                              </View>
                            </View>
                          </View>
                        ) : null}
                      </View>
                      {/* PLANS & SIMPLE COMMUNICATION COLLECTION */}
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'Plans & Simple Communication'
                                ? null
                                : 'Plans & Simple Communication'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>
                              Plans & Simple Communication
                            </Text>
                            <Text style={styles.a1CourseProgressText}>
                              {plansCommunicationCompleted} of 5 sections completed
                            </Text>

                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: `${plansCommunicationCompleted * 20}%` },
                                ]}
                              />
                            </View>
                          </View>

                          <View style={styles.courseHeaderRight}>
                            <Image
                              source={APP_PLANS}
                              style={styles.collectionArtwork}
                              resizeMode="contain"
                            />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'Plans & Simple Communication' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'Plans & Simple Communication' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow
                              number="1"
                              title="Days & Dates"
                              subtitle="Weekdays, next week & simple calendar plans"
                              complete={daysDatesComplete}
                              unlocked={daysDatesUnlocked}
                              category="Days & Dates"
                            />

                            <SectionRow
                              number="2"
                              title="Weather"
                              subtitle="Simple weather for everyday plans"
                              complete={weatherComplete}
                              unlocked={weatherUnlocked}
                              category="Weather"
                            />

                            <SectionRow
                              number="3"
                              title="Making Plans"
                              subtitle="Suggest places, times & when to meet"
                              complete={makingPlansComplete}
                              unlocked={makingPlansUnlocked}
                              category="Making Plans"
                            />

                            <SectionRow
                              number="4"
                              title="Invitations & Responses"
                              subtitle="Accept, decline & suggest another time"
                              complete={invitationsResponsesComplete}
                              unlocked={invitationsResponsesUnlocked}
                              category="Invitations & Responses"
                            />

                            <SectionRow
                              number="5"
                              title="Messages & Simple Communication"
                              subtitle="Calls, texts & short everyday updates"
                              complete={messagesCommunicationComplete}
                              unlocked={messagesCommunicationUnlocked}
                              category="Messages & Simple Communication"
                            />

                            <View style={styles.a1MilestoneRow}>
                              <View style={styles.a1MiniBadge}>
                                <Image
                                  source={APP_PLANS_BADGE}
                                  style={styles.a1MiniBadgeImage}
                                  resizeMode="contain"
                                />
                              </View>

                              <View style={styles.a1MilestoneTextWrap}>
                                <Text style={styles.a1MilestoneTitle}>
                                  Plans & Communication Badge
                                </Text>
                                <Text style={styles.a1MilestoneSubtitle}>
                                  Complete all five sections to earn this badge
                                </Text>
                              </View>
                            </View>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.levelCompletionRow}>
                        <Image
                          source={APP_A1_COMPLETION}
                          style={styles.a1CompletionPreview}
                          resizeMode="contain"
                        />
                        <View style={styles.a1MilestoneTextWrap}>
                          <Text style={styles.a1MilestoneTitle}>A1 Completion</Text>
                          <Text style={styles.a1MilestoneSubtitle}>
                            Complete every A1 collection to earn this medal
                          </Text>
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>

                {/* FUTURE LEVELS */}
                {[
                  ['A2', 'Elementary'],
                  ['B1', 'Intermediate'],
                  ['B2', 'Upper Intermediate'],
                  ['C1', 'Advanced'],
                ].map(([level, label]) => (
                  <View key={level} style={[styles.levelCard, styles.futureLevelCard]}>
                    <View style={styles.levelHeader}>
                      <View style={[styles.levelBadge, styles.futureLevelBadge]}>
                        <Text style={styles.futureLevelBadgeText}>{level}</Text>
                      </View>

                      <View style={styles.levelInfo}>
                        <Text style={styles.futureLevelTitle}>{label}</Text>
                        <Text style={styles.a1SectionSubtitle}>Coming later</Text>
                      </View>

                      <LockedIcon />
                    </View>
                  </View>
                ))}
              </>
            );
          })()}

        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: { flex: 1, backgroundColor: '#E8E2D5', alignItems: 'center', justifyContent: 'center' },
  container: { flex: 1, backgroundColor: '#F4EFE6', width: '100%', maxWidth: 440, shadowColor: '#2B2B2B', shadowOpacity: 0.1, shadowRadius: 20, elevation: 5 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 40, alignItems: 'center' },
  
  // --- TOP HEADER ---
  topHeader: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  hamburgerMenu: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#DCD2C5',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  hamburgerLine: {
    width: 16,
    height: 1.5,
    backgroundColor: '#2B2B2B',
  },

  dashboardLogoWrap: {
  width: '100%',
  height: 100,
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: -90,
  marginBottom: 12,
  overflow: 'hidden',
  },

  dashboardLogoImage: {
    width: 190,
    height: 150,
  },

  streakContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakTextColumn: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  welcomeHeroShadow: {
    width: '100%',
    height: 235,
    borderRadius: 24,
    marginBottom: 28,
    shadowColor: '#2B2B2B',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 5,
  },
  welcomeHeroCard: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    backgroundColor: '#274B3A',
    overflow: 'hidden',
  },

// --- VILLAGE ILLUSTRATION ---

welcomeVillage: {
  position: 'absolute',
  right: -8,
  top: 0,
  width: '62%',
  height: '100%',
},

// --- LEFT CONTENT ---

welcomeContent: {
  position: 'absolute',
  left: 24,
  top: 0,
  bottom: 0,
  width: '52%',
},

welcomeLabel: {
  position: 'absolute',
  top: 28,
  left: 0,

  fontSize: 12,
  fontFamily: 'Lato_700Bold',
  color: '#7C8F73',
  letterSpacing: 0.5,
},

welcomeHeadline: {
  position: 'absolute',
  top: 58,
  left: 0,

  fontSize: 18,
  lineHeight: 26,
  fontFamily: 'PlayfairDisplay_400Regular',
  color: '#F4EFE6',
},

// --- FLAG ---

flagLineContainer: {
  position: 'absolute',
  top: 122,
  left: 0,

  flexDirection: 'row',
  width: 90,
  height: 2,
},

// --- DAILY GOAL / TIMER ---

timerOverlayContainer: {
  position: 'absolute',
  left: 0,
  bottom: 22,
  width: 150,
},

dailyGoalLabel: {
  fontSize: 11,
  fontFamily: 'Lato_700Bold',
  color: '#7C8F73',
  letterSpacing: 0.8,
  marginBottom: 5,
},

timerTextMain: {
  fontSize: 20,
  fontFamily: 'PlayfairDisplay_700Bold',
  color: '#F4EFE6',
  marginBottom: 8,
},

timerTextSub: {
  fontSize: 13,
  fontFamily: 'Lato_400Regular',
  color: '#F4EFE6',
  opacity: 0.8,
},

timerBarTrack: {
  width: 140,
  height: 5,
  backgroundColor: 'rgba(244, 239, 230, 0.30)',
  borderRadius: 3,
  overflow: 'hidden',
},

timerBarFill: {
  height: '100%',
  backgroundColor: '#7C8F73',
  borderRadius: 3,
},
  // --- SENTENCE PRACTICE ---
  practiceScreen: {
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 40,
    alignItems: 'center',
  },
  practicePromptCard: {
    width: '100%',
    backgroundColor: '#F8F5F0',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5DDD2',
    padding: 26,
    marginBottom: 20,
    shadowColor: '#2B2B2B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  builderAnswerReveal: {
    fontSize: 17,
    lineHeight: 24,
    fontFamily: 'PlayfairDisplay_400Regular',
    color: '#8B4A3C',
    textAlign: 'center',
    marginBottom: 4,
  },

  feedbackCardCorrect: {
    backgroundColor: '#E7EFE8',
    borderColor: '#8FA58F',
  },
  feedbackCardIncorrect: {
    backgroundColor: '#F4E5E0',
    borderColor: '#C98F80',
  },
  feedbackAnswerReveal: {
    fontSize: 16,
    lineHeight: 23,
    fontFamily: 'PlayfairDisplay_400Regular',
    color: '#8B4A3C',
    textAlign: 'center',
    marginBottom: 6,
  },

  practiceEnglish: {
    fontSize: 25,
    lineHeight: 34,
    fontFamily: 'PlayfairDisplay_400Regular',
    color: '#2B2B2B',
    textAlign: 'center',
    marginBottom: 24,
  },
  answerArea: {
    width: '100%',
    minHeight: 92,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DED6CB',
    backgroundColor: '#F4EFE6',
    padding: 12,
    justifyContent: 'center',
  },
  answerPlaceholder: {
    fontSize: 13,
    fontFamily: 'Lato_400Regular',
    color: '#A69D91',
    textAlign: 'center',
  },
  tileWrap: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    justifyContent: 'center',
  },
  wordTile: {
    minHeight: 48,
    minWidth: 58,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D7CEC1',
    backgroundColor: '#F8F5F0',
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordTileText: {
    fontSize: 15,
    fontFamily: 'Lato_700Bold',
    color: '#2B2B2B',
  },
  answerTile: {
    minHeight: 46,
    minWidth: 56,
    borderRadius: 20,
    backgroundColor: '#274B3A',
    paddingVertical: 11,
    paddingHorizontal: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerTileText: {
    fontSize: 15,
    fontFamily: 'Lato_700Bold',
    color: '#F4EFE6',
  },
  grammarWordTile: {
    borderColor: '#9A8F80',
    backgroundColor: '#F3EEE5',
  },
  grammarTileText: {
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
    textDecorationLine: 'underline',
    textDecorationStyle: 'solid',
  },
  answerGrammarTile: {
    backgroundColor: '#395C4A',
  },
  grammarTileTextSelected: {
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
    textDecorationLine: 'underline',
  },
  grammarNoteCard: {
    width: '100%',
    marginTop: 18,
    backgroundColor: '#EFE8DC',
    borderRadius: 14,
    borderLeftWidth: 3,
    borderLeftColor: '#C04B35',
    paddingVertical: 13,
    paddingHorizontal: 15,
  },
  grammarNoteEyebrow: {
    fontSize: 9,
    lineHeight: 11,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 1,
    color: '#6B7468',
    marginBottom: 4,
  },
  grammarNoteToken: {
    fontSize: 17,
    fontFamily: 'PlayfairDisplay_700Bold',
    fontStyle: 'italic',
    color: '#274B3A',
    marginBottom: 4,
  },
  grammarNoteText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Lato_400Regular',
    color: '#4B463F',
  },
  grammarNoteDismiss: {
    fontSize: 9,
    fontFamily: 'Lato_400Regular',
    color: '#94897C',
    marginTop: 7,
    textAlign: 'right',
  },

  wordOrderHintCard: {
    width: '100%',
    marginTop: 16,
    backgroundColor: '#E8EDE3',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D5DED0',
    paddingVertical: 13,
    paddingHorizontal: 15,
  },
  wordOrderHintLabel: {
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    color: '#748366',
    letterSpacing: 1.2,
    marginBottom: 5,
  },
  wordOrderHintText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Lato_400Regular',
    color: '#3F493D',
  },
  wordOrderHintExample: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
    color: '#274B3A',
    marginTop: 6,
  },

  practicePrimaryButton: {
    width: '100%',
    backgroundColor: '#274B3A',
    borderRadius: 24,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 22,
  },
  practicePrimaryButtonText: {
    color: '#F4EFE6',
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.8,
  },
  practiceFeedbackArea: {
    width: '100%',
    marginTop: 20,
    alignItems: 'center',
  },
  accentKeyboardBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F4EFE6',
    borderTopWidth: 1,
    borderTopColor: '#DCD2C5',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  accentKeyboardFallback: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    paddingVertical: 4,
  },
  accentKey: {
    width: 38,
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#D7CEC1',
    backgroundColor: '#FBF8F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentKeyText: {
    fontSize: 20,
    fontWeight: '400',
    color: '#2B2B2B',
  },

  practiceTextInput: {
    width: '100%',
    minHeight: 58,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DED6CB',
    backgroundColor: '#F4EFE6',
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: 'Lato_400Regular',
    color: '#2B2B2B',
  },

  // --- SECTION HEADERS ---
  sectionHeaderRow: { flexDirection: 'row', width: '100%', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 12, fontFamily: 'Lato_700Bold', color: '#2B2B2B', letterSpacing: 1 },
  sectionAction: { fontSize: 12, fontFamily: 'Lato_400Regular', color: '#8C857B' },

  // --- SECTION COMPLETE ---
  sectionCompleteScreen: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 24,
    paddingTop: 90,
    paddingBottom: 40,
    alignItems: 'center',
  },
  sectionCompleteCheck: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#E3EBE3',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  sectionCompleteCheckText: {
    fontSize: 38,
    color: '#274B3A',
    fontFamily: 'Lato_700Bold',
  },
  sectionCompleteEyebrow: {
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.4,
    marginBottom: 8,
  },
  sectionCompleteTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
    marginBottom: 10,
  },
  sectionCompleteSubtitle: {
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Lato_400Regular',
    color: '#7F776D',
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: 28,
  },
  sectionCompleteProgressCard: {
    width: '100%',
    backgroundColor: '#F8F5F0',
    borderWidth: 1,
    borderColor: '#E1D9CE',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  sectionCompleteProgressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionCompleteProgressLabel: {
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1,
  },
  sectionCompleteProgressValue: {
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
  },
  badgeCelebrationWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 18,
  },
  badgeAnimationStage: {
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCelebrationRing: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 2,
    borderColor: '#A7B5A6',
  },
  badgeCelebrationImage: {
    width: 132,
    height: 132,
  },
  badgeCelebrationTextWrap: {
    alignItems: 'center',
    marginTop: 4,
  },
  badgeCelebrationTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'PlayfairDisplay_600SemiBold',
    color: '#274B3A',
    textAlign: 'center',
  },
  badgeCelebrationSubtitle: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.9,
    color: '#7A746B',
    textTransform: 'uppercase',
  },

  sectionCompleteBadgePreview: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1EBE1',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  sectionCompleteBadgeImage: {
    width: 58,
    height: 58,
    opacity: 0.38,
    marginRight: 14,
  },
  sectionCompleteBadgeTextWrap: {
    flex: 1,
  },
  sectionCompleteBadgeTitle: {
    fontSize: 14,
    fontFamily: 'Lato_700Bold',
    color: '#4A453F',
    marginBottom: 3,
  },
  sectionCompleteBadgeSubtitle: {
    fontSize: 11,
    fontFamily: 'Lato_400Regular',
    color: '#8F867B',
  },
  sectionCompleteMiniCheck: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sectionCompleteMiniCheckText: {
    fontSize: 15,
    fontFamily: 'Lato_700Bold',
    color: '#F4EFE6',
  },

  // --- FULL A1 COURSE COMPLETION ---
  a1FullCompletionScreen: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 24,
    paddingTop: 72,
    paddingBottom: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  a1FullCompletionEyebrow: {
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.6,
    marginBottom: 8,
  },
  a1FullCompletionStage: {
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  a1FullCompletionBadge: {
    width: 218,
    height: 218,
  },
  a1CelebrationBurst: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: '#D9CBAF',
  },
  a1Spark: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#B7A277',
  },
  a1SparkTop: {
    top: -4,
    left: 106,
  },
  a1SparkUpperRight: {
    top: 27,
    right: 18,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  a1SparkRight: {
    top: 106,
    right: -4,
  },
  a1SparkLowerRight: {
    bottom: 24,
    right: 24,
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  a1SparkLowerLeft: {
    bottom: 24,
    left: 24,
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  a1SparkLeft: {
    top: 106,
    left: -4,
  },
  a1SparkUpperLeft: {
    top: 27,
    left: 18,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  a1FullCompletionTextWrap: {
    width: '100%',
    alignItems: 'center',
  },
  a1FullCompletionTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#274B3A',
    textAlign: 'center',
  },
  a1FullCompletionSubtitle: {
    marginTop: 8,
    maxWidth: 310,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Lato_400Regular',
    color: '#7A746B',
    textAlign: 'center',
  },
  a1FullCompletionSummary: {
    width: '100%',
    maxWidth: 320,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F5F0',
    borderWidth: 1,
    borderColor: '#E1D9CE',
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 24,
    marginBottom: 18,
  },
  a1FullCompletionStat: {
    flex: 1,
    alignItems: 'center',
  },
  a1FullCompletionStatNumber: {
    fontSize: 22,
    lineHeight: 26,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#274B3A',
  },
  a1FullCompletionStatLabel: {
    marginTop: 2,
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    color: '#8A8176',
    letterSpacing: 1.1,
  },
  a1FullCompletionDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#DDD3C5',
  },
  a1FullCompletionButtonWrap: {
    width: '100%',
  },

  // --- A1 COURSE CARD ---
  levelCard: {
    width: '100%',
    backgroundColor: '#FBF8F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DED5C8',
    marginBottom: 12,
    overflow: 'hidden',
  },
  levelHeader: {
    width: '100%',
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  levelBadge: {
    width: 54,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  levelBadgeText: {
    fontSize: 18,
    fontFamily: 'Lato_700Bold',
    color: '#F4EFE6',
  },
  levelInfo: {
    flex: 1,
    minWidth: 0,
  },
  levelTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontFamily: 'PlayfairDisplay_600SemiBold',
    color: '#2B2B2B',
  },
  levelProgressText: {
    marginTop: 2,
    marginBottom: 8,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Lato_400Regular',
    color: '#7A746B',
  },
  levelRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },
  levelCompletionBadge: {
    width: 52,
    height: 52,
    opacity: 0.42,
  },
  levelCollectionsWrap: {
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  collectionCard: {
    width: '100%',
    backgroundColor: '#F6F1E9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2D9CC',
    marginBottom: 10,
    overflow: 'hidden',
  },
  collectionHeader: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  collectionHeaderText: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
    justifyContent: 'center',
  },
  collectionArtwork: {
    width: 88,
    height: 88,
  },
  dailyLifeArtwork: {
    width: 88,
    height: 88,
  },
  collectionCompactRow: {
    width: '100%',
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1D9CE',
    backgroundColor: '#F5F1EB',
    marginBottom: 8,
  },
  collectionCompactTextWrap: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  courseSectionTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  levelCompletionRow: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: '#F4EFE6',
    borderWidth: 1,
    borderColor: '#DED5C8',
  },
  a1CompletionPreview: {
    width: 58,
    height: 58,
    opacity: 0.42,
    marginRight: 12,
  },
  futureLevelCard: {
    opacity: 0.65,
    backgroundColor: '#F5F1EB',
  },
  futureLevelBadge: {
    backgroundColor: '#D4CEC5',
  },
  futureLevelBadgeText: {
    fontSize: 18,
    fontFamily: 'Lato_700Bold',
    color: '#7E776D',
  },
  futureLevelTitle: {
    fontSize: 18,
    lineHeight: 23,
    fontFamily: 'PlayfairDisplay_600SemiBold',
    color: '#777066',
  },

  a1CourseCard: {
    width: '100%',
    backgroundColor: '#F8F5F0',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DED5C9',
    padding: 16,
    marginBottom: 18,
    shadowColor: '#2B2B2B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  courseHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  courseExpandChevron: {
    fontSize: 20,
    lineHeight: 24,
    fontFamily: 'Lato_700Bold',
    color: '#7A746B',
    marginLeft: 4,
  },
  sentenceInsightCard: {
    width: '100%',
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#EEF3ED',
    borderWidth: 1,
    borderColor: '#CBD8CA',
  },
  sentenceInsightLabel: {
    fontSize: 9,
    lineHeight: 11,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 1,
    color: '#5F765F',
    marginBottom: 5,
  },
  sentenceInsightText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Lato_400Regular',
    color: '#465346',
  },
  lockedCollectionRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },
  lockedCollectionArtwork: {
    width: 72,
    height: 60,
    opacity: 0.76,
    marginRight: 8,
  },

  writingHintBox: {
    width: '100%',
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  writingHintLabel: {
    fontSize: 9,
    lineHeight: 11,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 1,
    color: '#9A6256',
    marginBottom: 4,
  },
  writingHintText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Lato_400Regular',
    color: '#6C514A',
  },

  a1CourseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 96,
  },
  a1CourseIntro: {
    flex: 1,
    paddingRight: 10,
  },
  a1CourseTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'PlayfairDisplay_600SemiBold',
    color: '#2B2B2B',
  },
  a1CourseProgressText: {
    fontSize: 11,
    fontFamily: 'Lato_400Regular',
    color: '#7F776D',
    marginBottom: 10,
  },
  a1CourseProgressTrack: {
    width: '92%',
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E3DDD4',
    overflow: 'hidden',
  },
  a1CourseProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#274B3A',
  },
  a1CourseImage: {
    width: 118,
    height: 86,
  },
  a1ContinueButton: {
    minHeight: 44,
    marginHorizontal: 14,
    marginTop: 2,
    marginBottom: 10,
    borderRadius: 12,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  a1ContinueButtonText: {
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    color: '#F8F5F0',
  },
  a1SectionList: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#E5DED4',
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#FBF8F3',
  },
  a1SectionRowLocked: {
    opacity: 0.55,
    backgroundColor: '#F5F1EB',
  },
  lockIconWrap: {
    width: 24,
    height: 28,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginRight: 3,
  },
  lockShackle: {
    width: 13,
    height: 11,
    borderWidth: 2,
    borderColor: '#9D968D',
    borderBottomWidth: 0,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    marginBottom: -2,
  },
  lockBody: {
    width: 18,
    height: 14,
    borderRadius: 3,
    backgroundColor: '#A8A198',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockKeyhole: {
    width: 3,
    height: 5,
    borderRadius: 2,
    backgroundColor: '#F4EFE6',
  },

  a1SectionRow: {
    minHeight: 62,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#E9E3DA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  a1SectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  sectionNumberCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E3EBE3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sectionNumberText: {
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
  },
  sectionNumberCircleLocked: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EEE9E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sectionNumberTextLocked: {
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    color: '#A39A8E',
  },
  a1SectionTitle: {
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    color: '#2B2B2B',
    marginBottom: 2,
  },
  a1SectionTitleLocked: {
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    color: '#8E867C',
    marginBottom: 2,
  },
  a1SectionSubtitle: {
    fontSize: 11,
    fontFamily: 'Lato_400Regular',
    color: '#9B9287',
  },
  a1SectionChevron: {
    fontSize: 22,
    fontFamily: 'Lato_400Regular',
    color: '#7F776D',
  },
  a1Lock: {
    fontSize: 17,
    color: '#A39A8E',
  },
  sectionBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFE9DF',
    borderWidth: 1,
    borderColor: '#CDBFAE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  sectionBadgeImage: {
    width: 28,
    height: 24,
  },
  a1MilestoneRow: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginHorizontal: 10,
    marginTop: 8,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: '#F4EFE6',
    borderWidth: 1,
    borderColor: '#DED5C8',
  },
  a1MiniBadge: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  a1MiniBadgeImage: {
    width: 48,
    height: 48,
  },
  a1MilestoneTextWrap: {
    flex: 1,
  },
  a1MilestoneTitle: {
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    color: '#3A3631',
    marginBottom: 2,
  },
  a1MilestoneSubtitle: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: 'Lato_400Regular',
    color: '#8E867C',
  },
  a1MedalLocked: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E7E1D8',
    borderWidth: 1,
    borderColor: '#D2C8BC',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  a1MedalLockedText: {
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    color: '#9D9488',
  },
  a1MedalCaption: {
    fontSize: 9,
    lineHeight: 13,
    fontFamily: 'Lato_400Regular',
    color: '#A0988E',
    marginTop: 8,
    textAlign: 'center',
  },

  // --- NEW MODULE CARDS ---
  newModuleCard: { flexDirection: 'row', width: '100%', backgroundColor: '#F8F5F0', borderRadius: 16, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#EBE4DA', alignItems: 'center' },
  levelSquare: { width: 56, height: 56, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  levelSquareText: { color: '#FFFFFF', fontSize: 22, fontFamily: 'PlayfairDisplay_700Bold' },
  
  moduleCardMiddle: { flex: 1, justifyContent: 'center' },
  newModuleTitle: { fontSize: 16, fontFamily: 'PlayfairDisplay_400Regular', color: '#2B2B2B', marginBottom: 4 },
  newModuleProgress: { fontSize: 11, fontFamily: 'Lato_400Regular', color: '#8C857B', marginBottom: 8 },
  newModuleBarTrack: { width: '80%', height: 4, backgroundColor: '#EBE4DA', borderRadius: 2 },
  newModuleBarFill: { height: '100%', backgroundColor: '#274B3A', borderRadius: 2 },

  moduleCardRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  moduleAssetPlaceholder: { width: 60, height: 45, borderWidth: 1, borderColor: '#EBE4DA', borderStyle: 'dashed', borderRadius: 6 },
  moduleChevron: { fontSize: 20, color: '#8C857B', fontFamily: 'Lato_400Regular', paddingRight: 8 },

  addModuleButton: { flexDirection: 'row', width: '100%', borderRadius: 16, padding: 18, marginBottom: 12, borderWidth: 1, borderColor: '#DCD2C5', borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#F4EFE6' },
  plusCirclePlaceholder: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#274B3A' },
  addModuleText: { fontSize: 13, fontFamily: 'Lato_400Regular', color: '#2B2B2B' },

// --- WELCOME HERO CARD ---

welcomeHeroShadow: {
  width: '100%',
  height: 220,
  marginBottom: 24,

  // ADD THESE TWO LINES:
  backgroundColor: '#274B3A', 
  borderRadius: 16,

  // Your existing shadow code:
  shadowColor: '#2B2B2B',
  shadowOffset: {
    width: 0,
    height: 5,
  },
  shadowOpacity: 0.18,
  shadowRadius: 10,
  elevation: 5,
},

welcomeHeroCard: {
  width: '100%',
  height: '100%',
  borderRadius: 16,
  backgroundColor: '#274B3A',
  position: 'relative',
  overflow: 'hidden',
},

// --- VILLAGE ILLUSTRATION ---

welcomeVillage: {
  position: 'absolute',
  right: -8,
  top: 0,
  width: '80%',
  height: '100%',
},

// --- LEFT CONTENT ---

welcomeContent: {
  position: 'absolute',
  left: 24,
  top: 0,
  bottom: 0,
  width: '52%',
},

welcomeLabel: {
  position: 'absolute',
  top: 28,
  left: 0,
  fontSize: 12,
  fontFamily: 'Lato_700Bold',
  color: '#7C8F73',
  letterSpacing: 0.5,
},

welcomeHeadline: {
  position: 'absolute',
  top: 50,
  left: 0,
  fontSize: 18,
  lineHeight: 26,
  fontFamily: 'PlayfairDisplay_400Regular',
  color: '#F4EFE6',
},

// --- FLAG ---

flagLineContainer: {
  position: 'absolute',
  top: 119,
  left: 0,
  flexDirection: 'row',
  width: 100,
  height: 2,
},

colorSegment: {
  flex: 1,
  height: '100%',
},

// --- DAILY GOAL / TIMER ---

timerOverlayContainer: {
  position: 'absolute',
  left: 0,
  bottom: 22,
  width: 150,
},

dailyGoalLabel: {
  fontSize: 11,
  fontFamily: 'Lato_700Bold',
  color: '#7C8F73',
  letterSpacing: 0.8,
  marginBottom: 5,
},

timerTextMain: {
  fontSize: 20,
  fontFamily: 'PlayfairDisplay_700Bold',
  color: '#F4EFE6',
  marginBottom: 8,
},

timerTextSub: {
  fontSize: 13,
  fontFamily: 'Lato_400Regular',
  color: '#F4EFE6',
  opacity: 0.8,
},

timerBarTrack: {
  width: 160,
  height: 5,
  backgroundColor: 'rgba(244, 239, 230, 0.30)',
  borderRadius: 3,
  overflow: 'hidden',
},

timerBarFill: {
  height: '100%',
  backgroundColor: '#7C8F73',
  borderRadius: 3,
},

  // --- WORD STUDY MODE ---
  studyScreen: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 30,
  },
  studyHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  studyBackButton: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -10,
  },
  studyBack: {
    fontSize: 40,
    lineHeight: 42,
    color: '#2B2B2B',
    fontFamily: 'Lato_400Regular',
  },
  studyProgress: {
    fontSize: 13,
    color: '#8C857B',
    fontFamily: 'Lato_700Bold',
    letterSpacing: 1,
  },
  studySoundToggle: {
    fontSize: 11,
    color: '#7C8F73',
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.5,
  },
  studyCard: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F8F5F0',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5DDD2',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 50,
    paddingBottom: 35,
    shadowColor: '#2B2B2B',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  studyItalian: {
    fontSize: 34,
    lineHeight: 52,
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
    color: '#2B2B2B',
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    overflow: 'visible',
    marginBottom: 4,
  },
  studyPhonetic: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Lato_400Regular',
    color: '#8C857B',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 2,
  },
  swipeHintContainer: {
    width: '100%',
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  swipeHintArrows: {
    fontSize: 28,
    lineHeight: 30,
    color: '#7C8F73',
    fontFamily: 'Lato_400Regular',
    marginBottom: 2,
  },
  swipeHintText: {
    fontSize: 11,
    fontFamily: 'Lato_400Regular',
    color: '#8C857B',
    letterSpacing: 0.2,
  },
  swipeHintSpacer: {
    minHeight: 62,
  },

  studyEnglish: {
    fontSize: 16,
    fontFamily: 'Lato_400Regular',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  studyGenderBadge: {
    marginTop: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#EFEAE2',
    borderWidth: 1,
    borderColor: '#DDD5C9',
    alignSelf: 'center',
  },
  studyGenderText: {
    fontSize: 9,
    lineHeight: 11,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.7,
    color: '#7A746B',
  },

  studyCardSpacer: {
    flex: 1,
    minHeight: 90,
  },
  studyAudioButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  studyAudioIcon: {
    fontSize: 24,
  },
  speakerIconImage: {
    width: 35,
    height: 35,
  },
  streakVisualWrap: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  streakLaurelImage: {
    position: 'absolute',
    width: 54,
    height: 54,
    top: 0,
    left: 0,
  },
  streakNumber: {
    position: 'absolute',
    top: 9,
    alignSelf: 'center',
    fontSize: 23,
    lineHeight: 26,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#C04B35',
    textAlign: 'center',
  },
  streakLabel: {
    marginTop: -6,
    fontSize: 10,
    lineHeight: 12,
    fontFamily: 'Lato_700Bold',
    color: '#5F5A52',
    textAlign: 'center',
  },

  studyNavRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  studyNavText: {
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
  },
  studyNavDisabled: {
    opacity: 0.25,
  },

  // --- WORD RECOGNITION CHECK ---
  recognitionScreen: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 30,
  },
  headerSpacer: {
    width: 34,
  },
  recognitionPromptCard: {
    backgroundColor: '#F8F5F0',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5DDD2',
    paddingHorizontal: 24,
    paddingVertical: 36,
    alignItems: 'center',
    marginBottom: 22,
    shadowColor: '#2B2B2B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  recognitionEyebrow: {
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#8C857B',
    letterSpacing: 1.4,
    marginBottom: 22,
  },
  recognitionWord: {
    fontSize: 38,
    lineHeight: 46,
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  recognitionAudioButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recognitionChoices: {
    width: '100%',
    gap: 12,
  },
  recognitionChoice: {
    width: '100%',
    minHeight: 52,
    minHeight: 58,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DED6CB',
    backgroundColor: '#F8F5F0',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  recognitionChoiceCorrect: {
    borderColor: '#7C8F73',
    backgroundColor: '#E8EDE3',
  },
  recognitionChoiceWrong: {
    borderColor: '#C94B3C',
    backgroundColor: '#F7E4D4',
  },
  recognitionChoiceText: {
    fontSize: 15,
    fontFamily: 'Lato_400Regular',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  recognitionFeedbackArea: {
    width: '100%',
    marginTop: 22,
    alignItems: 'center',
  },
  recognitionCorrectText: {
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    color: '#60755B',
    marginBottom: 12,
  },
  recognitionWrongText: {
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    color: '#C04B35',
    marginBottom: 12,
  },
  recognitionContinueButton: {
    width: '100%',
    backgroundColor: '#274B3A',
    borderRadius: 24,
    paddingVertical: 14,
    alignItems: 'center',
  },
  recognitionContinueText: {
    color: '#F4EFE6',
    fontSize: 13,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.7,
  },

  // --- SUB SCREENS (Learn/Build) ---
  subScreenHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 12, marginTop: 10 },
  muteToggleText: { fontSize: 13, fontFamily: 'Lato_700Bold', color: '#7C8F73' },
  card: { backgroundColor: '#F8F5F0', width: '100%', borderRadius: 16, padding: 24, marginBottom: 20, borderWidth: 1, borderColor: '#EBE4DA' },
  button: { backgroundColor: '#274B3A', paddingVertical: 14, borderRadius: 24, alignItems: 'center', width: '100%', marginTop: 12 },
  buttonText: { color: '#F4EFE6', fontSize: 14, letterSpacing: 1, fontFamily: 'Lato_700Bold' },
  backButtonText: { color: '#2B2B2B', fontSize: 15, fontFamily: 'Lato_700Bold' },
  stepTitle: { fontSize: 12, color: '#C94B3C', fontFamily: 'Lato_700Bold', marginBottom: 4, letterSpacing: 1.5 },
  subtitleInstruction: { fontSize: 20, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_700Bold', marginBottom: 20 },
  italianWord: { fontSize: 28, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_700Bold', fontStyle: 'italic', textAlign: 'center' },
  englishWord: { fontSize: 18, color: '#7C8F73', marginBottom: 4, fontFamily: 'Lato_400Regular', textAlign: 'center' },
  posLabel: { fontSize: 12, color: '#A0A0A0', fontStyle: 'italic', textAlign: 'center', marginBottom: 16, fontFamily: 'Lato_400Regular' },
  builderPromptLabel: { fontSize: 12, color: '#C94B3C', fontFamily: 'Lato_700Bold', marginBottom: 6, letterSpacing: 1 },
  builderEnglish: { fontSize: 20, color: '#2B2B2B', fontFamily: 'PlayfairDisplay_700Bold', marginBottom: 16 },
  textInputBuilder: { backgroundColor: '#F4EFE6', width: '100%', padding: 14, borderRadius: 12, fontSize: 16, color: '#2B2B2B', marginBottom: 16, borderWidth: 1, borderColor: '#EBE4DA', fontFamily: 'Lato_400Regular' },
  feedbackCorrect: { fontSize: 14, color: '#27ae60', fontFamily: 'Lato_700Bold', marginBottom: 12, textAlign: 'center' },
  feedbackIncorrect: { fontSize: 14, color: '#C94B3C', fontFamily: 'Lato_700Bold', marginBottom: 12, textAlign: 'center' },

  // --- STARTUP & AUTH SCREEN STYLES ---
  startupOuterWrapper: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F4EFE6',
    alignItems: 'center',
  },
  startupScreen: {
    flex: 1,
    width: '100%',
    height: '100%',
    maxWidth: Platform.OS === 'web' ? 440 : undefined,
    alignSelf: 'stretch',
    backgroundColor: '#F4EFE6',
    position: 'relative',
    overflow: 'hidden',
  },
  startupBackgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    transform: [{ scale: Platform.OS === 'web' ? 1 : 1.055 }],
  },
  startupControls: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: Platform.OS === 'ios' ? 38 : 34,
    alignItems: 'center',
  },
  startupControlsInitial: {
    bottom: 54,
  },
  startupTaglineWrap: {
    position: 'absolute',
    top: '38%',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  startupTagline: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: 'Lato_400Regular',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  startupExistingAccount: {
    marginTop: 13,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  startupExistingAccountText: {
    fontSize: 12,
    fontFamily: 'Lato_400Regular',
    color: '#777066',
    textAlign: 'center',
  },
  startupAccediText: {
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
  },
  startupDots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 18,
  },
  startupDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#CFC7BB',
  },
  startupDotActive: {
    backgroundColor: '#274B3A',
  },
  startupButton: {
    width: '100%',
    backgroundColor: '#274B3A',
    borderRadius: 22,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#2B2B2B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 7,
    elevation: 3,
  },
  startupButtonText: {
    fontSize: 15,
    fontFamily: 'Lato_700Bold',
    color: '#F4EFE6',
    letterSpacing: 0.4,
  },
  startupAuthOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 65,
    paddingBottom: 110,
  },
  startupAuthCard: {
    width: '100%',
    backgroundColor: 'rgba(244,239,230,0.97)',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2D9CC',
    shadowColor: '#2B2B2B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 6,
  },
  startupAuthBack: {
    marginTop: 10,
    alignItems: 'center',
  },
  startupAuthBackText: {
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    color: '#8E867C',
  },
  authTabRow: { flexDirection: 'row', backgroundColor: '#E8E2D5', borderRadius: 10, padding: 3, marginBottom: 16 },
  authTabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  authTabBtnActive: { backgroundColor: '#FFFFFF', shadowColor: '#2B2B2B', shadowOpacity: 0.05, shadowRadius: 4 },
  authTabText: { fontSize: 12, fontFamily: 'Lato_700Bold', color: '#8C857B' },
  authTabTextActive: { color: '#2B2B2B' },
  authInstruction: { fontSize: 14, fontFamily: 'PlayfairDisplay_700Bold', color: '#2B2B2B', marginBottom: 16, textAlign: 'center' },
  authSkipButton: { marginTop: 12, alignItems: 'center' },
  authSkipText: { fontSize: 12, fontFamily: 'Lato_700Bold', color: '#7C8F73' }

});