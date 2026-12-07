import React, { Suspense, useState, useRef, useEffect, useMemo } from 'react';
import { BackButton, PinnedScrollView } from './practice/ScreenChrome';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Image, PanResponder, Animated, Modal, InputAccessoryView, Alert } from 'react-native';
import { Canvas, useFrame, useLoader } from '@react-three/fiber/native';
import { Asset } from 'expo-asset';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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
import { PracticeHomeCards } from './practice/PracticeHomeCards';
import { PracticeFlow } from './practice/PracticeFlow';
import { DailyReviewFlow } from './practice/DailyReviewFlow';
import { TransformPracticeFlow } from './practice/TransformPracticeFlow';
import { ListeningPracticeFlow } from './practice/ListeningPracticeFlow';
import { ErrorNotebookFlow } from './practice/ErrorNotebookFlow';
import { SpeakingPracticeFlow } from './practice/SpeakingPracticeFlow';
import { MasteryFlow } from './practice/MasteryFlow';
import { MasteryCheckFlow } from './practice/MasteryCheckFlow';
import { calculateMasterySummary } from './practice/masteryEngine';
import { getMasteryModuleEndingAtSection, masteryCheckQuestionCount } from './practice/masteryModules';
import { analyzeItalianMistake, getProgressiveMistakeHint } from './practice/mistakeEngine';
import {
  applyReviewResult,
  loadReviewHistory,
  persistReviewHistory,
  reviewKeyForItem,
} from './practice/reviewScheduler';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LESSON_WRITE_ACCESSORY_ID = 'lesson-write-accent-accessory';
const A1_ASSESSMENT_WRITE_ACCESSORY_ID = 'a1-assessment-write-accent-accessory';
const A2_ASSESSMENT_WRITE_ACCESSORY_ID = 'a2-assessment-write-accent-accessory';
const B1_ASSESSMENT_WRITE_ACCESSORY_ID = 'b1-assessment-write-accent-accessory';
const B2_ASSESSMENT_WRITE_ACCESSORY_ID = 'b2-assessment-write-accent-accessory';

// App assets (expected in ./assets/)
const APP_LOGO = require('./assets/logo.png');
const APP_SPEAKER = require('./assets/speaker.png');
const APP_STREAK_LAUREL = require('./assets/streak_laurel.png');
const APP_STREAK_COIN_10_FRONT = require('./assets/streak_10_front.png');
const APP_STREAK_COIN_10_SIDE = require('./assets/streak_10_side.png');
const APP_STREAK_COIN_10_BACK = require('./assets/streak_10_back.png');
const APP_STREAK_COIN_10_MODEL = require('./streak_10.glb');
const APP_STREAK_COIN_50_FRONT = require('./assets/streak_50_front.png');
const APP_STREAK_COIN_50_SIDE = require('./assets/streak_50_side.png');
const APP_STREAK_COIN_50_BACK = require('./assets/streak_50_back.png');
const APP_STREAK_COIN_50_MODEL = require('./streak_50.glb');
const APP_STAMP = require('./assets/stamp.png');
const APP_DAILY_GOAL_BRAVO = require('./assets/bravo_pop.png');
const APP_FINITO = require('./assets/finito.png');
const APP_A1_ESSENTIALS_BADGE = require('./assets/essentials_badge.png');
const APP_A1_COMPLETION = require('./assets/a1_completition.png');
const APP_A2_COMPLETION = require('./assets/A2_completion.png');
const APP_A2_PAST_BADGE = require('./assets/a2_past_experiences_badge.png');
const APP_A2_OPINIONS_BADGE = require('./assets/opinions_badge.png');
const APP_A2_FUTURE_BADGE = require('./assets/future_arrangements_badge.png');
const APP_A2_PAST_HABITS_BADGE = require('./assets/past_habits_badge.png');
const APP_A2_EVERYDAY_PROBLEMS_BADGE = require('./assets/everday_problems_badge.png');
const APP_A2_TRAVEL_STORIES_BADGE = require('./assets/travel_badge.png');
const APP_B1_COMPLETION = require('./assets/b1_completion.png');
const APP_B1_OPINIONS_BADGE = require('./assets/opinions_b1_badge.png');
const APP_B1_STORYTELLING_BADGE = require('./assets/storytelling_badge.png');
const APP_B1_WORK_STUDY_BADGE = require('./assets/work_study_badge.png');
const APP_B1_TRAVEL_SITUATIONS_BADGE = require('./assets/travel_situations_badge.png');
const APP_B1_RELATIONSHIPS_BADGE = require('./assets/relationships_badge.png');
const APP_B1_PROBLEMS_BADGE = require('./assets/problems_b1_badge.png');
const APP_B1_MEDIA_BADGE = require('./assets/media_badge.png');
const APP_B2_COMPLETION = require('./assets/b2_completion.png');
const APP_B2_NUANCED_BADGE = require('./assets/nuanced_badge.png');
const APP_B2_COMPLEX_BADGE = require('./assets/complex_badge.png');
const APP_B2_WORK_PROJECTS_BADGE = require('./assets/work_project_badge.png');
const APP_B2_RELATIONSHIPS_BADGE = require('./assets/relationships_b2_badge.png');
const APP_B2_MEDIA_BADGE = require('./assets/media_b2_badges.png');
const APP_B2_SOCIETY_BADGE = require('./assets/society_badge.png');
const APP_C1_COMPLETION = require('./assets/c1_completion.png');

// Temporary development flag: keep A1/A2/B1/B2 final assessments accessible before course completion.
const ASSESSMENT_PREVIEW_UNLOCKED = false;

const LEVEL_COMPLETION_BADGES = {
  A1: APP_A1_COMPLETION,
  A2: APP_A2_COMPLETION,
  B1: APP_B1_COMPLETION,
  B2: APP_B2_COMPLETION,
  C1: APP_C1_COMPLETION,
};

// Streak coin collection. Each interactive coin uses front, side and back artwork.
// The current streak is stored locally with the rest of the learner's progress.
const STREAK_COIN_SERIES = [
  { days: 10, label: '10 DAYS', title: '10 Day Streak Coin', denomination: '10 LIRE', front: APP_STREAK_COIN_10_FRONT, side: APP_STREAK_COIN_10_SIDE, back: APP_STREAK_COIN_10_BACK, model: APP_STREAK_COIN_10_MODEL },
  { days: 20, label: '20 DAYS', title: '20 Day Streak Coin', denomination: '20 LIRE', front: null, back: null },
  { days: 50, label: '50 DAYS', title: '50 Day Streak Coin', denomination: '50 LIRE', front: APP_STREAK_COIN_50_FRONT, side: APP_STREAK_COIN_50_SIDE, back: APP_STREAK_COIN_50_BACK, model: APP_STREAK_COIN_50_MODEL },
  { days: 100, label: '100 DAYS', title: '100 Day Streak Coin', denomination: '100 LIRE', front: null, back: null },
  { days: 200, label: '200 DAYS', title: '200 Day Streak Coin', denomination: '200 LIRE', front: null, back: null },
  { days: 365, label: '1 YEAR', title: 'One Year Streak Coin', denomination: '1 ANNO', special: true, front: null, back: null },
  { days: 500, label: '500 DAYS', title: '500 Day Streak Coin', denomination: '500 LIRE', front: null, back: null },
];
const APP_DAILY_LIFE_BADGE = require('./assets/daily_life_badge.png');
const APP_GETTING_BADGE = require('./assets/getting_badge.png');
const APP_SHOPPING_BADGE = require('./assets/shopping_badge.png');
const APP_PLANS_BADGE = require('./assets/plans_badge.png');
const APP_PEOPLE_BADGE = require('./assets/people_badge.png');

// All sections that make up the complete A1 course.
// Completing all 28 unlocks the final A1 assessment; the full medal is awarded only after passing it.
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

// Reading comprehension begins at A2, once the learner has enough cumulative
// language for a coherent narrative rather than a string of practice sentences.
// It remains intentionally sporadic and grows in length and interpretive demand
// through B1 and B2.
const READING_STORIES = {
  // Reading passages are cumulative: they should recombine language already
  // introduced by this point in the course rather than testing surprise vocabulary.
  "Telling What Happened": {
    level: "A2",
    title: "La Valigia Sbagliata",
    intro: "Read the whole story once before checking the details. You can reopen it while answering.",
    text: `Sabato mattina sono partita da Firenze per Verona con una valigia nera. Alla stazione ho comprato un caffè e ho aspettato il treno. Dopo due ore sono arrivata a Verona e sono andata a casa di mia sorella.

A casa ho trovato una camicia da uomo, un libro e scarpe molto grandi. “Questa non è la mia valigia!” Ho avuto un problema, quindi ho chiamato la stazione.

Un'ora dopo sono tornata alla stazione. Ho incontrato un uomo con una valigia nera. Ho trovato la mia valigia e alla fine sono tornata da mia sorella. “La prossima volta voglio una valigia rossa!”`,
    questions: [
      { type: "DETAIL", prompt: "Where is the narrator travelling?", choices: ["Florence", "Verona", "Rome", "Perugia"], answer: 1, evidence: "“Sono partita da Firenze per Verona...”" },
      { type: "SEQUENCE", prompt: "When does she discover the wrong suitcase?", choices: ["Before the train arrives", "At the station in Florence", "At her sister’s home", "After returning to Florence"], answer: 2, evidence: "After going to her sister’s home, she finds unfamiliar clothes and says: “Questa non è la mia valigia!”" },
      { type: "DETAIL", prompt: "What does she find?", choices: ["A shirt, a book and large shoes", "Food and a phone", "A red suitcase", "A ticket and a passport"], answer: 0, evidence: "“Ho trovato una camicia da uomo, un libro e scarpe molto grandi.”" },
      { type: "DETAIL", prompt: "What does she do after discovering the problem?", choices: ["She buys a new suitcase", "She calls the station", "She returns to Florence", "She calls a hotel"], answer: 1, evidence: "“Ho avuto un problema, quindi ho chiamato la stazione.”" },
      { type: "INFERENCE", prompt: "Why does she want a red suitcase next time?", choices: ["To make it easier to distinguish from other suitcases", "Because her sister likes red", "Because black suitcases are not allowed", "To make it larger"], answer: 0, evidence: "She travelled with a black suitcase, confused it with another black suitcase, and ends with: “La prossima volta voglio una valigia rossa!”" },
    ],
  },

  "Explaining Choices": {
    level: "A2",
    title: "Treno o Autobus?",
    intro: "Follow the two options and the reason for the final choice.",
    text: `Sabato voglio andare a Roma con un amico. Possiamo andare in treno o in autobus. Il treno costa di più, ma è più comodo. L'autobus costa meno, ma parte molto presto.

Io dico: “Preferisco il treno perché è più comodo.” Il mio amico dice: “Io preferisco l'autobus perché costa meno.” Prima parliamo del prezzo, dopo parliamo del tempo.

Alla fine dico: “Dipende dal tempo. Se piove, andiamo in treno.” Sabato mattina fa bel tempo, quindi andiamo in autobus. Questa volta andiamo senza la macchina.`,
    questions: [
      { type: "DETAIL", prompt: "Where does the narrator want to go?", choices: ["Rome", "Milan", "Verona", "Perugia"], answer: 0, evidence: "“Sabato voglio andare a Roma con un amico.”" },
      { type: "COMPARISON", prompt: "Why does the narrator prefer the train?", choices: ["It is cheaper", "It is more comfortable", "It leaves earlier", "It is closer"], answer: 1, evidence: "“Preferisco il treno perché è più comodo.”" },
      { type: "COMPARISON", prompt: "Why does the friend prefer the bus?", choices: ["It costs less", "It is faster", "It is newer", "It is empty"], answer: 0, evidence: "“Io preferisco l’autobus perché costa meno.”" },
      { type: "CAUSE", prompt: "What does the final choice depend on?", choices: ["The price of coffee", "The weather", "The hotel", "The station"], answer: 1, evidence: "“Dipende dal tempo.”" },
      { type: "DETAIL", prompt: "How do they finally travel?", choices: ["By car", "By train", "By bus", "On foot"], answer: 2, evidence: "“Sabato mattina fa bel tempo, quindi andiamo in autobus.”" },
    ],
  },

  "Background vs Completed Events": {
    level: "A2",
    title: "Una Sera di Pioggia",
    intro: "Notice the background actions and the completed events that interrupt them.",
    text: `Una sera Chiara era a casa. Faceva freddo e pioveva. Mentre guardava un film, ha chiamato Marco. Marco era alla stazione e aspettava l'autobus.

A un certo punto il telefono ha suonato. Marco ha detto: “L'autobus è in ritardo.” Chiara aveva fame, quindi ha mangiato una pizza. Mentre mangiava, Marco è arrivato a casa.

Più tardi hanno guardato il film insieme. Quando il film è finito, non pioveva più. Chiara ha detto: “Prima faceva brutto tempo, ma adesso va bene.”`,
    questions: [
      { type: "BACKGROUND", prompt: "Where was Chiara at the beginning?", choices: ["At home", "At the station", "At work", "At a restaurant"], answer: 0, evidence: "“Una sera Chiara era a casa.”" },
      { type: "BACKGROUND", prompt: "What was Marco doing?", choices: ["Eating pizza", "Waiting for the bus", "Watching a film", "Working"], answer: 1, evidence: "“Marco era alla stazione e aspettava l’autobus.”" },
      { type: "EVENT", prompt: "What happened at a certain point?", choices: ["The film finished", "The phone rang", "The rain stopped", "The bus arrived"], answer: 1, evidence: "“A un certo punto il telefono ha suonato.”" },
      { type: "CAUSE", prompt: "Why did Chiara eat a pizza?", choices: ["She was cold", "She was hungry", "Marco asked her to", "The film ended"], answer: 1, evidence: "“Chiara aveva fame, quindi ha mangiato una pizza.”" },
      { type: "SEQUENCE", prompt: "What was different by the end?", choices: ["It was snowing", "Marco was still at the station", "It was no longer raining", "Chiara left the house"], answer: 2, evidence: "“Quando il film è finito, non pioveva più.”" },
    ],
  },

  "My A2 Story": {
    level: "A2",
    title: "Tre Giorni a Roma",
    intro: "Use the whole A2 course to follow the trip, the problem and the final reflection.",
    text: `L'estate scorsa Luca ha viaggiato in Italia con un amico. Sono andati a Roma in treno. All'inizio Luca era nervoso perché il treno era in ritardo. Mentre aspettavano il treno, Luca ha ricevuto un messaggio dall'albergo.

Quando sono arrivati, hanno avuto un problema in albergo, quindi hanno parlato con la reception. Il problema è stato risolto e dopo sono usciti. Hanno visitato il centro storico e hanno mangiato in un piccolo ristorante.

Luca si è divertito perché la città era bellissima. La cosa migliore era il viaggio con un amico. La cosa peggiore era il ritardo. Da allora Luca preferisce viaggiare in treno. “La prossima volta tornerò in Italia.”`,
    questions: [
      { type: "DETAIL", prompt: "Where did Luca travel?", choices: ["Rome", "Florence", "Turin", "Bologna"], answer: 0, evidence: "“Sono andati a Roma in treno.”" },
      { type: "CAUSE", prompt: "Why was Luca nervous at the beginning?", choices: ["The hotel was closed", "The train was late", "He lost his passport", "It was raining"], answer: 1, evidence: "“All’inizio Luca era nervoso perché il treno era in ritardo.”" },
      { type: "DETAIL", prompt: "Where did Luca have a problem?", choices: ["At the hotel", "At a pharmacy", "At a restaurant", "At home"], answer: 0, evidence: "“Hanno avuto un problema in albergo...”" },
      { type: "DETAIL", prompt: "What was the best thing for Luca?", choices: ["The hotel", "The delay", "The trip with a friend", "The station"], answer: 2, evidence: "“La cosa migliore era il viaggio con un amico.”" },
      { type: "INFERENCE", prompt: "What does Luca prefer after this trip?", choices: ["Travelling by train", "Travelling alone", "Staying at home", "Travelling by bus"], answer: 0, evidence: "“Da allora Luca preferisce viaggiare in treno.”" },
    ],
  },

  "Telling the Whole Story": {
    level: "B1",
    title: "La Camera Sbagliata",
    intro: "Segui l'ordine degli eventi e nota come il narratore collega il problema alla conclusione.",
    evidenceLead: "Nel testo:",
    text: `Matteo era a Torino per lavoro. Aveva prenotato una camera in albergo. Quando è arrivato, ha ricevuto la chiave della camera numero diciassette.

Quando Matteo ha aperto la porta, ha visto una valigia sul letto. La cosa strana è che Matteo viaggiava da solo e quella valigia non era sua. Si è reso conto che aveva ricevuto la chiave sbagliata.

È tornato alla reception e ha spiegato il problema. L'addetto ha capito e gli ha dato un'altra camera.

Ripensandoci, Matteo pensa che la situazione sia stata quasi divertente. La parte peggiore è stata pensare di avere la camera sbagliata. La parte migliore è stata trovare una soluzione subito. Alla fine, tutto aveva senso.`,
    questions: [
      { type: "DETTAGLIO", prompt: "Perché Matteo è a Torino?", choices: ["Per lavoro", "Per studiare", "Per visitare un amico", "Per comprare una macchina"], answer: 0, evidence: "“Matteo era a Torino per lavoro.”" },
      { type: "DETTAGLIO", prompt: "Che cosa vede quando apre la porta?", choices: ["Una bicicletta", "Una valigia", "Un cane", "Un computer"], answer: 1, evidence: "“...ha visto una valigia sul letto.”" },
      { type: "INFERENZA", prompt: "Che cosa capisce Matteo?", choices: ["Ha perso il treno", "Ha ricevuto la chiave sbagliata", "L’albergo è chiuso", "La valigia è sua"], answer: 1, evidence: "“Si è reso conto che aveva ricevuto la chiave sbagliata.”" },
      { type: "SEQUENZA", prompt: "Che cosa fa dopo?", choices: ["Torna alla reception", "Parte per Roma", "Chiama un amico", "Compra una valigia"], answer: 0, evidence: "“È tornato alla reception e ha spiegato il problema.”" },
      { type: "RIFLESSIONE", prompt: "Come vede la situazione ripensandoci?", choices: ["Come un problema ancora grave", "Come qualcosa di quasi divertente", "Come un motivo per cambiare albergo", "Come un errore del treno"], answer: 1, evidence: "“Ripensandoci, Matteo pensa che la situazione sia stata quasi divertente.”" },
    ],
  },

  "Explaining Work & Study": {
    level: "B1",
    title: "Un Progetto Importante",
    intro: "Segui il progetto, la difficoltà principale e ciò che Elisa impara dal lavoro e dal corso.",
    evidenceLead: "Nel testo:",
    text: `Elisa lavora in una piccola azienda. È responsabile di un progetto che finisce il mese prossimo. La scadenza è stretta, quindi deve riorganizzare le sue priorità.

Il collega con cui lavora più spesso ha molta esperienza. Elisa fa domande quando non capisce qualcosa. Preferisce un ambiente di lavoro in cui le persone comunicano chiaramente.

Per il progetto Elisa ha bisogno di una competenza che vuole migliorare: parlare in pubblico. Per questo frequenta un corso molto pratico.

Alla fine il progetto va bene. Elisa capisce che il corso la sta aiutando al lavoro. Il motivo per cui questa esperienza è stata utile è che le ha insegnato a organizzare il lavoro e a comunicare più chiaramente.`,
    questions: [
      { type: "DETTAGLIO", prompt: "Di che cosa è responsabile Elisa?", choices: ["Di un progetto", "Di un albergo", "Di una stazione", "Di un ristorante"], answer: 0, evidence: "“È responsabile di un progetto...”" },
      { type: "CAUSA", prompt: "Perché deve riorganizzare le priorità?", choices: ["La scadenza è stretta", "Il corso è finito", "Il collega è assente", "Vuole cambiare città"], answer: 0, evidence: "“La scadenza è stretta, quindi deve riorganizzare le sue priorità.”" },
      { type: "DETTAGLIO", prompt: "Da chi impara durante il lavoro?", choices: ["Da un cliente", "Dal collega con molta esperienza", "Da sua sorella", "Da un turista"], answer: 1, evidence: "“Il collega con cui lavora più spesso ha molta esperienza.”" },
      { type: "DETTAGLIO", prompt: "Quale competenza vuole migliorare?", choices: ["Scrivere email", "Parlare in pubblico", "Guidare", "Cucinare"], answer: 1, evidence: "“...una competenza che vuole migliorare: parlare in pubblico.”" },
      { type: "IDEA PRINCIPALE", prompt: "Perché il corso è utile?", choices: ["Le insegna a organizzare e comunicare meglio", "Le dà più ferie", "Le permette di evitare il progetto", "Le fa cambiare città"], answer: 0, evidence: "“...le ha insegnato a organizzare il lavoro e a comunicare più chiaramente.”" },
    ],
  },

  "Handling the Situation": {
    level: "B1",
    title: "Una Notte a Bologna",
    intro: "Ricostruisci il problema, le alternative e la soluzione finale.",
    evidenceLead: "Nel testo:",
    text: `Sabato sera Francesca e Amir sono a Bologna. Devono prendere un treno, ma alla stazione scoprono che il treno è stato cancellato.

L'addetto dice che ci sono due alternative. Possono aspettare un altro treno o prendere un autobus sostitutivo. Francesca chiede di chiarire le opzioni perché le informazioni sono cambiate due volte.

Dopo vari tentativi, trovano un'opzione che non costa nulla in più. L'addetto spiega chiaramente la situazione e dà una conferma scritta.

Malgrado l'inconveniente, Francesca e Amir continuano il viaggio. Alla fine capiscono quale servizio devono prendere e arrivano più tardi del previsto. Il problema è stato frustrante, ma hanno trovato una soluzione pratica.`,
    questions: [
      { type: "PROBLEMA", prompt: "Qual è il problema alla stazione?", choices: ["Il treno è cancellato", "Hanno perso i passaporti", "L’albergo è pieno", "Non hanno un biglietto"], answer: 0, evidence: "“...il treno è stato cancellato.”" },
      { type: "OPZIONI", prompt: "Quali alternative ricevono?", choices: ["Un altro treno o un autobus sostitutivo", "Un taxi o un aereo", "Un albergo o un rimborso", "Un treno o una macchina"], answer: 0, evidence: "“Possono aspettare un altro treno o prendere un autobus sostitutivo.”" },
      { type: "CAUSA", prompt: "Perché Francesca chiede di chiarire le opzioni?", choices: ["Le informazioni sono cambiate due volte", "Non parla italiano", "Ha perso il telefono", "Vuole tornare a casa"], answer: 0, evidence: "“...perché le informazioni sono cambiate due volte.”" },
      { type: "DETTAGLIO", prompt: "Che cosa ricevono dall'addetto?", choices: ["Una conferma scritta", "Una nuova valigia", "Una camera", "Un passaporto"], answer: 0, evidence: "“...dà una conferma scritta.”" },
      { type: "RISULTATO", prompt: "Come finisce la situazione?", choices: ["Trovano una soluzione pratica", "Rinunciano al viaggio", "Comprano una macchina", "Restano alla stazione tutta la notte"], answer: 0, evidence: "“...hanno trovato una soluzione pratica.”" },
    ],
  },

  "Relationships in Real Life": {
    level: "B1",
    title: "Due Amiche",
    intro: "Osserva come cambia il rapporto e che cosa permette alle due amiche di riavvicinarsi.",
    evidenceLead: "Nel testo:",
    text: `Marta e Giada si conoscono dai tempi della scuola. Per molti anni hanno avuto un ottimo rapporto e sono rimaste in contatto anche quando vivevano in città diverse.

Con gli anni, però, si sono allontanate poco a poco. Non hanno avuto un vero litigio. Semplicemente, si vedevano meno spesso e parlavano meno.

Un giorno Marta ha scritto a Giada. Si sono incontrate in un bar e hanno parlato sinceramente. Hanno capito di avere ancora molto in comune: la musica, i viaggi e molti ricordi.

Prima di salutarsi hanno deciso di rimanere in contatto. Marta si è sentita a suo agio perché con Giada poteva essere se stessa. Ripensandoci, ha capito che un rapporto stretto può continuare se entrambe fanno uno sforzo.`,
    questions: [
      { type: "DETTAGLIO", prompt: "Da quanto tempo Marta e Giada si conoscono?", choices: ["Dai tempi della scuola", "Da una settimana", "Da un mese", "Dal lavoro"], answer: 0, evidence: "“Si conoscono dai tempi della scuola.”" },
      { type: "CAMBIAMENTO", prompt: "Che cosa succede con gli anni?", choices: ["Si allontanano poco a poco", "Vanno a vivere insieme", "Litigano ogni giorno", "Lavorano insieme"], answer: 0, evidence: "“...si sono allontanate poco a poco.”" },
      { type: "DETTAGLIO", prompt: "Che cosa hanno ancora in comune?", choices: ["Musica e viaggi", "Lo stesso lavoro", "La stessa casa", "La stessa famiglia"], answer: 0, evidence: "“...la musica, i viaggi e molti ricordi.”" },
      { type: "DECISIONE", prompt: "Che cosa decidono prima di salutarsi?", choices: ["Di rimanere in contatto", "Di cambiare città", "Di non vedersi più", "Di lavorare insieme"], answer: 0, evidence: "“...hanno deciso di rimanere in contatto.”" },
      { type: "INFERENZA", prompt: "Perché Marta si sente a suo agio con Giada?", choices: ["Può essere se stessa", "Giada le dà un lavoro", "Vivono nella stessa città", "Non parlano mai"], answer: 0, evidence: "“...con Giada poteva essere se stessa.”" },
    ],
  },

  "Discussing Culture & Society": {
    level: "B1",
    title: "Una Questione Sociale",
    intro: "Segui i diversi punti di vista e il modo in cui la comunità cerca una soluzione.",
    evidenceLead: "Nel testo:",
    text: `In una piccola città c'è un dibattito su un servizio pubblico. Alcune persone pensano che il servizio costi troppo. Altre persone pensano che sia importante per la comunità.

Il servizio aiuta studenti, famiglie e persone anziane. Per questo alcuni abitanti dicono che offre opportunità a persone diverse. Una donna organizza una campagna per sensibilizzare la città sul problema.

Prima di prendere posizione, molte persone cercano informazioni e ascoltano opinioni diverse. Il dibattito continua per più di un'ora.

Alla fine il servizio continua. La città non può spendere più soldi, ma trova una soluzione. Per molti abitanti, il problema mostra che una questione sociale ha spesso diverse cause e più di un punto di vista.`,
    questions: [
      { type: "CONTESTO", prompt: "Su che cosa discutono le persone?", choices: ["Su un servizio pubblico", "Su una vacanza", "Su una partita", "Su un ristorante"], answer: 0, evidence: "“...c’è un dibattito su un servizio pubblico.”" },
      { type: "CONTRASTO", prompt: "Perché alcune persone sono contrarie?", choices: ["Pensano che costi troppo", "Non conoscono la città", "Non usano internet", "Vogliono più traffico"], answer: 0, evidence: "“Alcune persone pensano che il servizio costi troppo.”" },
      { type: "DETTAGLIO", prompt: "Che cosa fa la campagna?", choices: ["Cerca di sensibilizzare sul problema", "Chiude il servizio", "Aumenta i prezzi", "Organizza un viaggio"], answer: 0, evidence: "“...una campagna per sensibilizzare la città sul problema.”" },
      { type: "METODO", prompt: "Che cosa fanno molte persone prima di prendere posizione?", choices: ["Cercano informazioni e ascoltano opinioni diverse", "Ignorano il dibattito", "Votano subito", "Cambiano città"], answer: 0, evidence: "“...cercano informazioni e ascoltano opinioni diverse.”" },
      { type: "RISULTATO", prompt: "Che cosa succede alla fine?", choices: ["Il servizio continua con una soluzione", "Il servizio chiude subito", "La città spende molto di più", "Nessuno trova una soluzione"], answer: 0, evidence: "“Alla fine il servizio continua... ma trova una soluzione.”" },
    ],
  },

  "Defending a Viewpoint": {
    level: "B2",
    title: "Un Dibattito Difficile",
    intro: "Osserva la tesi, l'obiezione e il modo in cui una posizione può diventare più precisa senza essere abbandonata.",
    evidenceLead: "Nel testo:",
    text: `Giovedì alcune persone discutono una proposta per migliorare il servizio di autobus in città. Marta sostiene che il servizio dovrebbe essere più frequente. Sergio non è d'accordo perché pensa che i costi siano troppo alti.

Marta formula una tesi chiara. In primo luogo, un servizio migliore può ridurre il traffico. In secondo luogo, può aiutare le persone che non usano la macchina. Sergio presenta un'obiezione: non ci sono dati sufficienti per sapere se più persone useranno l'autobus.

Marta riconosce il limite. Dice: “Hai ragione: non abbiamo una certezza assoluta. Vorrei però portare un esempio concreto.” Presenta i dati di un'altra città, ma precisa che la situazione non è identica.

Alla luce dell'obiezione, Marta riformula la proposta: prima un periodo di prova, poi una valutazione dei risultati. Sergio ha ancora dei dubbi, ma la proposta ora è più prudente. Per tirare le somme, Marta mantiene la propria posizione, ma modifica il metodo.`,
    questions: [
      { type: "TESI", prompt: "Qual è la posizione iniziale di Marta?", choices: ["Il servizio di autobus dovrebbe essere più frequente", "Il servizio dovrebbe essere eliminato", "Tutti dovrebbero usare la macchina", "Non bisogna cambiare nulla"], answer: 0, evidence: "“Marta sostiene che il servizio dovrebbe essere più frequente.”" },
      { type: "OBIEZIONE", prompt: "Qual è l'obiezione principale di Sergio?", choices: ["Non ci sono dati sufficienti", "Il traffico non esiste", "Gli autobus sono gratuiti", "La proposta è già stata approvata"], answer: 0, evidence: "“...non ci sono dati sufficienti...”" },
      { type: "RISPOSTA", prompt: "Come risponde Marta all'obiezione?", choices: ["Riconosce il limite e porta un esempio concreto", "Ignora Sergio", "Cambia completamente argomento", "Abbandona la proposta"], answer: 0, evidence: "“Marta riconosce il limite... Vorrei però portare un esempio concreto.”" },
      { type: "RIFORMULAZIONE", prompt: "Come cambia la proposta?", choices: ["Prima un periodo di prova, poi una valutazione", "Più autobus senza controllare i risultati", "Nessun autobus nel centro", "Solo macchine private"], answer: 0, evidence: "“...prima un periodo di prova, poi una valutazione dei risultati.”" },
      { type: "CONCLUSIONE", prompt: "Che cosa fa Marta alla fine?", choices: ["Mantiene la posizione ma modifica il metodo", "Accetta tutta la posizione di Sergio", "Rifiuta ogni critica", "Lascia il dibattito"], answer: 0, evidence: "“...mantiene la propria posizione, ma modifica il metodo.”" },
    ],
  },

  "Perspective & Reflection": {
    level: "B2",
    title: "Il Treno delle 6:42",
    intro: "Segui l'evento e soprattutto il modo in cui Andrea rivede la propria reazione dopo aver avuto più tempo per riflettere.",
    evidenceLead: "Nel testo:",
    text: `La storia risale a un periodo in cui Andrea lavorava a Milano. Ogni mattina prendeva il treno delle 6:42. Pensava che arrivare molto presto fosse sempre necessario.

Un giorno il treno è stato cancellato. In un primo momento Andrea era molto nervoso perché aveva una riunione importante. Ha chiamato il suo responsabile e ha spiegato la situazione. Il responsabile gli ha detto che la riunione sarebbe iniziata più tardi e che non c'era nessun problema.

Andrea ha preso il treno successivo. Durante il viaggio ha pensato alla sua reazione. Si è reso conto che il problema reale era piccolo, ma la sua reazione era stata molto forte.

In retrospettiva, Andrea vede quella mattina sotto un'altra luce. L'esperienza gli ha fatto rivedere il suo giudizio: essere preparato è importante, ma non tutto può essere controllato. Guardandosi indietro, pensa che avrebbe potuto mantenere più calma.`,
    questions: [
      { type: "CONTESTO", prompt: "Perché Andrea è nervoso quando il treno viene cancellato?", choices: ["Ha una riunione importante", "Ha perso il passaporto", "Deve comprare una macchina", "Non conosce Milano"], answer: 0, evidence: "“...aveva una riunione importante.”" },
      { type: "DETTAGLIO", prompt: "Che cosa gli dice il responsabile?", choices: ["La riunione inizierà più tardi", "La riunione è già finita", "Deve tornare a casa", "Deve prendere un taxi"], answer: 0, evidence: "“...la riunione sarebbe iniziata più tardi...”" },
      { type: "CONSAPEVOLEZZA", prompt: "Che cosa capisce Andrea durante il viaggio?", choices: ["Il problema era piccolo ma la sua reazione era forte", "Il treno era quello sbagliato", "Il lavoro non era importante", "Doveva cambiare città"], answer: 0, evidence: "“...il problema reale era piccolo, ma la sua reazione era stata molto forte.”" },
      { type: "PROSPETTIVA", prompt: "Come vede l'episodio in retrospettiva?", choices: ["Sotto un'altra luce", "Come un fallimento irreversibile", "Come un problema senza soluzione", "Nello stesso identico modo"], answer: 0, evidence: "“In retrospettiva, Andrea vede quella mattina sotto un’altra luce.”" },
      { type: "RIFLESSIONE", prompt: "Quale idea cambia nel suo giudizio?", choices: ["Non tutto può essere controllato", "Bisogna evitare sempre il treno", "Arrivare tardi è sempre meglio", "Le riunioni non servono"], answer: 0, evidence: "“...essere preparato è importante, ma non tutto può essere controllato.”" },
    ],
  },

  "Feedback & Performance": {
    level: "B2",
    title: "La Presentazione di Lunedì",
    intro: "Distingui i punti di forza, la criticità specifica e le azioni concrete usate per migliorare.",
    evidenceLead: "Nel testo:",
    text: `Lunedì Valentina ha fatto una presentazione al lavoro. Aveva preparato bene il contenuto, ma ha parlato troppo velocemente e alcune informazioni non erano chiare.

Dopo la presentazione, il responsabile le ha dato un riscontro. Prima ha riconosciuto un punto di forza: Valentina aveva organizzato bene le informazioni e aveva usato esempi concreti. Poi ha formulato un'osservazione specifica: doveva gestire meglio il tempo.

All'inizio Valentina era delusa, ma ha capito che la critica non era generale. Il riscontro indicava una criticità precisa e anche un margine di miglioramento.

Valentina ha proposto due azioni concrete: fare una prova prima della prossima presentazione e lasciare più tempo per le domande. Un mese dopo, il suo rendimento era migliorato. La valutazione è stata positiva perché il problema era stato affrontato in modo specifico.`,
    questions: [
      { type: "CRITICITÀ", prompt: "Qual è il problema principale della presentazione?", choices: ["Valentina parla troppo velocemente", "Non ha preparato nulla", "Non usa esempi", "Arriva il giorno sbagliato"], answer: 0, evidence: "“...ha parlato troppo velocemente...”" },
      { type: "PUNTO DI FORZA", prompt: "Quale punto di forza riconosce il responsabile?", choices: ["Le informazioni sono ben organizzate", "La presentazione è molto corta", "Valentina non fa domande", "Il team non partecipa"], answer: 0, evidence: "“...aveva organizzato bene le informazioni e aveva usato esempi concreti.”" },
      { type: "RISCONTRO", prompt: "Perché il riscontro è utile?", choices: ["È specifico", "È completamente negativo", "Non parla del lavoro", "Non propone alcun cambiamento"], answer: 0, evidence: "“...un’osservazione specifica: doveva gestire meglio il tempo.”" },
      { type: "AZIONI", prompt: "Che cosa propone Valentina?", choices: ["Fare una prova e lasciare più tempo per le domande", "Cambiare lavoro", "Eliminare la presentazione", "Non ascoltare il responsabile"], answer: 0, evidence: "“...fare una prova... e lasciare più tempo per le domande.”" },
      { type: "RISULTATO", prompt: "Che cosa succede un mese dopo?", choices: ["Il rendimento è migliorato", "Il progetto viene cancellato", "Il conflitto aumenta", "Valentina lascia il lavoro"], answer: 0, evidence: "“...il suo rendimento era migliorato.”" },
    ],
  },

  "Identity & Belonging": {
    level: "B2",
    title: "Due Città, Una Casa",
    intro: "Osserva come cambia il senso di appartenenza di Leila e come riesce a vedere due influenze come compatibili.",
    evidenceLead: "Nel testo:",
    text: `Leila è nata a Bari e si è trasferita a Bruxelles per lavoro. All'inizio pensava di restare solo un anno. Dopo alcuni anni, però, ha iniziato a sentirsi parte anche della nuova città.

A Bari vive la sua famiglia e ci sono molte abitudini con cui è cresciuta. A Bruxelles ha amici, lavoro e una vita quotidiana diversa. Per molto tempo Leila pensava di dover scegliere tra le due città.

Col tempo ha cambiato idea. Ha capito che il suo senso di appartenenza non deve dipendere da un solo luogo. Si sente parte di entrambe le comunità e non considera questo fatto una contraddizione.

Oggi Leila dice che la sua identità è sfaccettata. Si identifica con alcuni aspetti di entrambe le culture, ma non con tutti. Per lei, mettere radici in una nuova città non significa abbandonare il proprio retaggio culturale.`,
    questions: [
      { type: "CONTESTO", prompt: "Dove è nata Leila e dove si è trasferita?", choices: ["A Bari e poi a Bruxelles", "A Roma e poi a Milano", "A Bruxelles e poi a Bari", "A Firenze e poi a Torino"], answer: 0, evidence: "“Leila è nata a Bari e si è trasferita a Bruxelles...”" },
      { type: "CAMBIAMENTO", prompt: "Che cosa succede dopo alcuni anni?", choices: ["Inizia a sentirsi parte anche della nuova città", "Decide di non avere più amici", "Torna subito a Bari", "Cambia completamente identità"], answer: 0, evidence: "“...ha iniziato a sentirsi parte anche della nuova città.”" },
      { type: "CONFLITTO", prompt: "Che cosa pensava di dover fare per molto tempo?", choices: ["Scegliere tra le due città", "Lasciare il lavoro", "Dimenticare Bari", "Cambiare lingua"], answer: 0, evidence: "“...pensava di dover scegliere tra le due città.”" },
      { type: "APPARTENENZA", prompt: "Come vede oggi le due comunità?", choices: ["Si sente parte di entrambe", "Non si sente parte di nessuna", "Considera Bruxelles l’unica casa", "Considera Bari l’unica casa"], answer: 0, evidence: "“Si sente parte di entrambe le comunità...”" },
      { type: "IDEA PRINCIPALE", prompt: "Che cosa significa per Leila mettere radici?", choices: ["Non significa abbandonare il proprio retaggio culturale", "Significa dimenticare il passato", "Significa vivere in una sola città", "Significa evitare altre culture"], answer: 0, evidence: "“...mettere radici in una nuova città non significa abbandonare il proprio retaggio culturale.”" },
    ],
  },

  "Evaluating Public Debate": {
    level: "B2",
    title: "Un Dibattito Pubblico",
    intro: "Valuta la fonte, il modo in cui la notizia viene presentata e la qualità degli argomenti nel dibattito.",
    evidenceLead: "Nel testo:",
    text: `Una notizia online sostiene che una nuova regola abbia causato un grande problema in città. Il titolo è molto forte e il contenuto viene condiviso rapidamente.

Anna decide di non condividere la notizia senza verificare. Controlla la fonte primaria e cerca un riscontro indipendente. Scopre che alcuni fatti sono corretti, ma che il titolo presenta la situazione in modo fuorviante. Un dato importante è stato lasciato fuori dal contesto.

Più tardi Anna ascolta un dibattito pubblico sulla stessa questione. Una persona usa un esempio emotivo come prova generale. Un'altra presenta il problema come un falso dilemma: o si accetta tutta la nuova regola o non si fa nulla.

Anna distingue i fatti dalle opinioni e valuta le due posizioni nel merito. Alla fine non rifiuta tutta la proposta, ma circoscrive l'affermazione iniziale. Per lei, il punto centrale è semplice: una conclusione forte richiede prove solide e fonti verificabili.`,
    questions: [
      { type: "VERIFICA", prompt: "Perché Anna non condivide subito la notizia?", choices: ["Vuole verificarla", "Non usa internet", "Non capisce il titolo", "Vuole scrivere una notizia diversa"], answer: 0, evidence: "“Anna decide di non condividere la notizia senza verificare.”" },
      { type: "FONTE", prompt: "Che cosa fa per controllare l'informazione?", choices: ["Controlla la fonte primaria e cerca un riscontro indipendente", "Legge solo il titolo", "Chiede a un solo amico", "Ignora la fonte"], answer: 0, evidence: "“Controlla la fonte primaria e cerca un riscontro indipendente.”" },
      { type: "INQUADRAMENTO", prompt: "Qual è il problema del titolo?", choices: ["Presenta la situazione in modo fuorviante", "È troppo corto", "Non contiene parole", "Cita troppe fonti"], answer: 0, evidence: "“...il titolo presenta la situazione in modo fuorviante.”" },
      { type: "ARGOMENTAZIONE", prompt: "Quale problema compare nel dibattito?", choices: ["Un falso dilemma", "Una prova empirica molto forte", "Un consenso completo", "Nessuna opinione"], answer: 0, evidence: "“...presenta il problema come un falso dilemma...”" },
      { type: "CONCLUSIONE", prompt: "Come valuta Anna la questione?", choices: ["Distingue fatti e opinioni e valuta le posizioni nel merito", "Accetta tutto il primo articolo", "Rifiuta ogni prova", "Condivide la notizia senza controllare"], answer: 0, evidence: "“Anna distingue i fatti dalle opinioni e valuta le due posizioni nel merito.”" },
    ],
  },
};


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

const A1_ASSESSMENT_TOTAL = 30;
const A1_ASSESSMENT_PASS_SCORE = 24;
const A1_ASSESSMENT_FAIL_MISSES = 7;

// A2 mastery is deliberately more demanding than A1: every one of the 30
// A2 lessons appears in every attempt, and most questions require productive
// Italian rather than simple recognition.
const A2_ASSESSMENT_COLLECTIONS = {
  'Past & Experiences': [
    'Yesterday & Recent Events',
    'Going Places',
    'Asking About the Past',
    'Life Experiences',
    'Telling What Happened',
  ],
  'Opinions & Interaction': [
    'Opinions & Preferences',
    'Comparisons',
    'Suggestions & Invitations',
    'Everyday Problems',
    'Explaining Choices',
  ],
  'Future & Arrangements': [
    'Intentions & Near Future',
    'Future Simple',
    'Planning Together',
    'Appointments & Changes',
    'Predictions & Possibilities',
  ],
  'Past Habits & Background': [
    'When I Was Younger',
    'Past Routines',
    'What Things Were Like',
    'While It Was Happening',
    'Background vs Completed Events',
  ],
  'Everyday Problems & Solutions': [
    'Hotel & Accommodation',
    'Lost Things & Documents',
    'Transport Problems',
    'Pharmacy & Feeling Unwell',
    'Asking for Help & Solutions',
  ],
  'Travel, Stories & Life Events': [
    'Trips & Travel Memories',
    'Important Life Events',
    'Reactions & Feelings',
    'Telling a Story Clearly',
    'My A2 Story',
  ],
};

const A2_ALL_SECTIONS = Object.values(A2_ASSESSMENT_COLLECTIONS).flat();
const A2_ASSESSMENT_TOTAL = 45;
const A2_ASSESSMENT_PASS_SCORE = 36;
const A2_ASSESSMENT_FAIL_MISSES = 10;


// B1 is being built collection by collection. The roadmap contains seven
// five-lesson collections (35 lessons total), followed by a separate B1 consolidation.
const B1_OPINIONS_REASONS_SECTIONS = [
  'What I Think',
  'Agreeing & Disagreeing',
  'Giving Reasons',
  'Contrasting Ideas',
  'Discussing a Topic',
];

const B1_EXPERIENCES_STORYTELLING_SECTIONS = [
  'Memorable Experiences',
  'Setting the Scene',
  'What Had Happened',
  'Unexpected Turns',
  'Telling the Whole Story',
];

const B1_WORK_STUDY_SECTIONS = [
  'Roles & Responsibilities',
  'Experience & Skills',
  'Learning & Progress',
  'Deadlines & Priorities',
  'Explaining Work & Study',
];

const B1_TRAVEL_SITUATIONS_SECTIONS = [
  'Planning & Booking',
  'Getting Information',
  'Requests & Arrangements',
  'When Plans Change',
  'Handling the Situation',
];

const B1_RELATIONSHIPS_SOCIAL_LIFE_SECTIONS = [
  'Meeting & Connecting',
  'Friendship & Trust',
  'Keeping in Touch',
  'Misunderstandings & Making Up',
  'Relationships in Real Life',
];

const B1_PROBLEMS_ADVICE_DECISIONS_SECTIONS = [
  'Dilemmas & Uncertainty',
  'Giving Advice',
  'Weighing the Options',
  'Making a Decision',
  'Looking Back on Choices',
];

const B1_MEDIA_CULTURE_SOCIETY_SECTIONS = [
  'News & Information',
  'Film, Music & Books',
  'Online Life',
  'Customs & Everyday Society',
  'Discussing Culture & Society',
];

const B1_ASSESSMENT_COLLECTIONS = {
  'Opinions, Reasons & Discussion': B1_OPINIONS_REASONS_SECTIONS,
  'Experiences & Storytelling': B1_EXPERIENCES_STORYTELLING_SECTIONS,
  'Work & Study': B1_WORK_STUDY_SECTIONS,
  'Travel & Situations': B1_TRAVEL_SITUATIONS_SECTIONS,
  'Relationships & Social Life': B1_RELATIONSHIPS_SOCIAL_LIFE_SECTIONS,
  'Problems, Advice & Decisions': B1_PROBLEMS_ADVICE_DECISIONS_SECTIONS,
  'Media, Culture & Everyday Society': B1_MEDIA_CULTURE_SOCIETY_SECTIONS,
};

const B1_ALL_SECTIONS = Object.values(B1_ASSESSMENT_COLLECTIONS).flat();
const B1_PLANNED_TOTAL = B1_ALL_SECTIONS.length;

// B2 curriculum: six five-lesson collections, followed by a cumulative final assessment.
const B2_NUANCED_OPINIONS_ARGUMENTATION_SECTIONS = [
  'Framing a Position',
  'Degrees of Certainty',
  'Building an Argument',
  'Concession & Counterargument',
  'Defending a Viewpoint',
];

const B2_COMPLEX_NARRATIVES_EXPERIENCES_SECTIONS = [
  'Narrative Structure',
  'Reported Speech',
  'Future in the Past',
  'Turning Points & Consequences',
  'Perspective & Reflection',
];

const B2_WORK_PROJECTS_PROFESSIONAL_COMMUNICATION_SECTIONS = [
  'Responsibilities & Coordination',
  'Meetings & Collaboration',
  'Proposals & Feasibility',
  'Negotiation & Compromise',
  'Feedback & Performance',
];

const B2_RELATIONSHIPS_IDENTITY_SOCIAL_NUANCE_SECTIONS = [
  'Social Roles & Expectations',
  'Tone & Register',
  'Implication & Subtext',
  'Boundaries & Conflict',
  'Identity & Belonging',
];

const B2_MEDIA_INFORMATION_CRITICAL_THINKING_SECTIONS = [
  'Sources & Reliability',
  'Bias & Framing',
  'Evidence & Claims',
  'Digital Information & Misinformation',
  'Evaluating Public Debate',
];

const B2_SOCIETY_CHANGE_CONTEMPORARY_ISSUES_SECTIONS = [
  'Social Change & Trends',
  'Environment & Sustainability',
  'Technology & Everyday Life',
  'Community & Public Life',
  'Solutions & Trade-offs',
];

const B2_ASSESSMENT_COLLECTIONS = {
  'Nuanced Opinions & Argumentation': B2_NUANCED_OPINIONS_ARGUMENTATION_SECTIONS,
  'Complex Narratives & Experiences': B2_COMPLEX_NARRATIVES_EXPERIENCES_SECTIONS,
  'Work, Projects & Professional Communication': B2_WORK_PROJECTS_PROFESSIONAL_COMMUNICATION_SECTIONS,
  'Relationships, Identity & Social Nuance': B2_RELATIONSHIPS_IDENTITY_SOCIAL_NUANCE_SECTIONS,
  'Media, Information & Critical Thinking': B2_MEDIA_INFORMATION_CRITICAL_THINKING_SECTIONS,
  'Society, Change & Contemporary Issues': B2_SOCIETY_CHANGE_CONTEMPORARY_ISSUES_SECTIONS,
};

const B2_ALL_SECTIONS = Object.values(B2_ASSESSMENT_COLLECTIONS).flat();
const B2_PLANNED_TOTAL = B2_ALL_SECTIONS.length;

const B2_ASSESSMENT_TOTAL = 50;
const B2_ASSESSMENT_PASS_SCORE = 40;
const B2_ASSESSMENT_FAIL_MISSES = 11;

// One vocabulary question is sampled from each B2 collection. Grammar- and
// synthesis-heavy lessons are reserved mainly for productive tasks.
const B2_ASSESSMENT_VOCABULARY_POOLS = [
  ['Framing a Position', 'Degrees of Certainty', 'Building an Argument'],
  ['Narrative Structure', 'Turning Points & Consequences'],
  ['Responsibilities & Coordination', 'Meetings & Collaboration'],
  ['Social Roles & Expectations', 'Tone & Register', 'Identity & Belonging'],
  ['Sources & Reliability', 'Bias & Framing'],
  ['Social Change & Trends', 'Environment & Sustainability'],
];

// B2 is production-heavy. These lessons contain structures, register choices
// and reasoning patterns the learner should be able to produce rather than
// merely recognize. Each selected category is forced into Write at least once.
const B2_ASSESSMENT_FORCED_WRITE_SECTIONS = [
  'Framing a Position',
  'Degrees of Certainty',
  'Building an Argument',
  'Concession & Counterargument',
  'Defending a Viewpoint',
  'Reported Speech',
  'Future in the Past',
  'Turning Points & Consequences',
  'Perspective & Reflection',
  'Proposals & Feasibility',
  'Negotiation & Compromise',
  'Feedback & Performance',
  'Social Roles & Expectations',
  'Tone & Register',
  'Implication & Subtext',
  'Boundaries & Conflict',
  'Identity & Belonging',
  'Sources & Reliability',
  'Bias & Framing',
  'Evidence & Claims',
  'Digital Information & Misinformation',
  'Evaluating Public Debate',
  'Environment & Sustainability',
  'Technology & Everyday Life',
  'Community & Public Life',
  'Solutions & Trade-offs',
];

const B1_ASSESSMENT_TOTAL = 50;
const B1_ASSESSMENT_PASS_SCORE = 40;
const B1_ASSESSMENT_FAIL_MISSES = 11;

// Exactly one vocabulary question is sampled from each B1 collection. The
// synthesis- and grammar-heavy lessons are left mainly for productive tasks.
const B1_ASSESSMENT_VOCABULARY_POOLS = [
  ['Agreeing & Disagreeing', 'Giving Reasons', 'Contrasting Ideas'],
  ['Memorable Experiences', 'Unexpected Turns'],
  ['Roles & Responsibilities', 'Learning & Progress', 'Deadlines & Priorities'],
  ['Planning & Booking', 'Getting Information'],
  ['Meeting & Connecting', 'Friendship & Trust', 'Keeping in Touch'],
  ['Dilemmas & Uncertainty', 'Weighing the Options', 'Making a Decision'],
  ['News & Information', 'Film, Music & Books', 'Online Life'],
];

// These B1 lessons contain structures the learner should be able to produce,
// not merely recognize. Every attempt forces at least one Write question from
// each category below before the remaining question types are assigned.
const B1_ASSESSMENT_FORCED_WRITE_SECTIONS = [
  'What I Think',
  'Discussing a Topic',
  'Setting the Scene',
  'What Had Happened',
  'Telling the Whole Story',
  'Experience & Skills',
  'Explaining Work & Study',
  'Getting Information',
  'Requests & Arrangements',
  'When Plans Change',
  'Handling the Situation',
  'Misunderstandings & Making Up',
  'Relationships in Real Life',
  'Giving Advice',
  'Making a Decision',
  'Looking Back on Choices',
  'Customs & Everyday Society',
  'Discussing Culture & Society',
];

// One vocabulary question is sampled from each collection. The pools avoid
// the strongest synthesis lessons, leaving those for Build / Write.
const A2_ASSESSMENT_VOCABULARY_POOLS = [
  ['Yesterday & Recent Events', 'Life Experiences'],
  ['Opinions & Preferences', 'Suggestions & Invitations'],
  ['Intentions & Near Future', 'Appointments & Changes'],
  ['When I Was Younger', 'What Things Were Like'],
  ['Hotel & Accommodation', 'Lost Things & Documents'],
  ['Trips & Travel Memories', 'Reactions & Feelings'],
];

// These lessons contain the distinctions a learner should be able to produce,
// not merely recognize. Every attempt forces at least one Write question from
// each of them.
const A2_ASSESSMENT_FORCED_WRITE_SECTIONS = [
  'Going Places',
  'Telling What Happened',
  'Comparisons',
  'Future Simple',
  'Planning Together',
  'While It Was Happening',
  'Background vs Completed Events',
  'Transport Problems',
  'Asking for Help & Solutions',
  'Important Life Events',
  'Telling a Story Clearly',
  'My A2 Story',
];

const DAILY_GOAL_MINUTES = 20;
const DAILY_GOAL_SECONDS = DAILY_GOAL_MINUTES * 60;

const APP_PROGRESS_STORAGE_KEY = '@the_italian_notebook/progress_v2_progression';

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};


const A2_LESSON_CONFIG = {
  // A1 number foundation: intentionally broader than the old 10-card subset.
  'Numbers & Prices': { learn: 17, quick: 10, build: 8, write: 5 },
  'Yesterday & Recent Events': { learn: 12, quick: 10, build: 10, write: 6 },
  'Going Places': { learn: 11, quick: 10, build: 11, write: 6 },
  'Asking About the Past': { learn: 13, quick: 10, build: 10, write: 6 },
  'Life Experiences': { learn: 13, quick: 10, build: 10, write: 7 },
  'Telling What Happened': { learn: 15, quick: 10, build: 13, write: 8 },
  'Opinions & Preferences': { learn: 13, quick: 10, build: 11, write: 6 },
  'Comparisons': { learn: 13, quick: 10, build: 11, write: 6 },
  'Suggestions & Invitations': { learn: 14, quick: 10, build: 11, write: 6 },
  'Everyday Problems': { learn: 14, quick: 10, build: 11, write: 7 },
  'Explaining Choices': { learn: 11, quick: 10, build: 11, write: 7 },
  'Intentions & Near Future': { learn: 12, quick: 10, build: 11, write: 6 },
  'Future Simple': { learn: 14, quick: 10, build: 12, write: 7 },
  'Planning Together': { learn: 13, quick: 10, build: 11, write: 7 },
  'Appointments & Changes': { learn: 13, quick: 10, build: 11, write: 7 },
  'Predictions & Possibilities': { learn: 13, quick: 10, build: 11, write: 7 },
  'When I Was Younger': { learn: 13, quick: 10, build: 11, write: 6 },
  'Past Routines': { learn: 18, quick: 10, build: 12, write: 7 },
  'What Things Were Like': { learn: 12, quick: 10, build: 11, write: 7 },
  'While It Was Happening': { learn: 12, quick: 10, build: 11, write: 7 },
  'Background vs Completed Events': { learn: 7, quick: 7, build: 13, write: 8 },
  'Hotel & Accommodation': { learn: 12, quick: 10, build: 11, write: 7 },
  'Lost Things & Documents': { learn: 12, quick: 10, build: 11, write: 7 },
  'Transport Problems': { learn: 12, quick: 10, build: 11, write: 7 },
  'Pharmacy & Feeling Unwell': { learn: 13, quick: 10, build: 11, write: 8 },
  'Asking for Help & Solutions': { learn: 10, quick: 10, build: 12, write: 8 },
  'Trips & Travel Memories': { learn: 13, quick: 10, build: 11, write: 7 },
  'Important Life Events': { learn: 12, quick: 10, build: 11, write: 7 },
  'Reactions & Feelings': { learn: 12, quick: 10, build: 11, write: 7 },
  'Telling a Story Clearly': { learn: 7, quick: 7, build: 12, write: 8 },
  'My A2 Story': { learn: 6, quick: 6, build: 13, write: 10 },

  // B1 · OPINIONS, REASONS & DISCUSSION
  'What I Think': { learn: 13, quick: 10, build: 12, write: 8 },
  'Agreeing & Disagreeing': { learn: 12, quick: 10, build: 12, write: 8 },
  'Giving Reasons': { learn: 13, quick: 10, build: 13, write: 9 },
  'Contrasting Ideas': { learn: 12, quick: 10, build: 13, write: 9 },
  'Discussing a Topic': { learn: 13, quick: 10, build: 14, write: 10 },

  // B1 · EXPERIENCES & STORYTELLING
  'Memorable Experiences': { learn: 13, quick: 10, build: 12, write: 8 },
  'Setting the Scene': { learn: 12, quick: 10, build: 12, write: 8 },
  'What Had Happened': { learn: 13, quick: 10, build: 13, write: 9 },
  'Unexpected Turns': { learn: 12, quick: 10, build: 13, write: 9 },
  'Telling the Whole Story': { learn: 13, quick: 10, build: 14, write: 10 },

  // B1 · WORK & STUDY
  'Roles & Responsibilities': { learn: 13, quick: 10, build: 12, write: 8 },
  'Experience & Skills': { learn: 13, quick: 10, build: 12, write: 8 },
  'Learning & Progress': { learn: 13, quick: 10, build: 13, write: 9 },
  'Deadlines & Priorities': { learn: 13, quick: 10, build: 13, write: 9 },
  'Explaining Work & Study': { learn: 13, quick: 10, build: 14, write: 10 },

  // B1 · TRAVEL & SITUATIONS
  'Planning & Booking': { learn: 13, quick: 10, build: 12, write: 8 },
  'Getting Information': { learn: 13, quick: 10, build: 12, write: 8 },
  'Requests & Arrangements': { learn: 13, quick: 10, build: 13, write: 9 },
  'When Plans Change': { learn: 13, quick: 10, build: 13, write: 9 },
  'Handling the Situation': { learn: 13, quick: 10, build: 14, write: 10 },

  // B1 · RELATIONSHIPS & SOCIAL LIFE
  'Meeting & Connecting': { learn: 13, quick: 10, build: 12, write: 8 },
  'Friendship & Trust': { learn: 13, quick: 10, build: 12, write: 8 },
  'Keeping in Touch': { learn: 13, quick: 10, build: 13, write: 9 },
  'Misunderstandings & Making Up': { learn: 13, quick: 10, build: 13, write: 9 },
  'Relationships in Real Life': { learn: 13, quick: 10, build: 14, write: 10 },

  // B1 · PROBLEMS, ADVICE & DECISIONS
  'Dilemmas & Uncertainty': { learn: 13, quick: 10, build: 12, write: 8 },
  'Giving Advice': { learn: 13, quick: 10, build: 12, write: 8 },
  'Weighing the Options': { learn: 13, quick: 10, build: 13, write: 9 },
  'Making a Decision': { learn: 13, quick: 10, build: 13, write: 9 },
  'Looking Back on Choices': { learn: 13, quick: 10, build: 14, write: 10 },

  // B1 · MEDIA, CULTURE & EVERYDAY SOCIETY
  'News & Information': { learn: 13, quick: 10, build: 12, write: 8 },
  'Film, Music & Books': { learn: 13, quick: 10, build: 12, write: 8 },
  'Online Life': { learn: 13, quick: 10, build: 13, write: 9 },
  'Customs & Everyday Society': { learn: 13, quick: 10, build: 13, write: 9 },
  'Discussing Culture & Society': { learn: 13, quick: 10, build: 14, write: 10 },

  // B2 · NUANCED OPINIONS & ARGUMENTATION
  'Framing a Position': { learn: 13, quick: 10, build: 13, write: 9 },
  'Degrees of Certainty': { learn: 13, quick: 10, build: 13, write: 9 },
  'Building an Argument': { learn: 13, quick: 10, build: 14, write: 10 },
  'Concession & Counterargument': { learn: 13, quick: 10, build: 14, write: 10 },
  'Defending a Viewpoint': { learn: 13, quick: 10, build: 15, write: 11 },

  // B2 · COMPLEX NARRATIVES & EXPERIENCES
  'Narrative Structure': { learn: 13, quick: 10, build: 13, write: 9 },
  'Reported Speech': { learn: 13, quick: 10, build: 13, write: 9 },
  'Future in the Past': { learn: 13, quick: 10, build: 14, write: 10 },
  'Turning Points & Consequences': { learn: 13, quick: 10, build: 14, write: 10 },
  'Perspective & Reflection': { learn: 13, quick: 10, build: 15, write: 11 },

  // B2 · WORK, PROJECTS & PROFESSIONAL COMMUNICATION
  'Responsibilities & Coordination': { learn: 13, quick: 10, build: 13, write: 9 },
  'Meetings & Collaboration': { learn: 13, quick: 10, build: 13, write: 9 },
  'Proposals & Feasibility': { learn: 13, quick: 10, build: 14, write: 10 },
  'Negotiation & Compromise': { learn: 13, quick: 10, build: 14, write: 10 },
  'Feedback & Performance': { learn: 13, quick: 10, build: 15, write: 11 },

  // B2 · RELATIONSHIPS, IDENTITY & SOCIAL NUANCE
  'Social Roles & Expectations': { learn: 13, quick: 10, build: 13, write: 9 },
  'Tone & Register': { learn: 13, quick: 10, build: 13, write: 9 },
  'Implication & Subtext': { learn: 13, quick: 10, build: 14, write: 10 },
  'Boundaries & Conflict': { learn: 13, quick: 10, build: 14, write: 10 },
  'Identity & Belonging': { learn: 13, quick: 10, build: 15, write: 11 },

  // B2 · MEDIA, INFORMATION & CRITICAL THINKING
  'Sources & Reliability': { learn: 13, quick: 10, build: 13, write: 9 },
  'Bias & Framing': { learn: 13, quick: 10, build: 13, write: 9 },
  'Evidence & Claims': { learn: 13, quick: 10, build: 14, write: 10 },
  'Digital Information & Misinformation': { learn: 13, quick: 10, build: 14, write: 10 },
  'Evaluating Public Debate': { learn: 13, quick: 10, build: 15, write: 11 },

  // B2 · SOCIETY, CHANGE & CONTEMPORARY ISSUES
  'Social Change & Trends': { learn: 13, quick: 10, build: 13, write: 9 },
  'Environment & Sustainability': { learn: 13, quick: 10, build: 13, write: 9 },
  'Technology & Everyday Life': { learn: 13, quick: 10, build: 14, write: 10 },
  'Community & Public Life': { learn: 13, quick: 10, build: 14, write: 10 },
  'Solutions & Trade-offs': { learn: 13, quick: 10, build: 15, write: 11 },
};

const A2_LESSON_INTROS = {
  'Yesterday & Recent Events': {
    label: 'NEW PATTERN · PASSATO PROSSIMO',
    pattern: 'ho + participio passato',
    text: 'Use this pattern for a completed past action. Ho is the io form of avere and works here as the helper verb.\nRegular examples: ho lavorato · ho mangiato. Common irregular forms here: fare → fatto · vedere → visto.',
  },
  'Going Places': {
    label: 'NEW PATTERN · PASSATO PROSSIMO WITH ESSERE',
    pattern: 'sono + participio passato',
    text: 'Some common movement and change-of-place verbs use essere instead of avere. With essere, the ending agrees with the speaker: sono andato if male, sono andata if female. The same pattern applies to arrivato/a, partito/a, tornato/a, entrato/a, uscito/a and stato/a.',
  },
  'Asking About the Past': {
    label: 'NEW PATTERN · ASKING ABOUT COMPLETED ACTIONS',
    pattern: 'hai + participle? · sei + participle?',
    text: 'With avere verbs, ask with hai: hai visto? · hai mangiato? With essere verbs, ask with sei: sei andato/a? · sei stato/a? Italian normally does not need an extra word equivalent to English “did.”',
  },
  'Life Experiences': {
    label: 'NEW PATTERN · EXPERIENCES',
    pattern: 'hai mai...? · non ho mai... · ho già...',
    text: 'Mai usually sits between the helper verb and the participle: hai mai visto? In a negative, non comes before the helper: non ho mai visto. Già means “already,” while non ho ancora... means “I haven’t ... yet.”',
  },
  'Telling What Happened': {
    label: 'NEW SKILL · CONNECTING PAST EVENTS',
    pattern: 'prima → poi → alla fine',
    text: 'Now combine the past forms you already know into a short sequence. Prima introduces the first event, poi moves the story forward, perché gives a reason, quindi gives a result, and alla fine closes the sequence.',
  },
  'Opinions & Preferences': {
    label: 'NEW SKILL · GIVING YOUR VIEW',
    pattern: 'secondo me... · preferisco... · mi piace di più...',
    text: 'A2 starts asking you to express a personal view, not only state facts. Secondo me and per me introduce your opinion. Preferisco compares choices, while mi piace di più says that you like one option more.',
  },
  'Comparisons': {
    label: 'NEW PATTERN · COMPARISONS',
    pattern: 'più / meno + adjective + di · adjective + quanto',
    text: 'Use più or meno before an adjective, then di before the thing you compare with: più grande di. For equality, use the adjective + quanto: alto quanto me.',
  },
  'Suggestions & Invitations': {
    label: 'NEW PATTERN · SUGGESTING AN ACTIVITY',
    pattern: 'possiamo / potremmo + infinitive · ti va di + infinitive',
    text: 'After possiamo, potremmo, vuoi and ti va di, use the infinitive form of the next verb: possiamo andare · potremmo uscire · ti va di prendere un caffè?',
  },
  'Everyday Problems': {
    label: 'NEW SKILL · EXPLAINING A PRACTICAL PROBLEM',
    pattern: 'mi serve... · devo + infinitive · si può + infinitive?',
    text: 'These patterns let you handle common travel and everyday problems. Mi serve introduces something you need. Devo is followed by an infinitive. Si può...? asks politely whether something is possible.',
  },
  'Explaining Choices': {
    label: 'NEW SKILL · GIVING A SHORT REASON',
    pattern: 'perché → quindi / per questo · invece',
    text: 'Reuse perché and quindi from the past course, then add per questo for “that’s why” and invece to contrast an alternative. The goal is to connect two simple ideas into a clearer explanation.',
  },
  'Intentions & Near Future': {
    label: 'NEW SKILL · SAYING WHAT YOU PLAN TO DO',
    pattern: 'penso di / spero di / ho intenzione di + infinitive',
    text: 'These expressions talk about intentions without needing the future tense yet. They are followed by an infinitive: penso di partire · spero di tornare. Sto per + infinitive means something is about to happen.',
  },
  'Future Simple': {
    label: 'NEW PATTERN · FUTURO SEMPLICE',
    pattern: 'lavorerò · partirò · andrò · farò · sarò',
    text: 'The io future often ends in -rò: lavorerò, partirò. Several very common verbs have shorter irregular stems: andare → andrò, fare → farò, essere → sarò, avere → avrò, vedere → vedrò.',
  },
  'Planning Together': {
    label: 'NEW PATTERN · YOU AND WE IN THE FUTURE',
    pattern: 'andrai / farai · andremo / faremo',
    text: 'For tu, the future forms here commonly end in -rai: andrai, farai. For noi, they end in -remo: andremo, faremo. Use these forms to ask about someone’s plans and make plans together.',
  },
  'Appointments & Changes': {
    label: 'NEW SKILL · CHANGING AN ARRANGEMENT',
    pattern: 'confermare · annullare · spostare · rimandare',
    text: 'These verbs are useful for reservations and appointments. Combine them with patterns you already know: vorrei confermare..., devo annullare..., posso spostare...?',
  },
  'Predictions & Possibilities': {
    label: 'NEW PATTERN · PREDICTING WHAT WILL HAPPEN',
    pattern: 'sarà · ci sarà · farà · pioverà',
    text: 'Use third-person future forms for predictions: sarà = it will be, ci sarà = there will be, farà caldo/freddo for weather, and pioverà/nevicherà for rain or snow.',
  },
  'When I Was Younger': {
    label: 'NEW PATTERN · IMPERFETTO',
    pattern: 'ero · avevo · abitavo · andavo',
    text: 'Use the imperfetto for past situations, repeated habits and things that were generally true. Unlike passato prossimo, it does not present the action as one finished event. Avevo is also used for age: avevo dieci anni.',
  },
  'Past Routines': {
    label: 'NEW PATTERN · REGULAR IMPERFETTO',
    pattern: 'lavor-avo · legg-evo · dorm-ivo',
    text: 'Do not learn the imperfetto as a long list of separate verbs. For regular io forms, -are gives -avo, -ere gives -evo and -ire gives -ivo. Compare two examples from each family, then combine the forms with real routine details such as times, frequency and how often something happened.',
  },
  'What Things Were Like': {
    label: 'NEW SKILL · DESCRIBING A PAST SITUATION',
    pattern: "era · c'era · c'erano · faceva caldo",
    text: "The imperfetto also describes background conditions: what a place was like, what existed there, how someone felt, or what the weather was like. C'era means ‘there was’; c'erano means ‘there were.’",
  },
  'While It Was Happening': {
    label: 'NEW PATTERN · BACKGROUND + EVENT',
    pattern: 'mentre + imperfetto → passato prossimo',
    text: 'Use mentre with an action already in progress, then passato prossimo for the event that happened during it: mentre lavoravo, ho ricevuto un messaggio. The ongoing action is background; the completed event moves the story forward.',
  },
  'Background vs Completed Events': {
    label: 'KEY A2 DISTINCTION · TWO PAST TENSES',
    pattern: 'imperfetto = background / habit · passato prossimo = event',
    text: 'Choose the tense by meaning. Imperfetto describes habits, states and background scenes. Passato prossimo marks a completed event. In the same sentence they often work together: la stazione era affollata quando sono arrivato.',
  },
  'Hotel & Accommodation': {
    label: 'PRACTICAL A2 · EXPLAINING A HOTEL PROBLEM',
    pattern: "non c'è... · manca / mancano... · non funziona",
    text: "Use non c'è when something is not there, manca for one missing thing and mancano for more than one. Combine these with the problem language you already know to explain exactly what is wrong.",
  },
  'Lost Things & Documents': {
    label: 'PRACTICAL A2 · LOST PROPERTY',
    pattern: 'ho perso... · ho lasciato... · non ricordo dove...',
    text: 'Use ho perso when you no longer have something and ho lasciato when you remember leaving it somewhere. Non ricordo dove... lets you explain that you do not remember the place.',
  },
  'Transport Problems': {
    label: 'PRACTICAL A2 · WHEN THE JOURNEY CHANGES',
    pattern: 'è cancellato · ritardo di... · perdere la coincidenza',
    text: 'This lesson adds the language needed when trains, buses or flights do not go to plan. Reuse your A1 station vocabulary with new A2 problem-solving phrases.',
  },
  'Pharmacy & Feeling Unwell': {
    label: 'PRACTICAL A2 · SAYING WHAT HURTS',
    pattern: 'mi fa male... · ho mal di... · da + time',
    text: 'Mi fa male identifies a body part that hurts. Ho mal di is used in common expressions such as ho mal di testa. Da + a period of time says how long the problem has been happening: da due giorni.',
  },
  'Asking for Help & Solutions': {
    label: 'NEW POLITE FORM · POTREBBE',
    pattern: 'potrebbe + infinitive? · dovrei + infinitive',
    text: 'Potrebbe is a very useful polite form of potere: potrebbe aiutarmi? = could you help me? Dovrei means “I should” and is useful when asking what the best solution is.',
  },
  'Trips & Travel Memories': {
    label: 'A2 STORYTELLING · DESCRIBING A TRIP',
    pattern: 'ho viaggiato · ho visitato · sono rimasto/a',
    text: 'Use passato prossimo for the main completed events of a trip. With essere, the participle agrees with the speaker: sono rimasto / sono rimasta.',
  },
  'Important Life Events': {
    label: 'NEW PATTERN · REFLEXIVE PASSATO PROSSIMO',
    pattern: 'mi sono + participio passato',
    text: 'Some life events use a reflexive verb. In passato prossimo, these use essere: mi sono trasferito/a · mi sono sposato/a. The participle agrees with the speaker.',
  },
  'Reactions & Feelings': {
    label: 'A2 STORYTELLING · REACTING TO AN EXPERIENCE',
    pattern: 'mi sono divertito/a · mi è piaciuto · ero...',
    text: 'Use mi sono divertito/a for “I had fun.” Mi è piaciuto means “I liked it.” Imperfetto forms such as ero emozionato/a and avevo paura describe the feeling or background state.',
  },
  'Telling a Story Clearly': {
    label: 'A2 STORYTELLING · MAKING THE ORDER CLEAR',
    pattern: "all'inizio → poco dopo → nel frattempo → il giorno dopo",
    text: 'These time expressions help a listener follow the sequence. They work with the past tenses you already know; the connector does not decide the tense by itself.',
  },
  'My A2 Story': {
    label: 'A2 SYNTHESIS · CONNECT THE WHOLE LEVEL',
    pattern: 'imperfetto + passato prossimo + futuro',
    text: 'This final lesson deliberately mixes the main A2 skills: background and habits, completed events, opinions, practical problems and future plans. The goal is to produce connected Italian rather than practise one isolated rule.',
  },

  // B1 · OPINIONS, REASONS & DISCUSSION
  'What I Think': {
    label: 'NEW B1 PATTERN · OPINION + CONGIUNTIVO',
    pattern: 'penso / credo / ritengo che + sia / abbia',
    text: 'At B1, personal opinions often introduce the congiuntivo. Start with two very common forms: essere → sia and avere → abbia. Example: penso che sia importante. If you want a simpler structure, secondo me + indicative remains completely natural.',
  },
  'Agreeing & Disagreeing': {
    label: 'NEW SKILL · REACTING TO AN OPINION',
    pattern: 'sono d’accordo · non sono d’accordo · hai ragione · in parte',
    text: 'B1 conversation is not only about stating your own view. Learn to agree, disagree, soften your response, and show that you understood the other person before giving your position.',
  },
  'Giving Reasons': {
    label: 'NEW SKILL · CAUSE, EXPLANATION & RESULT',
    pattern: 'siccome / dato che → infatti → perciò / di conseguenza',
    text: 'Use siccome, dato che and visto che to introduce a reason. Infatti adds an explanation. Perciò, per questo motivo and di conseguenza introduce the result. These connectors let you build a real explanation instead of a chain of short sentences.',
  },
  'Contrasting Ideas': {
    label: 'NEW SKILL · BALANCING TWO SIDES',
    pattern: 'anche se · tuttavia · da una parte… dall’altra · nonostante',
    text: 'Use these connectors when two ideas do not point in the same direction. Anche se can introduce a full clause. Nonostante can be followed by a noun: nonostante il ritardo. Da una parte… dall’altra is useful when both sides have merit.',
  },
  'Discussing a Topic': {
    label: 'B1 SYNTHESIS · DEVELOP A POINT',
    pattern: 'secondo te? → il punto è che… → in conclusione…',
    text: 'Now combine opinions, reactions, reasons and contrasts into a short discussion. Ask for the other person’s view, identify the main point, develop one or two aspects, and finish with a clear conclusion.',
  },

  // B1 · EXPERIENCES & STORYTELLING
  'Memorable Experiences': {
    label: 'NEW B1 SKILL · DEVELOPING A PERSONAL EXPERIENCE',
    pattern: 'mi è capitato di… · la prima volta che… · non dimenticherò mai…',
    text: 'Move beyond simply saying what you did. Mi è capitato di + infinitive introduces something that happened to you. La prima volta che places an event in your personal history, while ricordo ancora and non dimenticherò mai let you add perspective from the present.',
  },
  'Setting the Scene': {
    label: 'B1 STORYTELLING · BUILDING THE BACKGROUND',
    pattern: 'mentre + imperfetto · stavo + gerundio · stavo per + infinito',
    text: 'Use the imperfetto to create the background of a story. Stavo + gerundio focuses on an action already in progress, while stavo per + infinitive means that something was about to happen. A completed event can then interrupt that background.',
  },
  'What Had Happened': {
    label: 'NEW B1 PATTERN · TRAPASSATO PROSSIMO',
    pattern: 'avevo / ero + participio passato',
    text: 'Use the trapassato prossimo for an event that happened before another past event. With avere: avevo già prenotato. With essere: il treno era già partito. The participle agrees with the subject when essere is used.',
  },
  'Unexpected Turns': {
    label: 'B1 STORYTELLING · CHANGING DIRECTION',
    pattern: 'all’improvviso · a un certo punto · per fortuna · mi sono reso conto che…',
    text: 'Good stories signal when the situation changes. Use all’improvviso and a un certo punto to introduce a turn, per fortuna or purtroppo to evaluate it, and mi sono reso conto che to explain a realization that changes what happens next.',
  },
  'Telling the Whole Story': {
    label: 'B1 SYNTHESIS · CONNECT THE NARRATIVE',
    pattern: 'background → earlier event → main event → consequence → reflection',
    text: 'Bring the narrative system together: imperfetto for the scene, trapassato prossimo for what had happened earlier, passato prossimo for the main events, and connectors for turns and consequences. Finish by explaining why the experience mattered or what you understood afterward.',
  },

  // B1 · WORK & STUDY
  'Roles & Responsibilities': {
    label: 'B1 COMMUNICATION · EXPLAINING WHAT YOU DO',
    pattern: 'lavoro come… · mi occupo di… · sono responsabile di…',
    text: 'At B1, describe a role through responsibilities rather than only naming a job or course. Use lavorare come for your role, occuparsi di for the areas or tasks you handle, essere responsabile di for responsibility, and fare parte di for a team or group.',
  },
  'Experience & Skills': {
    label: 'NEW B1 DISTINCTION · DURATION UNTIL NOW',
    pattern: 'lavoro qui da tre anni · ho lavorato lì per tre anni',
    text: 'Use the present tense with da when an activity began in the past and is still continuing: lavoro qui da tre anni. Use per with a completed past period: ho lavorato lì per tre anni. Then add skill language such as essere in grado di, cavarsela con and avere esperienza in.',
  },
  'Learning & Progress': {
    label: 'B1 SKILL · TALKING ABOUT PROGRESS',
    pattern: 'riesco a… · faccio fatica a… · sto migliorando…',
    text: 'Use riuscire a + infinitive for something you manage to do and fare fatica a + infinitive for something that is difficult for you. Combine these with fare progressi, esercitarsi and imparare dagli errori to describe how your learning or professional skills are developing.',
  },
  'Deadlines & Priorities': {
    label: 'NEW B1 PATTERN · ORDERING TASKS',
    pattern: 'prima di + infinito · dopo aver + participio · entro…',
    text: 'Use prima di + infinitive for an action that comes first. Dopo aver + past participle means after having done something and lets you connect completed tasks efficiently. Entro gives a deadline: entro venerdì. These structures are useful when explaining priorities and workload.',
  },
  'Explaining Work & Study': {
    label: 'NEW B1 PATTERN · RELATIVE CLAUSES',
    pattern: 'che · con cui · per cui · in cui',
    text: 'Relative clauses let you connect information without repeating the same noun. Use che without a preposition: il corso che frequento. Use cui after a preposition: il collega con cui lavoro, l’azienda per cui lavoro, l’ufficio in cui lavoro. Then combine these structures with your responsibilities, experience and goals.',
  },

  // B1 · TRAVEL & SITUATIONS
  'Planning & Booking': {
    label: 'B1 TRAVEL · MAKING A PLAN PRECISELY',
    pattern: 'vorrei prenotare… · preferirei… · è disponibile…?',
    text: 'At B1, move beyond naming a destination and give the details needed to organize a trip. Use vorrei to make a booking request, preferirei to state a preference politely, and questions with disponibile to check dates, rooms, seats or fares. Add expressions such as andata e ritorno, solo andata and in anticipo to make the plan precise.',
  },
  'Getting Information': {
    label: 'NEW B1 SKILL · INDIRECT QUESTIONS',
    pattern: 'vorrei sapere se… · sa dirmi dove…? · mi può dire a che ora…?',
    text: 'Indirect questions sound natural when asking staff for information. After expressions such as vorrei sapere se, sa dirmi and mi può dire, keep normal statement word order inside the question. Use them to ask about times, platforms, gates, connections and journey duration without sounding abrupt.',
  },
  'Requests & Arrangements': {
    label: 'NEW B1 PATTERN · POLITE CONDITIONAL',
    pattern: 'potrebbe…? · sarebbe possibile…? · avrei bisogno di…',
    text: 'Use the conditional to soften a practical request. Potrebbe + infinitive asks another person to do something politely. Sarebbe possibile + infinitive asks whether an arrangement can be made, while avrei bisogno di introduces what you need. These forms are especially useful in hotels, stations and airports.',
  },
  'When Plans Change': {
    label: 'B1 SITUATIONS · CONDITIONS & ALTERNATIVES',
    pattern: 'se + presente → presente / futuro · in caso di… · altrimenti…',
    text: 'For realistic situations, Italian commonly uses se + present tense: se il volo è cancellato, prenderò il treno. In caso di + noun is useful for formal or practical instructions, while altrimenti introduces the alternative consequence. Combine these with dovere, essere costretto a and trovare un’alternativa when plans change.',
  },
  'Handling the Situation': {
    label: 'B1 SYNTHESIS · REPORT, CLARIFY & SOLVE',
    pattern: 'mi hanno detto che… · mi hanno consigliato di… · alla fine sono riuscito/a a…',
    text: 'Bring the collection together by explaining the problem, reporting what staff told you, clarifying the options and describing the solution. Mi hanno detto che reports information, mi hanno consigliato di + infinitive reports advice, and riuscire a explains what you eventually managed to do.',
  },

  // B1 · RELATIONSHIPS & SOCIAL LIFE
  'Meeting & Connecting': {
    label: 'NEW B1 PATTERN · RECIPROCAL VERBS',
    pattern: 'ci conosciamo · ci siamo conosciuti/e · ci troviamo bene',
    text: 'Italian uses reflexive-looking forms to describe actions people do to each other. Ci conosciamo means “we know each other,” while ci siamo conosciuti/e means “we met.” In the passato prossimo these reciprocal verbs use essere, so the participle agrees with the people involved.',
  },
  'Friendship & Trust': {
    label: 'B1 SOCIAL LANGUAGE · TRUST & SUPPORT',
    pattern: 'mi fido di lui/lei · conto su di te · mi confido con…',
    text: 'Many relationship verbs require a fixed preposition. Fidarsi uses di, contare uses su, and confidarsi uses con. When a preposition comes before a person, use stressed pronouns such as me, te, lui, lei and loro: mi fido di lei · posso contare su di lui.',
  },
  'Keeping in Touch': {
    label: 'B1 SOCIAL LIFE · STAYING CONNECTED',
    pattern: 'ci sentiamo · ci scriviamo · ci vediamo · siamo rimasti in contatto',
    text: 'Use reciprocal verbs to describe regular contact naturally: ci sentiamo, ci scriviamo and ci vediamo. For a relationship that continued after a change, rimanere in contatto is useful. Combine these with time expressions to explain how often people communicate and how a friendship changes over time.',
  },
  'Misunderstandings & Making Up': {
    label: 'NEW B1 PATTERN · RECIPROCAL PAST ACTIONS',
    pattern: 'ci siamo fraintesi · ci siamo spiegati · abbiamo fatto pace',
    text: 'When two people misunderstand, explain themselves or make peace, Italian often uses reciprocal forms. In the passato prossimo, forms such as ci siamo spiegati and ci siamo capiti use essere and agree with the group. Use these alongside chiedere scusa, accettare le scuse and fare pace to describe how a conflict was resolved.',
  },
  'Relationships in Real Life': {
    label: 'B1 SYNTHESIS · HOW RELATIONSHIPS DEVELOP',
    pattern: 'ci siamo conosciuti… → siamo rimasti in contatto… → col tempo…',
    text: 'Bring the collection together by explaining how a relationship began, how people stayed connected, what they have in common and how the relationship changed. Mix past events, continuing situations with da, reciprocal verbs and the connectors you already know to give a complete B1 description.',
  },

  // B1 · PROBLEMS, ADVICE & DECISIONS
  'Dilemmas & Uncertainty': {
    label: 'B1 DECISIONS · EXPLAINING UNCERTAINTY',
    pattern: 'sono indeciso/a tra… · ho dei dubbi su… · non so se…',
    text: 'Before giving or making a decision, explain what makes it difficult. Use essere indeciso tra for competing choices, avere dei dubbi su for uncertainty, and non sapere se / cosa fare when you have not reached a conclusion. These structures let you describe the dilemma rather than jumping directly to an answer.',
  },
  'Giving Advice': {
    label: 'NEW B1 PATTERN · SE FOSSI IN TE + CONDIZIONALE',
    pattern: 'se fossi in te, parlerei… · ti conviene… · faresti meglio a…',
    text: 'Use se fossi in te + conditional to give personal advice without sounding like an order: se fossi in te, aspetterei. Ti conviene + infinitive and faresti meglio a + infinitive are also common ways to recommend a course of action. The conditional keeps advice softer and more conversational.',
  },
  'Weighing the Options': {
    label: 'B1 SKILL · EVALUATING BEFORE YOU CHOOSE',
    pattern: 'valutare · tenere conto di · pesare i pro e i contro',
    text: 'A developed decision includes criteria, not only preference. Use valutare and prendere in considerazione to examine an option, tenere conto di to include an important factor, and pesare i pro e i contro to compare positive and negative sides. Add a breve termine and a lungo termine when the effect changes over time.',
  },
  'Making a Decision': {
    label: 'B1 DECISIONS · FROM OPTIONS TO A CHOICE',
    pattern: 'mi sono deciso/a a… · ho optato per… · ho scartato…',
    text: 'Once you have compared the options, explain the result precisely. Decidersi a + infinitive focuses on finally making up your mind, optare per names the option selected, and scartare or escludere explains what you rejected. Use cambiare idea and ripensarci when the decision changes.',
  },
  'Looking Back on Choices': {
    label: 'NEW B1 PATTERN · PAST CONDITIONAL FOR REFLECTION',
    pattern: 'avrei potuto… · sarebbe stato meglio… · avrei fatto diversamente',
    text: 'Use the past conditional to reflect on alternatives that were possible but did not happen. Avrei potuto + infinitive means “I could have…”, sarebbe stato meglio + infinitive means “it would have been better to…”, and avrei fatto diversamente lets you explain how you would change a past decision. Combine these with pentirsi, rimpiangere and fare tesoro di to evaluate what you learned.',
  },

  // B1 · MEDIA, CULTURE & EVERYDAY SOCIETY
  'News & Information': {
    label: 'B1 MEDIA · REPORTING & CHECKING INFORMATION',
    pattern: 'secondo… · a quanto pare… · la fonte dice che…',
    text: 'At B1, do more than repeat a headline. Identify where information comes from, compare sources and make clear when something is reported rather than certain. Secondo + person/source attributes information, while a quanto pare signals that something appears to be true but has not been presented as a confirmed fact.',
  },
  'Film, Music & Books': {
    label: 'B1 CULTURE · DESCRIBING & EVALUATING A WORK',
    pattern: 'è ambientato/a… · parla di… · mi ha colpito perché…',
    text: 'Describe a film, book or other cultural work without only saying whether you liked it. Explain the setting or plot, identify what struck you, and justify your reaction. È ambientato/a describes where or when a story is set, while mi ha colpito perché helps you develop a personal evaluation.',
  },
  'Online Life': {
    label: 'B1 EVERYDAY SOCIETY · TALKING ABOUT DIGITAL HABITS',
    pattern: 'pubblicare · seguire · iscriversi a · essere consapevole di…',
    text: 'Talk about what people actually do online and the consequences of those habits. Use reflexive iscriversi a for subscribing or signing up, and combine verbs such as pubblicare, seguire and commentare with language about privacy, algorithms and attention. The goal is to explain habits, not just name apps.',
  },
  'Customs & Everyday Society': {
    label: 'NEW B1 PATTERN · IMPERSONAL / PASSIVE SI',
    pattern: 'si usa… · si celebra… · si celebrano…',
    text: 'Use si to describe general customs without naming a specific person: in Italia si mangia tardi. When si forms a passive-style construction with a noun, the verb agrees with that noun: si celebra una festa · si celebrano molte feste. This pattern is especially useful for customs, traditions and social norms.',
  },
  'Discussing Culture & Society': {
    label: 'B1 SYNTHESIS · DEVELOPING A SOCIAL TOPIC',
    pattern: 'secondo me… → per esempio… → tuttavia… → in conclusione…',
    text: 'Bring the full B1 discussion system together around everyday society. State a position, support it with an example, acknowledge another side, explain causes or effects and finish with a clear conclusion. Reuse opinion phrases, congiuntivo forms, contrasts and reason/result connectors instead of treating the topic as a list of vocabulary.',
  },

  // B2 · NUANCED OPINIONS & ARGUMENTATION
  'Framing a Position': {
    label: 'B2 ARGUMENTATION · FRAME THE POSITION',
    pattern: 'a mio avviso… · partire dal presupposto che + congiuntivo · la tesi è che…',
    text: 'At B2, an opinion should be framed before it is defended. Make your assumptions explicit, state the perspective you are using, and distinguish the central thesis from supporting details. Partire dal presupposto che normally introduces the congiuntivo when the assumption is being treated as a premise rather than a confirmed fact.',
  },
  'Degrees of Certainty': {
    label: 'B2 MODALITY · QUALIFY HOW CERTAIN YOU ARE',
    pattern: 'dubito che… · è probabile che… · non è detto che… · può darsi che…',
    text: 'B2 speakers avoid presenting every claim as equally certain. Use doubt, probability and cautious inference to show how strongly the evidence supports a conclusion. Expressions such as dubito che, è probabile che and non è detto che normally trigger the congiuntivo; adverbs such as presumibilmente and con ogni probabilità let you qualify a whole statement.',
  },
  'Building an Argument': {
    label: 'B2 ARGUMENTATION · REASONS, EVIDENCE & LOGIC',
    pattern: 'in primo luogo… · essere fondato su… · ne consegue che…',
    text: 'A developed argument needs a visible logical structure. Introduce reasons in an ordered way, show what evidence a claim is based on, and make the link between premises and conclusions explicit. At B2, the goal is not simply to add connectors but to show why one point supports the next.',
  },
  'Concession & Counterargument': {
    label: 'NEW B2 PATTERN · CONCESSIVE CONGIUNTIVO',
    pattern: 'sebbene / benché + congiuntivo · pur + gerundio · ammesso che…',
    text: 'Concession lets you acknowledge a valid point without abandoning your argument. Sebbene and benché introduce a concessive clause with the congiuntivo. Pur + gerundio is a compact alternative, while ammesso che allows you to temporarily accept a premise before showing why your conclusion still differs.',
  },
  'Defending a Viewpoint': {
    label: 'B2 SYNTHESIS · RESPOND, CLARIFY & DEFEND',
    pattern: 'ribadire → precisare → riconoscere un limite → trarre una conclusione',
    text: 'Bring the collection together as a real discussion. Respond directly to objections, clarify what you did and did not claim, acknowledge genuine limits, and reformulate your position when necessary. A strong B2 response can remain firm without pretending that the opposing argument has no valid points.',
  },

  // B2 · COMPLEX NARRATIVES & EXPERIENCES
  'Narrative Structure': {
    label: 'B2 NARRATIVE · STRUCTURE EVENTS CLEARLY',
    pattern: 'risalire a… · fare da sfondo a… · nel giro di… · in seguito…',
    text: 'At B2, a story should do more than list events. Establish the background, show how events followed one another and make the chronology easy to reconstruct. Use expressions such as risalire a, fare da sfondo a and nel giro di to control time and context precisely.',
  },
  'Reported Speech': {
    label: 'NEW B2 PATTERN · DISCORSO INDIRETTO',
    pattern: 'ha detto che… · ha sostenuto di aver… · ho chiesto se…',
    text: 'Reported speech lets you integrate another person’s words into your own narrative. Use che after reporting verbs, di + infinitive when the subject stays the same, and se for indirect yes/no questions. At B2, the important skill is distinguishing the original statement from the narrator’s interpretation.',
  },
  'Future in the Past': {
    label: 'NEW B2 PATTERN · FUTURE IN THE PAST',
    pattern: 'sapevo che sarebbe… · pensavo che avrebbe… · avrebbe dovuto…',
    text: 'When a past narrator refers to something that was still in the future at that moment, Italian commonly uses the past conditional: sapevo che sarebbe arrivato · pensavo che avrebbe funzionato. This is essential for complex narratives, predictions and expectations viewed from the past.',
  },
  'Turning Points & Consequences': {
    label: 'B2 NARRATIVE · CAUSE, CHANGE & CONSEQUENCE',
    pattern: 'innescare… · a seguito di… · derivare da… · avere ripercussioni…',
    text: 'A developed narrative explains why events mattered. Identify the turning point, connect causes to consequences and distinguish immediate effects from longer-term repercussions. This lets the story show development rather than simply chronology.',
  },
  'Perspective & Reflection': {
    label: 'B2 SYNTHESIS · REFLECT ON THE EXPERIENCE',
    pattern: 'in retrospettiva… · a posteriori… · rivalutare… · vedere sotto un’altra luce…',
    text: 'Finish a complex narrative by showing how your interpretation changed. In retrospettiva and a posteriori create distance from the original moment; verbs such as rivalutare, reinterpretare and ricredersi let you explain how later knowledge changed your judgment.',
  },

  // B2 · WORK, PROJECTS & PROFESSIONAL COMMUNICATION
  'Responsibilities & Coordination': {
    label: 'B2 PROFESSIONAL LANGUAGE · SCOPE & ACCOUNTABILITY',
    pattern: 'fare capo a… · assumersi la responsabilità di… · delegare… · coordinare…',
    text: 'Professional B2 language needs precision about who is responsible for what. Use fare capo a to describe reporting lines, assumersi la responsabilità di for accountability, and verbs such as delegare, coordinare and assegnare to explain how work is distributed without relying on vague phrases such as fare tutto or occuparsi di tutto.',
  },
  'Meetings & Collaboration': {
    label: 'B2 INTERACTION · MANAGE A MEETING',
    pattern: 'intervenire… · prendere la parola… · fare il punto… · raggiungere un consenso…',
    text: 'At B2, participation in a meeting means more than understanding the topic. You should be able to enter the discussion politely, refer back to the agenda, summarize where the group stands and distinguish consensus from complete agreement. These expressions are useful in both formal and semi-formal professional settings.',
  },
  'Proposals & Feasibility': {
    label: 'NEW B2 PATTERN · QUALORA + CONGIUNTIVO',
    pattern: 'qualora emergessero problemi… · qualora fosse necessario…',
    text: 'Qualora is a formal way to introduce a possible condition and is normally followed by the congiuntivo. It is especially common in proposals, policies and professional writing. Combine it with language about feasibility, requirements and constraints to explain not only what you recommend, but under which conditions the proposal remains realistic.',
  },
  'Negotiation & Compromise': {
    label: 'NEW B2 PATTERN · PURCHÉ / A PATTO CHE + CONGIUNTIVO',
    pattern: 'purché sia… · a patto che venga… · siamo disposti a…',
    text: 'Negotiation often depends on conditional concessions. Purché and a patto che introduce conditions and normally take the congiuntivo. Pair them with essere disposto a, cedere su un punto and controproposta to make clear what you can accept, what you require in return and where there is still room to negotiate.',
  },
  'Feedback & Performance': {
    label: 'B2 SYNTHESIS · BALANCED PROFESSIONAL FEEDBACK',
    pattern: 'pur riconoscendo… · un punto di forza… · un margine di miglioramento…',
    text: 'Good B2 feedback separates observable performance from personal judgment. Recognize strengths, identify specific critical issues and propose a possible resolution. Pur + gerundio is useful for balancing praise and criticism: pur riconoscendo i risultati positivi, restano alcune criticità da affrontare.',
  },

  // B2 · RELATIONSHIPS, IDENTITY & SOCIAL NUANCE
  'Social Roles & Expectations': {
    label: 'B2 SOCIAL LANGUAGE · IMPLICIT EXPECTATIONS',
    pattern: 'ci si aspetta che + congiuntivo · dare per scontato · conformarsi a…',
    text: 'At B2, social behaviour is often explained through expectations that are not stated directly. Ci si aspetta che normally introduces the congiuntivo and lets you describe what a group considers appropriate without naming a specific person. Contrast written rules with conventions, reciprocity and social pressure.',
  },
  'Tone & Register': {
    label: 'B2 PRAGMATICS · ADAPT TONE & REGISTER',
    pattern: 'attenuare… · smorzare… · risultare brusco · dare del tu / del Lei',
    text: 'A grammatically correct sentence can still sound socially wrong. At B2, adjust register, formality and directness to the relationship and situation. Learn to soften criticism, choose courtesy formulas and recognize when an expression sounds too blunt or too informal.',
  },
  'Implication & Subtext': {
    label: 'B2 PRAGMATICS · READ BETWEEN THE LINES',
    pattern: 'lasciare intendere… · alludere a… · come a dire… · dedurre dal contesto',
    text: 'Not all meaning is explicit. Use context, tone and shared knowledge to identify implications, allusions, ambiguity and double meanings. At B2, the goal is to distinguish literal content from what a speaker suggests, implies or deliberately leaves unsaid.',
  },
  'Boundaries & Conflict': {
    label: 'B2 INTERACTION · ASSERTIVENESS WITHOUT ESCALATION',
    pattern: 'porre un limite · far rispettare · senza compromettere · fatta salva…',
    text: 'Advanced interpersonal language needs both clarity and tact. State a boundary, explain why it matters and respond to pressure without turning disagreement into personal attack. Fatta salva la necessità di is a formal way to preserve an important condition while remaining open to discussion.',
  },
  'Identity & Belonging': {
    label: 'B2 SYNTHESIS · IDENTITY, INTEGRATION & BELONGING',
    pattern: 'sentirsi parte di… · identificarsi con… · riconoscersi in… · da un lato… dall’altro…',
    text: 'Discuss identity as something shaped by several influences rather than a single label. Compare integration, assimilation, inclusion and exclusion, and explain how cultural adaptation can affect a person’s sense of belonging. A strong B2 response can hold two perspectives in tension without forcing a simple conclusion.',
  },

  // B2 · MEDIA, INFORMATION & CRITICAL THINKING
  'Sources & Reliability': {
    label: 'B2 CRITICAL READING · SOURCE QUALITY',
    pattern: 'fonte primaria / secondaria · riscontro indipendente · verificabile · incrociare le fonti',
    text: 'At B2, reliability is not a simple yes-or-no judgment. Ask who produced the information, what evidence is available, whether the original source can be traced and whether an independent source confirms it. Distinguish authority from appearance and learn to explain why a source deserves more or less trust.',
  },
  'Bias & Framing': {
    label: 'B2 MEDIA LITERACY · BIAS & FRAMING',
    pattern: 'selezione dei fatti · enfasi / omissione · decontestualizzare · presentare sotto una certa luce',
    text: 'Bias is often created without stating anything literally false. Selection, emphasis, omission, order and emotionally loaded language can all frame the same facts differently. At B2, identify how a text guides interpretation and explain the effect without assuming that every perspective is automatically dishonest.',
  },
  'Evidence & Claims': {
    label: 'B2 REASONING · CLAIMS, EVIDENCE & CAUSALITY',
    pattern: 'il fatto che… non dimostra che… · sulla base di… · correlazione ≠ causalità',
    text: 'Separate a claim from the evidence offered for it and from the inference connecting the two. At B2, question whether a sample is representative, distinguish correlation from causality and avoid treating a plausible explanation as a demonstrated fact. Strong conclusions should match the strength of the evidence.',
  },
  'Digital Information & Misinformation': {
    label: 'B2 DIGITAL LITERACY · MISINFORMATION',
    pattern: 'prima di + infinito · verificare l’autenticità · condividere senza verificare · qualora…',
    text: 'Online information can spread faster than it can be checked. Distinguish deliberate disinformation from ordinary mistakes, recognize manipulated content, echo chambers and fake accounts, and verify origin, date and authenticity before sharing. The goal is not blanket distrust but proportionate verification.',
  },
  'Evaluating Public Debate': {
    label: 'B2 SYNTHESIS · EVALUATE A PUBLIC DEBATE',
    pattern: 'nel merito… · premessa implicita · falso dilemma · da un lato… dall’altro…',
    text: 'A mature B2 discussion evaluates premises, evidence, reasoning and rhetoric separately. Identify false dilemmas and oversimplifications, distinguish factual claims from value judgments, and restate the central issue when a debate drifts. A nuanced conclusion can remain provisional while still being well supported.',
  },
  // B2 · SOCIETY, CHANGE & CONTEMPORARY ISSUES
  'Social Change & Trends': {
    label: 'B2 SOCIETY · DESCRIBE CHANGE & TRENDS',
    pattern: 'tendere a… · essere in aumento / in calo · man mano che… · non tanto… quanto…',
    text: 'At B2, describe social change without turning every trend into a certainty. Use tendere a for tendencies, essere in aumento / in calo for direction, and man mano che to connect developments that evolve together. Non tanto… quanto… is useful when you want to refine what the real issue is.',
  },
  'Environment & Sustainability': {
    label: 'B2 PURPOSE & CONSEQUENCE · AFFINCHÉ + CONGIUNTIVO',
    pattern: 'affinché funzioni… · affinché si riducano… · senza + infinito',
    text: 'Environmental discussion at B2 should connect objectives with implementation. Affinché introduces a purpose and normally takes the congiuntivo. Combine it with language about resources, emissions, efficiency and ecosystems to explain what a measure is intended to achieve and what side effects it should avoid.',
  },
  'Technology & Everyday Life': {
    label: 'B2 COMPARISON · QUANTO PIÙ… TANTO PIÙ…',
    pattern: 'quanto più… tanto più… · il fatto che… non significa che… · anziché…',
    text: 'Use quanto più… tanto più… to express two developments that increase together. At B2, technology is a useful topic for separating possibility from desirability: the fact that something can be automated does not mean it should be. Contrast convenience, access, privacy and dependence rather than giving a simple pro-or-con answer.',
  },
  'Community & Public Life': {
    label: 'B2 FORMAL LANGUAGE · È PREVISTO CHE + CONGIUNTIVO',
    pattern: 'è previsto che… · essere coinvolto in… · prima che… · non solo… ma anche…',
    text: 'Public and community topics often use impersonal and passive language. È previsto che normally takes the congiuntivo when it introduces an expected outcome. Use these structures to discuss public services, access, consultation and decisions without needing to name a specific actor every time.',
  },
  'Solutions & Trade-offs': {
    label: 'B2 SYNTHESIS · WEIGH TRADE-OFFS',
    pattern: 'pur essendo… · qualora cambino… · affinché… · anziché…',
    text: 'Complex problems rarely have a perfect solution. At B2, compare opportunity costs, long-term effects and who carries the costs. A strong conclusion acknowledges uncertainty and trade-offs, distinguishes temporary measures from structural solutions, and explains why one disadvantage may be more acceptable or reversible than another.',
  },

};

const uniqueBy = (items, keyFn) => {
  const seen = new Set();
  return items.filter(item => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const createA1Assessment = () => {
  const eligibleWords = words.filter(
    word =>
      word.level === 'A1' &&
      A1_ALL_SECTIONS.includes(word.category) &&
      word.italian &&
      word.english
  );

  const eligibleSentences = uniqueBy(
    sentences.filter(
      sentence =>
        sentence.level === 'A1' &&
        A1_ALL_SECTIONS.includes(sentence.category) &&
        sentence.italian &&
        sentence.english &&
        !sentence.italian.includes('{name}') &&
        !sentence.english.includes('{name}')
    ),
    sentence => `${sentence.category}|${sentence.italian}|${sentence.english}`
  );

  // Every attempt covers all 28 A1 sections at least once. Five sections are
  // sampled through vocabulary; the other 23 provide sentence questions, and
  // two additional sentence questions bring the assessment to 30 total.
  const shuffledCategories = shuffleArray(A1_ALL_SECTIONS);
  const vocabularyCategories = shuffledCategories.slice(0, 5);
  const sentenceCategories = shuffledCategories.slice(5);

  const vocabularyQuestions = vocabularyCategories.map((category, index) => {
    const categoryWords = eligibleWords.filter(word => word.category === category);
    const target = shuffleArray(categoryWords)[0];
    const direction = index % 2 === 0 ? 'it-en' : 'en-it';
    const answerKey = direction === 'it-en' ? 'english' : 'italian';
    const promptKey = direction === 'it-en' ? 'italian' : 'english';

    const distractorPool = uniqueBy(
      shuffleArray(eligibleWords)
        .filter(
          word =>
            word[answerKey].trim().toLowerCase() !==
            target[answerKey].trim().toLowerCase()
        ),
      word => word[answerKey].trim().toLowerCase()
    );

    return {
      id: `vocab-${category}-${index}-${Math.random()}`,
      type: 'vocabulary',
      category,
      direction,
      prompt: target[promptKey],
      answer: target[answerKey],
      choices: shuffleArray([
        target[answerKey],
        ...distractorPool.slice(0, 3).map(word => word[answerKey]),
      ]),
    };
  });

  const chosenSentenceKeys = new Set();
  const chosenSentences = [];

  sentenceCategories.forEach(category => {
    const categoryPool = shuffleArray(
      eligibleSentences.filter(sentence => sentence.category === category)
    );
    const target = categoryPool[0];
    if (!target) return;
    chosenSentences.push(target);
    chosenSentenceKeys.add(`${target.category}|${target.italian}|${target.english}`);
  });

  const additionalPool = shuffleArray(
    eligibleSentences.filter(sentence => {
      const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
      return !chosenSentenceKeys.has(key);
    })
  );

  additionalPool.slice(0, 2).forEach(sentence => chosenSentences.push(sentence));

  const sentenceTypes = shuffleArray([
    ...Array(10).fill('build'),
    ...Array(10).fill('write'),
    ...Array(5).fill('listening'),
  ]);

  const a1TokenPool = [
    ...new Set(
      eligibleWords.flatMap(word =>
        word.italian
          .replace(/[.!?,;:]/g, '')
          .toLowerCase()
          .split(/\s+/)
          .filter(token => token && token !== '/')
      )
    ),
  ];

  const sentenceQuestions = chosenSentences.slice(0, 25).map((sentence, index) => {
    const type = sentenceTypes[index];
    const base = {
      id: `sentence-${sentence.category}-${index}-${Math.random()}`,
      type,
      category: sentence.category,
      english: sentence.english,
      italian: sentence.italian,
    };

    if (type === 'build') {
      const targetTokens = sentence.italian
        .replace(/[.!?,;:]/g, '')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);

      const distractors = shuffleArray(
        a1TokenPool.filter(token => !targetTokens.includes(token))
      ).slice(0, 2);

      return {
        ...base,
        tiles: shuffleArray([...targetTokens, ...distractors]),
      };
    }

    if (type === 'listening') {
      const distractors = uniqueBy(
        shuffleArray(eligibleSentences).filter(
          candidate => candidate.english !== sentence.english
        ),
        candidate => candidate.english.trim().toLowerCase()
      );

      return {
        ...base,
        choices: shuffleArray([
          sentence.english,
          ...distractors.slice(0, 3).map(candidate => candidate.english),
        ]),
      };
    }

    return base;
  });

  return shuffleArray([...vocabularyQuestions, ...sentenceQuestions]).slice(
    0,
    A1_ASSESSMENT_TOTAL
  );
};


const createA2Assessment = () => {
  const eligibleWords = words.filter(
    word =>
      word.level === 'A2' &&
      A2_ALL_SECTIONS.includes(word.category) &&
      word.italian &&
      word.english
  );

  const eligibleSentences = uniqueBy(
    sentences.filter(
      sentence =>
        sentence.level === 'A2' &&
        A2_ALL_SECTIONS.includes(sentence.category) &&
        sentence.italian &&
        sentence.english &&
        !sentence.italian.includes('{name}') &&
        !sentence.english.includes('{name}')
    ),
    sentence => `${sentence.category}|${sentence.italian}|${sentence.english}`
  );

  const sectionToCollection = Object.entries(A2_ASSESSMENT_COLLECTIONS).reduce(
    (map, [collection, sections]) => {
      sections.forEach(section => {
        map[section] = collection;
      });
      return map;
    },
    {}
  );

  // Six vocabulary questions: exactly one from each A2 collection.
  const vocabularyCategories = A2_ASSESSMENT_VOCABULARY_POOLS.map(pool =>
    shuffleArray(pool)[0]
  );

  const vocabularyQuestions = vocabularyCategories.map((category, index) => {
    const categoryWords = eligibleWords.filter(word => word.category === category);
    const target = shuffleArray(categoryWords)[0];
    const direction = index % 2 === 0 ? 'it-en' : 'en-it';
    const answerKey = direction === 'it-en' ? 'english' : 'italian';
    const promptKey = direction === 'it-en' ? 'italian' : 'english';

    // Prefer distractors with the same part of speech so the choices are not
    // trivially different in form; fall back to the wider A2 vocabulary pool.
    const samePartOfSpeech = shuffleArray(
      eligibleWords.filter(
        word =>
          word !== target &&
          word.pos &&
          target.pos &&
          word.pos === target.pos
      )
    );

    const distractorPool = uniqueBy(
      [...samePartOfSpeech, ...shuffleArray(eligibleWords)].filter(
        word =>
          word[answerKey] &&
          word[answerKey].trim().toLowerCase() !==
            target[answerKey].trim().toLowerCase()
      ),
      word => word[answerKey].trim().toLowerCase()
    );

    return {
      id: `a2-vocab-${category}-${index}-${Math.random()}`,
      type: 'vocabulary',
      category,
      collection: sectionToCollection[category],
      direction,
      prompt: target[promptKey],
      answer: target[answerKey],
      choices: shuffleArray([
        target[answerKey],
        ...distractorPool.slice(0, 3).map(word => word[answerKey]),
      ]),
    };
  });

  // Every section not represented by vocabulary contributes at least one
  // sentence question. This guarantees coverage of all 30 A2 lessons.
  const sentenceCategories = A2_ALL_SECTIONS.filter(
    category => !vocabularyCategories.includes(category)
  );

  const chosenSentenceKeys = new Set();
  const chosenSentences = [];

  sentenceCategories.forEach(category => {
    const categoryPool = shuffleArray(
      eligibleSentences.filter(sentence => sentence.category === category)
    );
    const target = categoryPool[0];
    if (!target) return;
    chosenSentences.push(target);
    chosenSentenceKeys.add(`${target.category}|${target.italian}|${target.english}`);
  });

  // Fifteen additional questions weight the assessment toward the grammar and
  // synthesis-heavy lessons without making every attempt identical.
  const priorityPool = shuffleArray(
    eligibleSentences.filter(sentence => {
      const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
      return (
        A2_ASSESSMENT_FORCED_WRITE_SECTIONS.includes(sentence.category) &&
        !chosenSentenceKeys.has(key)
      );
    })
  );

  const additionalSentences = [];
  priorityPool.forEach(sentence => {
    if (additionalSentences.length >= 15) return;
    const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
    if (chosenSentenceKeys.has(key)) return;
    chosenSentenceKeys.add(key);
    additionalSentences.push(sentence);
  });

  if (additionalSentences.length < 15) {
    const fallbackPool = shuffleArray(
      eligibleSentences.filter(sentence => {
        const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
        return !chosenSentenceKeys.has(key);
      })
    );

    fallbackPool.forEach(sentence => {
      if (additionalSentences.length >= 15) return;
      const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
      if (chosenSentenceKeys.has(key)) return;
      chosenSentenceKeys.add(key);
      additionalSentences.push(sentence);
    });
  }

  const selectedSentences = shuffleArray([
    ...chosenSentences,
    ...additionalSentences,
  ]).slice(0, 39);

  // A2 deliberately emphasizes production: 19 Write + 12 Build + 8 Listening.
  // The twelve most important synthesis sections are guaranteed a Write item.
  const forcedWriteUsed = new Set();
  const assignedTypes = new Array(selectedSentences.length).fill(null);
  let forcedWriteCount = 0;

  selectedSentences.forEach((sentence, index) => {
    if (
      A2_ASSESSMENT_FORCED_WRITE_SECTIONS.includes(sentence.category) &&
      !forcedWriteUsed.has(sentence.category)
    ) {
      assignedTypes[index] = 'write';
      forcedWriteUsed.add(sentence.category);
      forcedWriteCount += 1;
    }
  });

  const remainingWriteCount = Math.max(19 - forcedWriteCount, 0);
  const remainingTypePool = shuffleArray([
    ...Array(remainingWriteCount).fill('write'),
    ...Array(12).fill('build'),
    ...Array(8).fill('listening'),
  ]);
  let remainingTypeIndex = 0;

  assignedTypes.forEach((type, index) => {
    if (type) return;
    assignedTypes[index] = remainingTypePool[remainingTypeIndex] || 'write';
    remainingTypeIndex += 1;
  });

  const a2TokenPool = [
    ...new Set(
      eligibleWords.flatMap(word =>
        word.italian
          .replace(/[.!?,;:]/g, '')
          .toLowerCase()
          .split(/\s+/)
          .filter(token => token && token !== '/')
      )
    ),
  ];

  const sentenceQuestions = selectedSentences.map((sentence, index) => {
    const type = assignedTypes[index];
    const collection = sectionToCollection[sentence.category];
    const acceptedItalian = uniqueBy(
      eligibleSentences.filter(
        candidate =>
          candidate.category === sentence.category &&
          candidate.english.trim().toLowerCase() ===
            sentence.english.trim().toLowerCase()
      ),
      candidate => candidate.italian.trim().toLowerCase()
    ).map(candidate => candidate.italian);

    const base = {
      id: `a2-sentence-${sentence.category}-${index}-${Math.random()}`,
      type,
      category: sentence.category,
      collection,
      english: sentence.english,
      italian: sentence.italian,
      acceptedItalian:
        acceptedItalian.length > 0 ? acceptedItalian : [sentence.italian],
    };

    if (type === 'build') {
      const targetTokens = sentence.italian
        .replace(/[.!?,;:]/g, '')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);

      const distractors = shuffleArray(
        a2TokenPool.filter(token => !targetTokens.includes(token))
      ).slice(0, 2);

      return {
        ...base,
        tiles: shuffleArray([...targetTokens, ...distractors]),
      };
    }

    if (type === 'listening') {
      const sameCategory = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.category === sentence.category &&
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );
      const sameCollection = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.category !== sentence.category &&
            sectionToCollection[candidate.category] === collection &&
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );
      const globalPool = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );

      const distractors = uniqueBy(
        [...sameCategory, ...sameCollection, ...globalPool],
        candidate => candidate.english.trim().toLowerCase()
      );

      return {
        ...base,
        choices: shuffleArray([
          sentence.english,
          ...distractors.slice(0, 3).map(candidate => candidate.english),
        ]),
      };
    }

    return base;
  });

  return shuffleArray([...vocabularyQuestions, ...sentenceQuestions]).slice(
    0,
    A2_ASSESSMENT_TOTAL
  );
};


const createB1Assessment = () => {
  const eligibleWords = words.filter(
    word =>
      word.level === 'B1' &&
      B1_ALL_SECTIONS.includes(word.category) &&
      word.italian &&
      word.english
  );

  const eligibleSentences = uniqueBy(
    sentences.filter(
      sentence =>
        sentence.level === 'B1' &&
        B1_ALL_SECTIONS.includes(sentence.category) &&
        sentence.italian &&
        sentence.english &&
        !sentence.italian.includes('{name}') &&
        !sentence.english.includes('{name}')
    ),
    sentence => `${sentence.category}|${sentence.italian}|${sentence.english}`
  );

  const sectionToCollection = Object.entries(B1_ASSESSMENT_COLLECTIONS).reduce(
    (map, [collection, sections]) => {
      sections.forEach(section => {
        map[section] = collection;
      });
      return map;
    },
    {}
  );

  // Seven vocabulary questions: one from every B1 collection.
  const vocabularyCategories = B1_ASSESSMENT_VOCABULARY_POOLS.map(pool =>
    shuffleArray(pool)[0]
  );

  const vocabularyQuestions = vocabularyCategories.map((category, index) => {
    const categoryWords = eligibleWords.filter(word => word.category === category);
    const target = shuffleArray(categoryWords)[0];
    const direction = index % 2 === 0 ? 'en-it' : 'it-en';
    const answerKey = direction === 'it-en' ? 'english' : 'italian';
    const promptKey = direction === 'it-en' ? 'italian' : 'english';

    const samePartOfSpeech = shuffleArray(
      eligibleWords.filter(
        word =>
          word !== target &&
          word.pos &&
          target.pos &&
          word.pos === target.pos
      )
    );

    const distractorPool = uniqueBy(
      [...samePartOfSpeech, ...shuffleArray(eligibleWords)].filter(
        word =>
          word[answerKey] &&
          word[answerKey].trim().toLowerCase() !==
            target[answerKey].trim().toLowerCase()
      ),
      word => word[answerKey].trim().toLowerCase()
    );

    return {
      id: `b1-vocab-${category}-${index}-${Math.random()}`,
      type: 'vocabulary',
      category,
      collection: sectionToCollection[category],
      direction,
      prompt: target[promptKey],
      answer: target[answerKey],
      choices: shuffleArray([
        target[answerKey],
        ...distractorPool.slice(0, 3).map(word => word[answerKey]),
      ]),
    };
  });

  // Every lesson not represented by its collection's vocabulary question gets
  // a sentence question. This guarantees all 35 B1 lessons are tested.
  const sentenceCategories = B1_ALL_SECTIONS.filter(
    category => !vocabularyCategories.includes(category)
  );

  const chosenSentenceKeys = new Set();
  const chosenSentences = [];

  sentenceCategories.forEach(category => {
    const categoryPool = shuffleArray(
      eligibleSentences.filter(sentence => sentence.category === category)
    );
    const target = categoryPool[0];
    if (!target) return;
    chosenSentences.push(target);
    chosenSentenceKeys.add(`${target.category}|${target.italian}|${target.english}`);
  });

  // Fifteen extra sentence questions weight B1 toward grammar, connected
  // narration, practical interaction, advice, and discussion/synthesis.
  const priorityPool = shuffleArray(
    eligibleSentences.filter(sentence => {
      const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
      return (
        B1_ASSESSMENT_FORCED_WRITE_SECTIONS.includes(sentence.category) &&
        !chosenSentenceKeys.has(key)
      );
    })
  );

  const additionalSentences = [];
  priorityPool.forEach(sentence => {
    if (additionalSentences.length >= 15) return;
    const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
    if (chosenSentenceKeys.has(key)) return;
    chosenSentenceKeys.add(key);
    additionalSentences.push(sentence);
  });

  if (additionalSentences.length < 15) {
    const fallbackPool = shuffleArray(
      eligibleSentences.filter(sentence => {
        const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
        return !chosenSentenceKeys.has(key);
      })
    );

    fallbackPool.forEach(sentence => {
      if (additionalSentences.length >= 15) return;
      const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
      if (chosenSentenceKeys.has(key)) return;
      chosenSentenceKeys.add(key);
      additionalSentences.push(sentence);
    });
  }

  const selectedSentences = shuffleArray([
    ...chosenSentences,
    ...additionalSentences,
  ]).slice(0, 43);

  // B1 is deliberately production-heavy: 25 Write + 12 Build + 6 Listening.
  // Important grammar/synthesis lessons are guaranteed a Write item first.
  const forcedWriteUsed = new Set();
  const assignedTypes = new Array(selectedSentences.length).fill(null);
  let forcedWriteCount = 0;

  selectedSentences.forEach((sentence, index) => {
    if (
      B1_ASSESSMENT_FORCED_WRITE_SECTIONS.includes(sentence.category) &&
      !forcedWriteUsed.has(sentence.category)
    ) {
      assignedTypes[index] = 'write';
      forcedWriteUsed.add(sentence.category);
      forcedWriteCount += 1;
    }
  });

  const remainingWriteCount = Math.max(25 - forcedWriteCount, 0);
  const remainingTypePool = shuffleArray([
    ...Array(remainingWriteCount).fill('write'),
    ...Array(12).fill('build'),
    ...Array(6).fill('listening'),
  ]);
  let remainingTypeIndex = 0;

  assignedTypes.forEach((type, index) => {
    if (type) return;
    assignedTypes[index] = remainingTypePool[remainingTypeIndex] || 'write';
    remainingTypeIndex += 1;
  });

  const b1TokenPool = [
    ...new Set(
      eligibleWords.flatMap(word =>
        word.italian
          .replace(/[.!?,;:]/g, '')
          .toLowerCase()
          .split(/\s+/)
          .filter(token => token && token !== '/')
      )
    ),
  ];

  const sentenceQuestions = selectedSentences.map((sentence, index) => {
    const type = assignedTypes[index];
    const collection = sectionToCollection[sentence.category];
    const acceptedItalian = uniqueBy(
      eligibleSentences.filter(
        candidate =>
          candidate.category === sentence.category &&
          candidate.english.trim().toLowerCase() ===
            sentence.english.trim().toLowerCase()
      ),
      candidate => candidate.italian.trim().toLowerCase()
    ).map(candidate => candidate.italian);

    const base = {
      id: `b1-sentence-${sentence.category}-${index}-${Math.random()}`,
      type,
      category: sentence.category,
      collection,
      english: sentence.english,
      italian: sentence.italian,
      acceptedItalian:
        acceptedItalian.length > 0 ? acceptedItalian : [sentence.italian],
    };

    if (type === 'build') {
      const targetTokens = sentence.italian
        .replace(/[.!?,;:]/g, '')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);

      const distractors = shuffleArray(
        b1TokenPool.filter(token => !targetTokens.includes(token))
      ).slice(0, 2);

      return {
        ...base,
        tiles: shuffleArray([...targetTokens, ...distractors]),
      };
    }

    if (type === 'listening') {
      const sameCategory = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.category === sentence.category &&
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );
      const sameCollection = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.category !== sentence.category &&
            sectionToCollection[candidate.category] === collection &&
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );
      const globalPool = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );

      const distractors = uniqueBy(
        [...sameCategory, ...sameCollection, ...globalPool],
        candidate => candidate.english.trim().toLowerCase()
      );

      return {
        ...base,
        choices: shuffleArray([
          sentence.english,
          ...distractors.slice(0, 3).map(candidate => candidate.english),
        ]),
      };
    }

    return base;
  });

  return shuffleArray([...vocabularyQuestions, ...sentenceQuestions]).slice(
    0,
    B1_ASSESSMENT_TOTAL
  );
};


const createB2Assessment = () => {
  const eligibleWords = words.filter(
    word =>
      word.level === 'B2' &&
      B2_ALL_SECTIONS.includes(word.category) &&
      word.italian &&
      word.english
  );

  const eligibleSentences = uniqueBy(
    sentences.filter(
      sentence =>
        sentence.level === 'B2' &&
        B2_ALL_SECTIONS.includes(sentence.category) &&
        sentence.italian &&
        sentence.english &&
        !sentence.italian.includes('{name}') &&
        !sentence.english.includes('{name}')
    ),
    sentence => `${sentence.category}|${sentence.italian}|${sentence.english}`
  );

  const sectionToCollection = Object.entries(B2_ASSESSMENT_COLLECTIONS).reduce(
    (map, [collection, sections]) => {
      sections.forEach(section => {
        map[section] = collection;
      });
      return map;
    },
    {}
  );

  // Six vocabulary questions: one from every B2 collection.
  const vocabularyCategories = B2_ASSESSMENT_VOCABULARY_POOLS.map(pool =>
    shuffleArray(pool)[0]
  );

  const vocabularyQuestions = vocabularyCategories.map((category, index) => {
    const categoryWords = eligibleWords.filter(word => word.category === category);
    const target = shuffleArray(categoryWords)[0];
    const direction = index % 2 === 0 ? 'en-it' : 'it-en';
    const answerKey = direction === 'it-en' ? 'english' : 'italian';
    const promptKey = direction === 'it-en' ? 'italian' : 'english';

    const samePartOfSpeech = shuffleArray(
      eligibleWords.filter(
        word =>
          word !== target &&
          word.pos &&
          target.pos &&
          word.pos === target.pos
      )
    );

    const distractorPool = uniqueBy(
      [...samePartOfSpeech, ...shuffleArray(eligibleWords)].filter(
        word =>
          word[answerKey] &&
          word[answerKey].trim().toLowerCase() !==
            target[answerKey].trim().toLowerCase()
      ),
      word => word[answerKey].trim().toLowerCase()
    );

    return {
      id: `b2-vocab-${category}-${index}-${Math.random()}`,
      type: 'vocabulary',
      category,
      collection: sectionToCollection[category],
      direction,
      prompt: target[promptKey],
      answer: target[answerKey],
      choices: shuffleArray([
        target[answerKey],
        ...distractorPool.slice(0, 3).map(word => word[answerKey]),
      ]),
    };
  });

  // Every lesson not represented by its collection's vocabulary question gets
  // a sentence question. This guarantees all 30 B2 lessons are tested.
  const sentenceCategories = B2_ALL_SECTIONS.filter(
    category => !vocabularyCategories.includes(category)
  );

  const chosenSentenceKeys = new Set();
  const chosenSentences = [];

  sentenceCategories.forEach(category => {
    const categoryPool = shuffleArray(
      eligibleSentences.filter(sentence => sentence.category === category)
    );
    const target = categoryPool[0];
    if (!target) return;
    chosenSentences.push(target);
    chosenSentenceKeys.add(`${target.category}|${target.italian}|${target.english}`);
  });

  // Twenty extra sentence questions weight B2 toward production, advanced grammar,
  // register, reasoning, professional interaction and synthesis.
  const priorityPool = shuffleArray(
    eligibleSentences.filter(sentence => {
      const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
      return (
        B2_ASSESSMENT_FORCED_WRITE_SECTIONS.includes(sentence.category) &&
        !chosenSentenceKeys.has(key)
      );
    })
  );

  const additionalSentences = [];
  priorityPool.forEach(sentence => {
    if (additionalSentences.length >= 20) return;
    const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
    if (chosenSentenceKeys.has(key)) return;
    chosenSentenceKeys.add(key);
    additionalSentences.push(sentence);
  });

  if (additionalSentences.length < 20) {
    const fallbackPool = shuffleArray(
      eligibleSentences.filter(sentence => {
        const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
        return !chosenSentenceKeys.has(key);
      })
    );

    fallbackPool.forEach(sentence => {
      if (additionalSentences.length >= 20) return;
      const key = `${sentence.category}|${sentence.italian}|${sentence.english}`;
      if (chosenSentenceKeys.has(key)) return;
      chosenSentenceKeys.add(key);
      additionalSentences.push(sentence);
    });
  }

  const selectedSentences = shuffleArray([
    ...chosenSentences,
    ...additionalSentences,
  ]).slice(0, 44);

  // B2 is even more production-heavy: 28 Write + 10 Build + 6 Listening.
  // Important grammar, register and synthesis lessons are guaranteed a Write item first.
  const forcedWriteUsed = new Set();
  const assignedTypes = new Array(selectedSentences.length).fill(null);
  let forcedWriteCount = 0;

  selectedSentences.forEach((sentence, index) => {
    if (
      B2_ASSESSMENT_FORCED_WRITE_SECTIONS.includes(sentence.category) &&
      !forcedWriteUsed.has(sentence.category)
    ) {
      assignedTypes[index] = 'write';
      forcedWriteUsed.add(sentence.category);
      forcedWriteCount += 1;
    }
  });

  const remainingWriteCount = Math.max(28 - forcedWriteCount, 0);
  const remainingTypePool = shuffleArray([
    ...Array(remainingWriteCount).fill('write'),
    ...Array(10).fill('build'),
    ...Array(6).fill('listening'),
  ]);
  let remainingTypeIndex = 0;

  assignedTypes.forEach((type, index) => {
    if (type) return;
    assignedTypes[index] = remainingTypePool[remainingTypeIndex] || 'write';
    remainingTypeIndex += 1;
  });

  const b2TokenPool = [
    ...new Set(
      eligibleWords.flatMap(word =>
        word.italian
          .replace(/[.!?,;:]/g, '')
          .toLowerCase()
          .split(/\s+/)
          .filter(token => token && token !== '/')
      )
    ),
  ];

  const sentenceQuestions = selectedSentences.map((sentence, index) => {
    const type = assignedTypes[index];
    const collection = sectionToCollection[sentence.category];
    const acceptedItalian = uniqueBy(
      eligibleSentences.filter(
        candidate =>
          candidate.category === sentence.category &&
          candidate.english.trim().toLowerCase() ===
            sentence.english.trim().toLowerCase()
      ),
      candidate => candidate.italian.trim().toLowerCase()
    ).map(candidate => candidate.italian);

    const base = {
      id: `b2-sentence-${sentence.category}-${index}-${Math.random()}`,
      type,
      category: sentence.category,
      collection,
      english: sentence.english,
      italian: sentence.italian,
      acceptedItalian:
        acceptedItalian.length > 0 ? acceptedItalian : [sentence.italian],
    };

    if (type === 'build') {
      const targetTokens = sentence.italian
        .replace(/[.!?,;:]/g, '')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);

      const distractors = shuffleArray(
        b2TokenPool.filter(token => !targetTokens.includes(token))
      ).slice(0, 2);

      return {
        ...base,
        tiles: shuffleArray([...targetTokens, ...distractors]),
      };
    }

    if (type === 'listening') {
      const sameCategory = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.category === sentence.category &&
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );
      const sameCollection = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.category !== sentence.category &&
            sectionToCollection[candidate.category] === collection &&
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );
      const globalPool = shuffleArray(
        eligibleSentences.filter(
          candidate =>
            candidate.english.trim().toLowerCase() !==
              sentence.english.trim().toLowerCase()
        )
      );

      const distractors = uniqueBy(
        [...sameCategory, ...sameCollection, ...globalPool],
        candidate => candidate.english.trim().toLowerCase()
      );

      return {
        ...base,
        choices: shuffleArray([
          sentence.english,
          ...distractors.slice(0, 3).map(candidate => candidate.english),
        ]),
      };
    }

    return base;
  });

  return shuffleArray([...vocabularyQuestions, ...sentenceQuestions]).slice(
    0,
    B2_ASSESSMENT_TOTAL
  );
};

function useExpoCoinTexture(assetModule) {
  const [texture, setTexture] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let createdTexture = null;

    const loadTexture = async () => {
      try {
        const asset = Asset.fromModule(assetModule);
        await asset.downloadAsync();
        const uri = asset.localUri || asset.uri;
        if (!uri) throw new Error('Texture asset did not resolve to a local URI.');

        const size = await new Promise((resolve, reject) => {
          Image.getSize(
            uri,
            (width, height) => resolve({ width, height }),
            reject
          );
        });

        createdTexture = new THREE.Texture();
        // Match React Three Fiber's React Native texture bridge: expo-gl can
        // upload a local file when it is presented as a DataTexture payload.
        createdTexture.image = {
          data: { localUri: uri },
          width: size.width,
          height: size.height,
        };
        createdTexture.flipY = true;
        createdTexture.colorSpace = THREE.SRGBColorSpace;
        createdTexture.needsUpdate = true;
        createdTexture.isDataTexture = true;

        if (!cancelled) setTexture(createdTexture);
      } catch (error) {
        console.warn('Unable to load streak coin texture:', error);
      }
    };

    loadTexture();

    return () => {
      cancelled = true;
      createdTexture?.dispose?.();
    };
  }, [assetModule]);

  return texture;
}

function StreakCoin3DModel({ uri, rotationRef, textures }) {
  const gltf = useLoader(GLTFLoader, uri);
  const groupRef = useRef(null);
  const frontTexture = useExpoCoinTexture(textures.front);
  const backTexture = useExpoCoinTexture(textures.back);
  const sideTexture = useExpoCoinTexture(textures.side);

  useEffect(() => {
    if (!frontTexture || !backTexture || !sideTexture) return;

    gltf.scene.traverse((child) => {
      if (!child?.isMesh || !child.material) return;

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((material) => {
        const materialName = String(material?.name || '').toLowerCase();

        if (materialName.startsWith('front')) {
          material.map = frontTexture;
        } else if (materialName.startsWith('back')) {
          material.map = backTexture;
        } else if (materialName.startsWith('side')) {
          material.map = sideTexture;
        } else {
          return;
        }

        material.color?.set?.(0xffffff);
        material.needsUpdate = true;
      });
    });
  }, [gltf, frontTexture, backTexture, sideTexture]);

  useFrame(() => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = (rotationRef.current * Math.PI) / 180;
  });

  return (
    <group ref={groupRef}>
      <primitive object={gltf.scene} dispose={null} />
    </group>
  );
}


function LevelBadgeWithFinito({
  level,
  complete,
  backgroundColor = '#274B3A',
  animationKey = 0,
}) {
  const stampScale = useRef(new Animated.Value(1)).current;
  const stampTranslateY = useRef(new Animated.Value(0)).current;
  const stampOpacity = useRef(new Animated.Value(complete ? 1 : 0)).current;
  const lastAnimationKeyRef = useRef(animationKey);

  useEffect(() => {
    if (!complete) {
      lastAnimationKeyRef.current = animationKey;
      stampScale.setValue(1);
      stampTranslateY.setValue(0);
      stampOpacity.setValue(0);
      return;
    }

    // A completed stamp stays still when the dashboard mounts or when unrelated
    // controls are tapped. It only moves when this level's own animation key changes.
    if (animationKey === lastAnimationKeyRef.current) {
      stampScale.setValue(1);
      stampTranslateY.setValue(0);
      stampOpacity.setValue(1);
      return;
    }

    lastAnimationKeyRef.current = animationKey;
    stampScale.stopAnimation();
    stampTranslateY.stopAnimation();
    stampOpacity.stopAnimation();

    stampScale.setValue(0.82);
    stampTranslateY.setValue(-12);
    stampOpacity.setValue(0);

    Animated.sequence([
      Animated.parallel([
        Animated.timing(stampOpacity, {
          toValue: 1,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.timing(stampTranslateY, {
          toValue: 6,
          duration: 110,
          useNativeDriver: true,
        }),
      ]),
      Animated.spring(stampScale, {
        toValue: 1.06,
        friction: 6,
        tension: 150,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.spring(stampScale, {
          toValue: 1,
          friction: 8,
          tension: 120,
          useNativeDriver: true,
        }),
        Animated.timing(stampTranslateY, {
          toValue: 0,
          duration: 130,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [animationKey, complete, stampOpacity, stampScale, stampTranslateY]);

  return (
    <View style={styles.levelBadgeWrap}>
      <View style={[styles.levelBadge, { backgroundColor }]}>
        <Text style={styles.levelBadgeText}>{level}</Text>
      </View>
      {complete ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.finitoStampWrap,
            {
              opacity: stampOpacity,
              transform: [
                { translateY: stampTranslateY },
                { scale: stampScale },
                { rotate: '-10deg' },
              ],
            },
          ]}
        >
          <Image source={APP_FINITO} style={styles.finitoStampImage} resizeMode="contain" />
        </Animated.View>
      ) : null}
    </View>
  );
}

export default function App() {
  let [fontsLoaded] = useFonts({
    PlayfairDisplay_400Regular,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_400Regular_Italic,
    Lato_400Regular,
    Lato_700Bold,
  });

  const [currentScreen, setCurrentScreen] = useState('auth');

  const confirmExitLesson = () => {
    Alert.alert(
      'Exit lesson?',
      'Your progress in this lesson will be lost. Are you sure you want to exit?',
      [
        { text: 'Keep learning', style: 'cancel' },
        {
          text: 'Exit lesson',
          style: 'destructive',
          onPress: () => setCurrentScreen('dashboard'),
        },
      ],
      { cancelable: true }
    );
  };

  const [authMode, setAuthMode] = useState('login'); 
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [practiceMode, setPracticeMode] = useState(null);
  const [mistakeReviewFocus, setMistakeReviewFocus] = useState(null);
  const [selectedMasteryModuleId, setSelectedMasteryModuleId] = useState(null);
  const [masteryChecks, setMasteryChecks] = useState({});
  const [selectedStreakCoin, setSelectedStreakCoin] = useState(null);
  const [streakCoinModelUri, setStreakCoinModelUri] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const resolveStreakCoinModel = async () => {
      if (!selectedStreakCoin?.model) {
        setStreakCoinModelUri(null);
        return;
      }

      try {
        const asset = Asset.fromModule(selectedStreakCoin.model);
        await asset.downloadAsync();
        if (!cancelled) {
          // GLTFLoader needs a URI string. Passing Metro's numeric require()
          // result directly causes `url.lastIndexOf is not a function`.
          setStreakCoinModelUri(asset.uri || asset.localUri);
        }
      } catch (error) {
        console.warn('Unable to resolve streak coin GLB asset:', error);
        if (!cancelled) setStreakCoinModelUri(null);
      }
    };

    resolveStreakCoinModel();
    return () => {
      cancelled = true;
    };
  }, [selectedStreakCoin]);

  // Interactive two-sided streak coin. The coin body itself compresses toward
  // a deliberately non-zero edge width, so the profile stays attached to the
  // coin rather than relying on a separate fake rim element.
  const streakCoinRotation = useRef(new Animated.Value(0)).current;
  const streakCoinRotationValueRef = useRef(0);
  const streakCoinDragStartRef = useRef(0);
  const streakCoinEdgeHapticRef = useRef(false);

  const snapStreakCoinRotation = () => {
    const rawTarget = Math.round(streakCoinRotationValueRef.current / 180) * 180;

    Animated.spring(streakCoinRotation, {
      toValue: rawTarget,
      friction: 8,
      tension: 75,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;

      // Keep the stored angle small after each snap while preserving which
      // face is showing. This lets the next drag rotate either direction.
      const halfTurns = Math.round(rawTarget / 180);
      const normalized = Math.abs(halfTurns % 2) === 0
        ? 0
        : rawTarget < 0
          ? -180
          : 180;

      streakCoinRotationValueRef.current = normalized;
      streakCoinRotation.setValue(normalized);
    });

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const streakCoinPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 3,
      onPanResponderGrant: () => {
        streakCoinDragStartRef.current = streakCoinRotationValueRef.current;
        streakCoinEdgeHapticRef.current = false;
      },
      onPanResponderMove: (_, gestureState) => {
        const previous = streakCoinRotationValueRef.current;
        // Positive and negative drag distances are both valid from either face.
        // There is deliberately no clamp at 0 or 180 degrees.
        const next = streakCoinDragStartRef.current + gestureState.dx * 0.9;

        // Coin edges occur at 90 + 180n degrees. Detect crossing any of them,
        // regardless of whether the user drags left or right.
        const previousEdgeBand = Math.floor((previous + 90) / 180);
        const nextEdgeBand = Math.floor((next + 90) / 180);
        const crossedEdge = previousEdgeBand !== nextEdgeBand;

        if (crossedEdge && !streakCoinEdgeHapticRef.current) {
          streakCoinEdgeHapticRef.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }

        const nearestEdge = Math.round((next - 90) / 180) * 180 + 90;
        if (Math.abs(next - nearestEdge) > 18) {
          streakCoinEdgeHapticRef.current = false;
        }

        streakCoinRotationValueRef.current = next;
        streakCoinRotation.setValue(next);
      },
      onPanResponderRelease: snapStreakCoinRotation,
      onPanResponderTerminate: snapStreakCoinRotation,
    })
  ).current;

  useEffect(() => {
    const listenerId = streakCoinRotation.addListener(({ value }) => {
      streakCoinRotationValueRef.current = value;
    });
    return () => streakCoinRotation.removeListener(listenerId);
  }, [streakCoinRotation]);

  const [wordIndex, setWordIndex] = useState(0);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [italianVoiceId, setItalianVoiceId] = useState(null);
  const speechTimerRef = useRef(null);
  const speechRequestIdRef = useRef(0);
  const [wordInput, setWordInput] = useState('');
  const [wordFeedback, setWordFeedback] = useState(null);
  const [completedModules, setCompletedModules] = useState([]);
  const [showA1Completion, setShowA1Completion] = useState(false);
  const [a1CompletionAwarded, setA1CompletionAwarded] = useState(false);


  // A1 final assessment. The medal is intentionally separate from section completion.
  const [a1AssessmentQuestions, setA1AssessmentQuestions] = useState([]);
  const [a1AssessmentIndex, setA1AssessmentIndex] = useState(0);
  const [a1AssessmentCorrect, setA1AssessmentCorrect] = useState(0);
  const [a1AssessmentIncorrect, setA1AssessmentIncorrect] = useState(0);
  const [a1AssessmentBuildTiles, setA1AssessmentBuildTiles] = useState([]);
  const [a1AssessmentBuildAnswer, setA1AssessmentBuildAnswer] = useState([]);
  const [a1AssessmentInput, setA1AssessmentInput] = useState('');
  const [a1AssessmentInputSelection, setA1AssessmentInputSelection] = useState({ start: 0, end: 0 });
  const [a1AssessmentScore, setA1AssessmentScore] = useState(0);

  // A2 final assessment. Completing the 30 lessons unlocks the test; the A2
  // medal is awarded only after a passing attempt.
  const [showA2Completion, setShowA2Completion] = useState(false);
  const [a2CompletionAwarded, setA2CompletionAwarded] = useState(false);
  const [a2AssessmentQuestions, setA2AssessmentQuestions] = useState([]);
  const [a2AssessmentIndex, setA2AssessmentIndex] = useState(0);
  const [a2AssessmentCorrect, setA2AssessmentCorrect] = useState(0);
  const [a2AssessmentIncorrect, setA2AssessmentIncorrect] = useState(0);
  const [a2AssessmentBuildTiles, setA2AssessmentBuildTiles] = useState([]);
  const [a2AssessmentBuildAnswer, setA2AssessmentBuildAnswer] = useState([]);
  const [a2AssessmentInput, setA2AssessmentInput] = useState('');
  const [a2AssessmentInputSelection, setA2AssessmentInputSelection] = useState({ start: 0, end: 0 });
  const [a2AssessmentScore, setA2AssessmentScore] = useState(0);

  // B1 final assessment. All 35 lessons feed the test; the B1 medal is awarded
  // only after a passing cumulative attempt.
  const [showB1Completion, setShowB1Completion] = useState(false);
  const [b1CompletionAwarded, setB1CompletionAwarded] = useState(false);
  const [b1AssessmentQuestions, setB1AssessmentQuestions] = useState([]);
  const [b1AssessmentIndex, setB1AssessmentIndex] = useState(0);
  const [b1AssessmentCorrect, setB1AssessmentCorrect] = useState(0);
  const [b1AssessmentIncorrect, setB1AssessmentIncorrect] = useState(0);
  const [b1AssessmentBuildTiles, setB1AssessmentBuildTiles] = useState([]);
  const [b1AssessmentBuildAnswer, setB1AssessmentBuildAnswer] = useState([]);
  const [b1AssessmentInput, setB1AssessmentInput] = useState('');
  const [b1AssessmentInputSelection, setB1AssessmentInputSelection] = useState({ start: 0, end: 0 });
  const [b1AssessmentScore, setB1AssessmentScore] = useState(0);

  // B2 final assessment. All 30 B2 lessons feed the test; the B2 medal is
  // awarded only after a passing cumulative attempt.
  const [showB2Completion, setShowB2Completion] = useState(false);
  const [b2CompletionAwarded, setB2CompletionAwarded] = useState(false);
  const [b2AssessmentQuestions, setB2AssessmentQuestions] = useState([]);
  const [b2AssessmentIndex, setB2AssessmentIndex] = useState(0);
  const [b2AssessmentCorrect, setB2AssessmentCorrect] = useState(0);
  const [b2AssessmentIncorrect, setB2AssessmentIncorrect] = useState(0);
  const [b2AssessmentBuildTiles, setB2AssessmentBuildTiles] = useState([]);
  const [b2AssessmentBuildAnswer, setB2AssessmentBuildAnswer] = useState([]);
  const [b2AssessmentInput, setB2AssessmentInput] = useState('');
  const [b2AssessmentInputSelection, setB2AssessmentInputSelection] = useState({ start: 0, end: 0 });
  const [b2AssessmentScore, setB2AssessmentScore] = useState(0);
  
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [learnerName, setLearnerName] = useState('');
  
  const [learningTime, setLearningTime] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [lastStudyDate, setLastStudyDate] = useState(null);
  const [showDailyGoalPopup, setShowDailyGoalPopup] = useState(false);
  const dailyGoalNotifiedRef = useRef(false);
  const [progressHydrated, setProgressHydrated] = useState(false);
  const [reviewHistory, setReviewHistory] = useState({});
  const [reviewHistoryHydrated, setReviewHistoryHydrated] = useState(false);
  const reviewSaveChainRef = useRef(Promise.resolve());
  const lessonReviewMissesRef = useRef(new Set());

  const recordAdaptiveReviewResult = (activity, item, result, metadata = {}) => {
    if (!item) return;
    setReviewHistory(previous =>
      applyReviewResult(previous, activity, item, result, metadata)
    );
  };

  const recordLessonReviewResult = (activity, item, result, metadata = {}) => {
    if (!item) return;
    const key = reviewKeyForItem(activity, item);

    if (result === 'incorrect') {
      if (lessonReviewMissesRef.current.has(key)) return;
      lessonReviewMissesRef.current.add(key);
      recordAdaptiveReviewResult(activity, item, result, {
        ...metadata,
        source: 'lesson',
      });
      return;
    }

    // A later correct retry should not immediately erase the fact that the
    // learner missed this item during the current lesson. It stays scheduled
    // for a near-term review instead.
    if (lessonReviewMissesRef.current.has(key)) return;
    recordAdaptiveReviewResult(activity, item, result, {
      ...metadata,
      source: 'lesson',
    });
  };

  // Course progression. A1 is the only level available to a brand-new learner.
  // Practice A1 opens after the first A1 lesson; later practice levels follow
  // the same CEFR progression as the course itself.
  const practiceA1Unlocked = completedModules.includes('Everyday Essentials');
  const a2CourseUnlocked = a1CompletionAwarded;
  const b1CourseUnlocked = a2CompletionAwarded;
  const b2CourseUnlocked = b1CompletionAwarded;
  const practiceUnlockedLevels = [
    ...(practiceA1Unlocked ? ['A1'] : []),
    ...(a2CourseUnlocked ? ['A2'] : []),
    ...(b1CourseUnlocked ? ['B1'] : []),
    ...(b2CourseUnlocked ? ['B2'] : []),
  ];
  const practiceMistakeCount = Object.values(reviewHistory || {}).filter(
    record =>
      Number(record?.incorrectCount || 0) > 0 &&
      (record?.lastResult === 'incorrect' || Number(record?.correctStreak || 0) < 3)
  ).length;
  const masterySummary = useMemo(
    () =>
      calculateMasterySummary({
        completedModules,
        masteryChecks,
      }),
    [completedModules, masteryChecks]
  );

  const startModuleMastery = moduleId => {
    if (!moduleId) return;
    setSelectedMasteryModuleId(moduleId);
    setMistakeReviewFocus(null);
    setPracticeMode('moduleMastery');
    setCurrentScreen('practice');
  };

  const recordModuleMasteryResult = (moduleId, result = {}) => {
    if (!moduleId) return;
    setMasteryChecks(previous => {
      const prior = previous?.[moduleId] || {};
      const score = Math.max(0, Math.min(100, Math.round(Number(result.score || 0))));
      const attempts = Math.max(0, Number(prior.attempts || 0)) + 1;
      const priorBest = Number.isFinite(prior.bestScore) ? Number(prior.bestScore) : 0;
      return {
        ...previous,
        [moduleId]: {
          ...prior,
          ...result,
          score,
          attempts,
          bestScore: Math.max(priorBest, score),
          lastTakenAt: result.lastTakenAt || new Date().toISOString(),
        },
      };
    });
  };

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
  const [builderMistakeHint, setBuilderMistakeHint] = useState(null);
  const [wordOrderHintLevel, setWordOrderHintLevel] = useState(0);

  // Grammar help is introduced once on first encounter, then stays available
  // on demand through a long press of the underlined/italicized token.
  const seenGrammarNotesRef = useRef(new Set());
  const grammarLongPressRef = useRef(false);
  const grammarCoachShownRef = useRef(false);
  const [showGrammarLongPressCoach, setShowGrammarLongPressCoach] = useState(false);

  const [writingIndex, setWritingIndex] = useState(0);
  const [inputSelection, setInputSelection] = useState({ start: 0, end: 0 });
  const [writingHint, setWritingHint] = useState(null);
  const [writingAttemptCount, setWritingAttemptCount] = useState(0);

  // Short-reading comprehension flow.
  const [readingQuestionIndex, setReadingQuestionIndex] = useState(0);
  const [readingSelectedIndex, setReadingSelectedIndex] = useState(null);
  const [readingScore, setReadingScore] = useState(0);
  const [readingShowStory, setReadingShowStory] = useState(false);

  // Keep course cards compact until the learner opens one.
  const [expandedCollection, setExpandedCollection] = useState(null);
  const [expandedLevel, setExpandedLevel] = useState(null);
  const [finitoAnimationKeys, setFinitoAnimationKeys] = useState({ A1: 0, A2: 0, B1: 0, B2: 0 });

  const toggleCourseLevel = (level, unlocked = true, complete = false) => {
    if (!unlocked) return;

    setExpandedLevel(prev => (prev === level ? null : level));

    if (complete) {
      setFinitoAnimationKeys(prev => ({
        ...prev,
        [level]: (prev[level] || 0) + 1,
      }));
    }
  };


  // Swipe animation for Study Mode cards
  const cardTranslateX = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const swipeHintX = useRef(new Animated.Value(0)).current;
  const grammarCoachOpacity = useRef(new Animated.Value(0.58)).current;
  const assessmentMedalMotion = useRef(new Animated.Value(0)).current;

  // Daily-goal Bravo uses a vertical pop/bounce so it feels distinct from the medal shake.
  const dailyGoalPopScale = useRef(new Animated.Value(0.35)).current;
  const dailyGoalPopTranslateY = useRef(new Animated.Value(38)).current;
  const dailyGoalPopOpacity = useRef(new Animated.Value(0)).current;

  // Streak celebration. Earning the day can happen while the learner is inside
  // a lesson, but the animation is deliberately deferred until the dashboard is
  // actually visible again.
  const streakNumberScale = useSharedValue(1);
  const streakLaurelReveal = useSharedValue(1);
  const streakLaurelOpacity = useSharedValue(1);
  const streakCelebrationPendingRef = useRef(false);

  // Reanimated values for collection-badge celebrations.
  const badgeScale = useSharedValue(0.78);
  const badgeOpacity = useSharedValue(0);
  const badgeTranslateY = useSharedValue(12);
  const badgeTranslateX = useSharedValue(0);
  const badgeRotation = useSharedValue(0);
  const badgeTextOpacity = useSharedValue(0);
  const badgeTextTranslateY = useSharedValue(8);

  // Larger animation values used only when the entire A1 course is completed.
  const a1BadgeScale = useSharedValue(0.46);
  const a1BadgeOpacity = useSharedValue(0);
  const a1BadgeTranslateY = useSharedValue(28);
  const a1BadgeTranslateX = useSharedValue(0);
  const a1BadgeRotation = useSharedValue(0);
  const a1TextOpacity = useSharedValue(0);
  const a1TextTranslateY = useSharedValue(14);
  const a1SummaryOpacity = useSharedValue(0);
  const a1ButtonOpacity = useSharedValue(0);

  const badgeCelebratedRef = useRef(false);

  const streakNumberAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: streakNumberScale.value }],
  }));

  const streakLaurelRevealAnimatedStyle = useAnimatedStyle(() => ({
    height: 54 * streakLaurelReveal.value,
    opacity: streakLaurelOpacity.value,
    transform: [{ translateY: (1 - streakLaurelReveal.value) * 8 }],
  }));

  const badgeImageAnimatedStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [
      { translateY: badgeTranslateY.value },
      { translateX: badgeTranslateX.value },
      { scale: badgeScale.value },
      { rotate: `${badgeRotation.value}deg` },
    ],
  }));


  const badgeTextAnimatedStyle = useAnimatedStyle(() => ({
    opacity: badgeTextOpacity.value,
    transform: [{ translateY: badgeTextTranslateY.value }],
  }));

  const a1BadgeAnimatedStyle = useAnimatedStyle(() => ({
    opacity: a1BadgeOpacity.value,
    transform: [
      { translateY: a1BadgeTranslateY.value },
      { translateX: a1BadgeTranslateX.value },
      { scale: a1BadgeScale.value },
      { rotate: `${a1BadgeRotation.value}deg` },
    ],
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

  // Assessment medal teaser: a slow, restrained float instead of the old dancing/rotation loop.
  const assessmentMedalTranslateY = assessmentMedalMotion.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, -4, 0],
  });
  const assessmentMedalScale = assessmentMedalMotion.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.025, 1],
  });

  const inputRef = useRef(null);
  const wordInputRef = useRef(null);
  const a1AssessmentInputRef = useRef(null);
  const a2AssessmentInputRef = useRef(null);
  const b1AssessmentInputRef = useRef(null);
  const b2AssessmentInputRef = useRef(null);

  useEffect(() => {
    let targetRef = null;

    if (currentScreen === 'sentenceWriting') {
      targetRef = inputRef;
    } else if (
      currentScreen === 'a1Assessment' &&
      a1AssessmentQuestions[a1AssessmentIndex]?.type === 'write'
    ) {
      targetRef = a1AssessmentInputRef;
    } else if (
      currentScreen === 'a2Assessment' &&
      a2AssessmentQuestions[a2AssessmentIndex]?.type === 'write'
    ) {
      targetRef = a2AssessmentInputRef;
    } else if (
      currentScreen === 'b1Assessment' &&
      b1AssessmentQuestions[b1AssessmentIndex]?.type === 'write'
    ) {
      targetRef = b1AssessmentInputRef;
    } else if (
      currentScreen === 'b2Assessment' &&
      b2AssessmentQuestions[b2AssessmentIndex]?.type === 'write'
    ) {
      targetRef = b2AssessmentInputRef;
    }

    if (!targetRef) return undefined;

    const timer = setTimeout(() => {
      targetRef.current?.focus();
    }, 180);

    return () => clearTimeout(timer);
  }, [
    currentScreen,
    writingIndex,
    a1AssessmentIndex,
    a2AssessmentIndex,
    b1AssessmentIndex,
    b2AssessmentIndex,
    a1AssessmentQuestions,
    a2AssessmentQuestions,
    b1AssessmentQuestions,
    b2AssessmentQuestions,
  ]);

  const getSentenceInsight = (italian = '') => {
    const normalized = italian
      .trim()
      .toLowerCase()
      .replace(/[.!?,;:]/g, '');

    if (/\bsono\s+(andato|arrivato|partito|tornato|entrato|uscito|stato)\b/.test(normalized)) {
      return 'This passato prossimo uses essere. With essere, the participle agrees with the speaker: -o for a male speaker and -a for a female speaker.';
    }

    if (/\bsei\s+(mai\s+)?(andato|stato)\b/.test(normalized)) {
      return 'Sei is the tu form of essere. It forms past questions with verbs such as andare and essere: sei andato/a? · sei stato/a?';
    }

    if (/\bhai\s+(mai\s+)?(fatto|visto|mangiato|bevuto|comprato|parlato)\b/.test(normalized)) {
      return 'Hai is the tu form of avere. Italian asks about a completed action directly with hai + past participle — there is no separate word for English “did.”';
    }

    if (/\b(non\s+)?(ho|sono)\s+(mai|già|ancora)\b/.test(normalized) || /\b(hai|sei)\s+mai\b/.test(normalized)) {
      return 'Words such as mai, già and ancora normally sit close to the helper verb: hai mai visto · ho già visto · non ho ancora mangiato.';
    }

    if (normalized.includes('prima ') && normalized.includes(' poi ')) {
      return 'Prima sets up the first event and poi moves the story to the next one. This is a simple, natural way to narrate past events.';
    }

    if (normalized.includes(' quindi ')) {
      return 'Quindi introduces a result: one thing happened, so another action followed.';
    }

    if (normalized.includes(' perché ')) {
      return 'Perché links an action to its reason: “because.”';
    }

    if (/\bho\s+(fatto|visto|mangiato|bevuto|lavorato|studiato|comprato|parlato|avuto)\b/.test(normalized)) {
      return 'This is the passato prossimo with avere: ho + past participle. It describes a completed past action, for example ho lavorato = “I worked.”';
    }

    if (normalized === 'ho bisogno di un ombrello') {
      return 'Ho bisogno di is the fixed expression for “I need.” Ombrello is masculine, so “an umbrella” is un ombrello.';
    }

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
      return 'Fa caldo is the standard weather expression for “it’s hot.” A time word is flexible: oggi fa caldo and fa caldo oggi are both correct.';
    }

    if (normalized.includes('fa freddo')) {
      return 'Fa freddo is the standard weather expression for “it’s cold.” A time word is flexible: oggi fa freddo and fa freddo oggi are both correct.';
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


  // Adaptive review history is stored separately from course completion so it
  // can evolve without risking badges, lesson completion, or streak data.
  useEffect(() => {
    let cancelled = false;

    const hydrateReview = async () => {
      const storedReviewHistory = await loadReviewHistory();
      if (cancelled) return;
      setReviewHistory(previous => ({
        ...storedReviewHistory,
        ...previous,
      }));
      setReviewHistoryHydrated(true);
    };

    hydrateReview();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!reviewHistoryHydrated) return;

    // Serialize writes so a rapid sequence of answers cannot let an older
    // AsyncStorage write finish after a newer one and overwrite it.
    reviewSaveChainRef.current = reviewSaveChainRef.current
      .catch(() => {})
      .then(() => persistReviewHistory(reviewHistory));
  }, [reviewHistory, reviewHistoryHydrated]);

  useEffect(() => {
    if (currentScreen === 'learnWords') {
      lessonReviewMissesRef.current = new Set();
    }
  }, [currentScreen, selectedCategory]);

  // Load durable learning progress from the device before showing the app.
  useEffect(() => {
    let cancelled = false;

    const hydrateProgress = async () => {
      try {
        const stored = await AsyncStorage.getItem(APP_PROGRESS_STORAGE_KEY);
        if (!stored || cancelled) return;

        const saved = JSON.parse(stored);
        if (Array.isArray(saved.completedModules)) {
          setCompletedModules(saved.completedModules);
        }
        if (saved.masteryChecks && typeof saved.masteryChecks === 'object' && !Array.isArray(saved.masteryChecks)) {
          setMasteryChecks(saved.masteryChecks);
        }

        setA1CompletionAwarded(Boolean(saved.a1CompletionAwarded));
        setA2CompletionAwarded(Boolean(saved.a2CompletionAwarded));
        setB1CompletionAwarded(Boolean(saved.b1CompletionAwarded));
        setB2CompletionAwarded(Boolean(saved.b2CompletionAwarded));

        const todayForStreak = getLocalDateKey();
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterdayForStreak = getLocalDateKey(yesterdayDate);
        const savedLastStudyDate = typeof saved.lastStudyDate === 'string' ? saved.lastStudyDate : null;
        const savedStreakDays = Number.isFinite(saved.streakDays) ? Math.max(0, saved.streakDays) : 0;
        const streakStillAlive =
          savedLastStudyDate === todayForStreak || savedLastStudyDate === yesterdayForStreak;

        setLastStudyDate(savedLastStudyDate);
        setStreakDays(streakStillAlive ? savedStreakDays : 0);

        if (typeof saved.learnerName === 'string') {
          setLearnerName(saved.learnerName);
        }

        const today = getLocalDateKey();
        const restoredLearningTime =
          saved.dailyLearningDate === today && Number.isFinite(saved.dailyLearningTime)
            ? Math.max(0, Math.min(saved.dailyLearningTime, DAILY_GOAL_SECONDS))
            : 0;

        setLearningTime(restoredLearningTime);
        if (restoredLearningTime >= DAILY_GOAL_SECONDS) {
          dailyGoalNotifiedRef.current = true;
        }

        if (saved.hasEnteredApp) {
          setCurrentScreen('dashboard');
        }
      } catch (error) {
        console.warn('Unable to restore local learning progress:', error);
      } finally {
        if (!cancelled) setProgressHydrated(true);
      }
    };

    hydrateProgress();
    return () => {
      cancelled = true;
    };
  }, []);

  // Save durable progress immediately when a meaningful milestone changes.
  // The current in-progress exercise is intentionally session-only; completed
  // lessons and earned level completions survive app restarts and offline use.
  useEffect(() => {
    if (!progressHydrated) return;

    const saveProgress = async () => {
      try {
        const payload = {
          completedModules,
          masteryChecks,
          a1CompletionAwarded,
          a2CompletionAwarded,
          b1CompletionAwarded,
          b2CompletionAwarded,
          learnerName,
          streakDays,
          lastStudyDate,
          hasEnteredApp: currentScreen !== 'auth' && currentScreen !== 'loginCard',
          dailyLearningDate: getLocalDateKey(),
          dailyLearningTime: learningTime,
        };

        await AsyncStorage.setItem(APP_PROGRESS_STORAGE_KEY, JSON.stringify(payload));
      } catch (error) {
        console.warn('Unable to save local learning progress:', error);
      }
    };

    saveProgress();
  }, [
    progressHydrated,
    completedModules,
    masteryChecks,
    a1CompletionAwarded,
    a2CompletionAwarded,
    b1CompletionAwarded,
    b2CompletionAwarded,
    learnerName,
    streakDays,
    lastStudyDate,
    currentScreen,
  ]);

  // Count a streak day only after the learner has actually spent time on a
  // learning screen. Consecutive local calendar days extend the streak; a gap
  // starts a new streak at one. The streak is earned immediately, but its
  // celebration waits until the learner returns to the main dashboard.
  useEffect(() => {
    if (!progressHydrated || learningTime <= 0) return;

    const today = getLocalDateKey();
    if (lastStudyDate === today) return;

    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = getLocalDateKey(yesterdayDate);

    streakCelebrationPendingRef.current = true;
    setStreakDays(previous => (lastStudyDate === yesterday ? Math.max(previous, 0) + 1 : 1));
    setLastStudyDate(today);
  }, [progressHydrated, learningTime, lastStudyDate]);

  useEffect(() => {
    if (currentScreen !== 'dashboard' || !streakCelebrationPendingRef.current) return;

    streakCelebrationPendingRef.current = false;

    // Reset only when the dashboard is visible, so none of the animation is
    // spent while the learner is still inside a lesson.
    streakLaurelReveal.value = 0;
    streakLaurelOpacity.value = 0;
    streakNumberScale.value = 1;

    streakNumberScale.value = withSequence(
      withSpring(1.58, {
        damping: 10,
        stiffness: 180,
        mass: 0.72,
        reduceMotion: ReduceMotion.System,
      }),
      withDelay(
        120,
        withSpring(1, {
          damping: 13,
          stiffness: 170,
          mass: 0.8,
          reduceMotion: ReduceMotion.System,
        }),
        ReduceMotion.System
      )
    );

    streakLaurelReveal.value = withDelay(
      180,
      withTiming(1, {
        duration: 720,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );

    streakLaurelOpacity.value = withDelay(
      180,
      withTiming(1, {
        duration: 520,
        easing: Easing.out(Easing.quad),
        reduceMotion: ReduceMotion.System,
      }),
      ReduceMotion.System
    );
  }, [
    currentScreen,
    streakDays,
    streakLaurelReveal,
    streakLaurelOpacity,
    streakNumberScale,
  ]);

  // While the learner stays on one screen for a long time, checkpoint today's
  // study timer once a minute so the daily goal also survives an app restart.
  useEffect(() => {
    if (!progressHydrated || learningTime <= 0) return;
    if (learningTime % 60 !== 0 && learningTime !== DAILY_GOAL_SECONDS) return;

    const saveDailyTime = async () => {
      try {
        const stored = await AsyncStorage.getItem(APP_PROGRESS_STORAGE_KEY);
        const saved = stored ? JSON.parse(stored) : {};
        saved.dailyLearningDate = getLocalDateKey();
        saved.dailyLearningTime = learningTime;
        await AsyncStorage.setItem(APP_PROGRESS_STORAGE_KEY, JSON.stringify(saved));
      } catch (error) {
        console.warn('Unable to save daily study time:', error);
      }
    };

    saveDailyTime();
  }, [progressHydrated, learningTime]);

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
      'readingStory',
      'readingComprehension',
      'practice',
    ];

    if (learningScreens.includes(currentScreen) && learningTime < DAILY_GOAL_SECONDS) {
      timer = setInterval(() => {
        setLearningTime(prev => {
          if (prev >= DAILY_GOAL_SECONDS) {
            clearInterval(timer);
            return DAILY_GOAL_SECONDS;
          }

          const next = Math.min(prev + 1, DAILY_GOAL_SECONDS);
          if (next >= DAILY_GOAL_SECONDS) {
            clearInterval(timer);
          }
          return next;
        });
      }, 1000);
    }

    return () => clearInterval(timer);
  }, [currentScreen, learningTime >= DAILY_GOAL_SECONDS]);

  useEffect(() => {
    if (learningTime < DAILY_GOAL_SECONDS || dailyGoalNotifiedRef.current) return;

    // The daily-goal celebration is intentionally immediate: show it on whichever
    // learning screen reaches the goal. Only the streak celebration waits for
    // the learner to return to the dashboard.
    dailyGoalNotifiedRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setShowDailyGoalPopup(true);
  }, [learningTime]);

  useEffect(() => {
    let bravoAnimation;

    if (showDailyGoalPopup) {
      dailyGoalPopScale.setValue(0.35);
      dailyGoalPopTranslateY.setValue(38);
      dailyGoalPopOpacity.setValue(0);

      bravoAnimation = Animated.sequence([
        Animated.parallel([
          Animated.timing(dailyGoalPopOpacity, {
            toValue: 1,
            duration: 150,
            useNativeDriver: true,
          }),
          Animated.spring(dailyGoalPopScale, {
            toValue: 1.08,
            damping: 8,
            stiffness: 190,
            mass: 0.72,
            useNativeDriver: true,
          }),
          Animated.spring(dailyGoalPopTranslateY, {
            toValue: -10,
            damping: 8,
            stiffness: 185,
            mass: 0.72,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.spring(dailyGoalPopScale, {
            toValue: 0.96,
            damping: 10,
            stiffness: 220,
            mass: 0.62,
            useNativeDriver: true,
          }),
          Animated.spring(dailyGoalPopTranslateY, {
            toValue: 4,
            damping: 10,
            stiffness: 220,
            mass: 0.62,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.spring(dailyGoalPopScale, {
            toValue: 1,
            damping: 11,
            stiffness: 210,
            mass: 0.58,
            useNativeDriver: true,
          }),
          Animated.spring(dailyGoalPopTranslateY, {
            toValue: 0,
            damping: 11,
            stiffness: 210,
            mass: 0.58,
            useNativeDriver: true,
          }),
        ]),
      ]);

      bravoAnimation.start();
    } else {
      dailyGoalPopScale.stopAnimation();
      dailyGoalPopTranslateY.stopAnimation();
      dailyGoalPopOpacity.stopAnimation();
    }

    return () => {
      bravoAnimation?.stop();
    };
  }, [
    showDailyGoalPopup,
    dailyGoalPopScale,
    dailyGoalPopTranslateY,
    dailyGoalPopOpacity,
  ]);

  useEffect(() => {
    let medalLoop;

    if (
      currentScreen === 'a1AssessmentIntro' ||
      currentScreen === 'a2AssessmentIntro' ||
      currentScreen === 'b1AssessmentIntro' ||
      currentScreen === 'b2AssessmentIntro'
    ) {
      assessmentMedalMotion.setValue(0);
      medalLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(assessmentMedalMotion, {
            toValue: 1,
            duration: 2200,
            useNativeDriver: true,
          }),
          Animated.delay(650),
        ])
      );
      medalLoop.start();
    } else {
      assessmentMedalMotion.stopAnimation();
      assessmentMedalMotion.setValue(0);
    }

    return () => {
      medalLoop?.stop();
    };
  }, [currentScreen, assessmentMedalMotion]);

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

    const a2PastExperienceSections = [
      'Yesterday & Recent Events',
      'Going Places',
      'Asking About the Past',
      'Life Experiences',
      'Telling What Happened',
    ];

    const earnedPastExperiencesBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Telling What Happened' &&
      a2PastExperienceSections.every(section => completedModules.includes(section));

    const earnedOpinionsInteractionBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Explaining Choices' &&
      A2_ASSESSMENT_COLLECTIONS['Opinions & Interaction'].every(section =>
        completedModules.includes(section)
      );

    const earnedFutureArrangementsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Predictions & Possibilities' &&
      A2_ASSESSMENT_COLLECTIONS['Future & Arrangements'].every(section =>
        completedModules.includes(section)
      );

    const earnedPastHabitsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Background vs Completed Events' &&
      A2_ASSESSMENT_COLLECTIONS['Past Habits & Background'].every(section =>
        completedModules.includes(section)
      );

    const earnedEverydayProblemsSolutionsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Asking for Help & Solutions' &&
      A2_ASSESSMENT_COLLECTIONS['Everyday Problems & Solutions'].every(section =>
        completedModules.includes(section)
      );

    const earnedTravelStoriesBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'My A2 Story' &&
      A2_ASSESSMENT_COLLECTIONS['Travel, Stories & Life Events'].every(section =>
        completedModules.includes(section)
      );

    const earnedB1OpinionsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Discussing a Topic' &&
      B1_OPINIONS_REASONS_SECTIONS.every(section => completedModules.includes(section));

    const earnedB1StorytellingBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Telling the Whole Story' &&
      B1_EXPERIENCES_STORYTELLING_SECTIONS.every(section => completedModules.includes(section));

    const earnedB1WorkStudyBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Explaining Work & Study' &&
      B1_WORK_STUDY_SECTIONS.every(section => completedModules.includes(section));

    const earnedB1TravelSituationsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Handling the Situation' &&
      B1_TRAVEL_SITUATIONS_SECTIONS.every(section => completedModules.includes(section));

    const earnedB1RelationshipsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Relationships in Real Life' &&
      B1_RELATIONSHIPS_SOCIAL_LIFE_SECTIONS.every(section => completedModules.includes(section));

    const earnedB1ProblemsBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Looking Back on Choices' &&
      B1_PROBLEMS_ADVICE_DECISIONS_SECTIONS.every(section => completedModules.includes(section));

    const earnedB1MediaBadge =
      currentScreen === 'sectionComplete' &&
      selectedCategory === 'Discussing Culture & Society' &&
      B1_MEDIA_CULTURE_SOCIETY_SECTIONS.every(section => completedModules.includes(section));

    const badgeEarned =
      earnedPastExperiencesBadge ||
      earnedOpinionsInteractionBadge ||
      earnedFutureArrangementsBadge ||
      earnedPastHabitsBadge ||
      earnedEverydayProblemsSolutionsBadge ||
      earnedTravelStoriesBadge ||
      earnedB1OpinionsBadge ||
      earnedB1StorytellingBadge ||
      earnedB1WorkStudyBadge ||
      earnedB1TravelSituationsBadge ||
      earnedB1RelationshipsBadge ||
      earnedB1ProblemsBadge ||
      earnedB1MediaBadge ||
      earnedEssentialsBadge ||
      earnedDailyLifeBadge ||
      earnedPeopleDescriptionsBadge ||
      earnedGettingAroundBadge ||
      earnedShoppingServicesBadge ||
      earnedPlansCommunicationBadge;

    if (currentScreen !== 'sectionComplete' || badgeCelebratedRef.current) return;
    if (!showA1Completion && !showA2Completion && !showB1Completion && !showB2Completion && !badgeEarned) return;

    badgeCelebratedRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Give the new screen and badge image a moment to render before the
    // animation starts. This is especially useful in Expo Go / slower reloads.
    const celebrationStartDelay = 700;

    if (showA1Completion || showA2Completion || showB1Completion || showB2Completion) {
      // Full CEFR-level completion: intentionally larger and more ceremonial.
      a1BadgeScale.value = 0.46;
      a1BadgeOpacity.value = 0;
      a1BadgeTranslateY.value = 28;
      a1BadgeTranslateX.value = 0;
      a1BadgeRotation.value = 0;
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

      // A quick celebratory shake after the medal lands. No decorative circle behind it.
      a1BadgeTranslateX.value = withDelay(
        celebrationStartDelay + 250,
        withSequence(
          withTiming(-7, { duration: 55, reduceMotion: ReduceMotion.System }),
          withTiming(7, { duration: 70, reduceMotion: ReduceMotion.System }),
          withTiming(-5, { duration: 65, reduceMotion: ReduceMotion.System }),
          withTiming(5, { duration: 65, reduceMotion: ReduceMotion.System }),
          withTiming(-2, { duration: 55, reduceMotion: ReduceMotion.System }),
          withTiming(2, { duration: 55, reduceMotion: ReduceMotion.System }),
          withTiming(0, { duration: 55, reduceMotion: ReduceMotion.System })
        ),
        ReduceMotion.System
      );

      a1BadgeRotation.value = withDelay(
        celebrationStartDelay + 250,
        withSequence(
          withTiming(-2.4, { duration: 55, reduceMotion: ReduceMotion.System }),
          withTiming(2.4, { duration: 70, reduceMotion: ReduceMotion.System }),
          withTiming(-1.6, { duration: 65, reduceMotion: ReduceMotion.System }),
          withTiming(1.6, { duration: 65, reduceMotion: ReduceMotion.System }),
          withTiming(0, { duration: 110, reduceMotion: ReduceMotion.System })
        ),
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
    badgeTranslateX.value = 0;
    badgeRotation.value = 0;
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

    // Small badge celebration: settle in, then give it a short shake.
    badgeTranslateX.value = withDelay(
      celebrationStartDelay + 180,
      withSequence(
        withTiming(-5, { duration: 50, reduceMotion: ReduceMotion.System }),
        withTiming(5, { duration: 65, reduceMotion: ReduceMotion.System }),
        withTiming(-3, { duration: 60, reduceMotion: ReduceMotion.System }),
        withTiming(3, { duration: 60, reduceMotion: ReduceMotion.System }),
        withTiming(0, { duration: 70, reduceMotion: ReduceMotion.System })
      ),
      ReduceMotion.System
    );

    badgeRotation.value = withDelay(
      celebrationStartDelay + 180,
      withSequence(
        withTiming(-2, { duration: 50, reduceMotion: ReduceMotion.System }),
        withTiming(2, { duration: 65, reduceMotion: ReduceMotion.System }),
        withTiming(-1.2, { duration: 60, reduceMotion: ReduceMotion.System }),
        withTiming(1.2, { duration: 60, reduceMotion: ReduceMotion.System }),
        withTiming(0, { duration: 70, reduceMotion: ReduceMotion.System })
      ),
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
  }, [currentScreen, selectedCategory, completedModules, showA1Completion, showA2Completion, showB1Completion, showB2Completion]);

  // Build stable multiple-choice options only when the question changes.
  useEffect(() => {
    if (currentScreen !== 'sectionComplete') {
      badgeCelebratedRef.current = false;
      setShowA1Completion(false);
      setShowA2Completion(false);
      setShowB1Completion(false);
      setShowB2Completion(false);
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

    // For first/second-person passato prossimo with essere, give the learner
    // both gender endings in Build. Either -o or -a is accepted when the
    // English prompt does not specify a person's gender.
    const pastGenderAlternatives = {
      andato: 'andata',
      arrivato: 'arrivata',
      partito: 'partita',
      tornato: 'tornata',
      entrato: 'entrata',
      uscito: 'uscita',
      stato: 'stata',
      libero: 'libera',
      occupato: 'occupata',
      solo: 'sola',
    };
    const promptAllowsSpeakerGender = /\b(i|you)\b/i.test(target.english || '');
    const genderOptionTiles = promptAllowsSpeakerGender
      ? tokens
          .map(token => pastGenderAlternatives[token])
          .filter(Boolean)
      : [];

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
    ].filter(word => !tokens.includes(word) && !genderOptionTiles.includes(word));

    const distractorCount = builderIndex < 2 ? 0 : builderIndex < 4 ? 1 : 2;
    const distractors = shuffleArray(vocabularyPool).slice(
      0,
      Math.min(distractorCount, vocabularyPool.length)
    );

    setBuilderTiles(shuffleArray([...tokens, ...genderOptionTiles, ...distractors]));
    setBuilderAnswer([]);
    setBuilderFeedback(null);
    setActiveGrammarNote(null);

    // Do not show word-order hints before the learner has attempted the sentence.
    setWordOrderHint(null);
    setBuilderMistakeHint(null);
    setWordOrderHintLevel(0);
  }, [
    currentScreen,
    builderIndex,
    builderQueue,
    selectedCategory,
    learnerName,
  ]);

  // Route every Italian TTS request through one short-delay scheduler. iOS can
  // clip the first phoneme when Speech.speak fires during a screen transition or
  // immediately after another sound. A 250 ms buffer is small enough to feel
  // immediate but gives the speech engine time to start cleanly.
  const scheduleItalianSpeech = (speechText, rate = 0.92) => {
    if (isMuted || !speechText) return;

    speechRequestIdRef.current += 1;
    const requestId = speechRequestIdRef.current;

    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }

    Speech.stop();

    speechTimerRef.current = setTimeout(() => {
      if (requestId !== speechRequestIdRef.current || isMuted) return;

      Speech.speak(speechText, {
        language: 'it-IT',
        voice: italianVoiceId || undefined,
        rate,
      });
      speechTimerRef.current = null;
    }, 250);
  };

  // Automatically pronounce each word when it appears in Study Mode.
  useEffect(() => {
    if (currentScreen !== 'learnWords') return;

    const studyWords = words.filter(w => w.category === selectedCategory);
    const currentWord = studyWords[wordIndex];

    if (!currentWord || isMuted) return;

    // Punctuation helps iOS TTS treat very short entries such as "è" and "più"
    // as complete utterances instead of clipping them.
    const speechText = currentWord.speech || `${currentWord.italian}.`;
    scheduleItalianSpeech(speechText, 0.88);

    return () => {
      speechRequestIdRef.current += 1;
      if (speechTimerRef.current) {
        clearTimeout(speechTimerRef.current);
        speechTimerRef.current = null;
      }
      Speech.stop();
    };
  }, [wordIndex, currentScreen, selectedCategory, italianVoiceId, isMuted]);


  useEffect(() => {
    const shouldShowSwipeIntro =
      currentScreen === 'learnWords' &&
      selectedCategory === 'Everyday Essentials' &&
      wordIndex === 0 &&
      !completedModules.includes('Everyday Essentials');

    if (!shouldShowSwipeIntro) {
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
  }, [
    currentScreen,
    selectedCategory,
    wordIndex,
    completedModules,
    swipeHintX,
  ]);

  useEffect(() => {
    if (!showGrammarLongPressCoach) {
      grammarCoachOpacity.setValue(0.58);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(grammarCoachOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(grammarCoachOpacity, {
          toValue: 0.58,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [showGrammarLongPressCoach, grammarCoachOpacity]);

  if (!fontsLoaded || !progressHydrated) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#1F403A" />
      </View>
    );
  }

  const stopItalianSpeech = () => {
    speechRequestIdRef.current += 1;
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    return Speech.stop();
  };

  const speakItalian = (text) => {
    if (isMuted || !text) return;
    scheduleItalianSpeech(text, 0.92);
  };

  const speakItalianSlow = (text) => {
    if (isMuted || !text) return;
    // Keep the learner-facing SLOW control clearly distinct from normal playback.
    // 0.76 was too close to the normal 0.92 rate on some iOS voices.
    scheduleItalianSpeech(text, 0.58);
  };

  const speakWord = (word) => {
    if (isMuted || !word) return;
    const speechText = word.speech || `${word.italian}.`;
    scheduleItalianSpeech(speechText, 0.88);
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
      // NFKC also normalizes compatibility characters that can come from
      // third-party iOS keyboards (for example full-width punctuation).
      .normalize('NFKC')
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .trim()
      .toLowerCase()
      .replace(/[’‘‛`´]/g, "'")
      .replace(/\b([ld])'\s+/g, "$1'")
      .replace(/\bun'\s+/g, "un'")
      .replace(/[.,，。\/#!$%\^&\*;:{}=\-_~()?！？…“”“”"]/g, '')
      .replace(/\s+/g, ' ');

  // Italian word order is flexible in several common learner-level patterns.
  // Generate only controlled, meaning-preserving alternatives rather than
  // accepting arbitrary permutations of the same words.
  const FLEXIBLE_TIME_EXPRESSIONS = [
    // time / routine frames
    'la settimana scorsa', 'questa mattina', 'ieri sera', 'poco fa', 'stasera',
    'domani', 'oggi', 'ieri', "l'estate scorsa", 'quella sera', 'il giorno dopo',
    "all'inizio", 'poco dopo', 'ogni mattina', 'ogni sera', 'ogni giorno',
    'ogni settimana', 'ogni anno', 'ogni estate', 'questa settimana',
    'questo mese', 'questo pomeriggio', 'nel fine settimana', 'la mattina',
    'la sera', 'nel pomeriggio', 'di mattina', 'di sera', 'ogni notte',
    'durante la settimana',
  ];

  const FLEXIBLE_EDGE_EXPRESSIONS = [
    ...FLEXIBLE_TIME_EXPRESSIONS,
    // simple place frames which are equally natural before or after the clause
    'a casa', 'in ufficio', 'al parco', 'in centro', 'al ristorante',
    'in albergo', 'alla stazione',
  ];

  const FLEXIBLE_FREQUENCY_EXPRESSIONS = [
    'di solito', 'quasi sempre', 'a volte', 'raramente', 'spesso',
  ];

  const hasUnsafeClauseBoundary = (value = '') =>
    /\b(ma|perché|perche|quindi|mentre|quando|se|anche se|però|pero)\b/.test(value);

  const getEdgeFrameVariant = (normalizedSentence = '') => {
    // Do not drag an adverbial across two clauses: the position can change which
    // clause it modifies. This also fixes an over-permissive edge case in the
    // previous time-expression rule.
    if (hasUnsafeClauseBoundary(normalizedSentence)) return null;

    for (const expression of FLEXIBLE_EDGE_EXPRESSIONS) {
      const prefix = `${expression} `;
      const suffix = ` ${expression}`;

      if (normalizedSentence.startsWith(prefix)) {
        const rest = normalizedSentence.slice(prefix.length).trim();
        return rest ? `${rest} ${expression}` : null;
      }

      if (normalizedSentence.endsWith(suffix)) {
        const rest = normalizedSentence.slice(0, -suffix.length).trim();
        return rest ? `${expression} ${rest}` : null;
      }
    }
    return null;
  };

  const getFrequencyVariant = (normalizedSentence = '') => {
    if (hasUnsafeClauseBoundary(normalizedSentence)) return null;

    for (const expression of FLEXIBLE_FREQUENCY_EXPRESSIONS) {
      const prefix = `${expression} `;
      if (normalizedSentence.startsWith(prefix)) {
        const rest = normalizedSentence.slice(prefix.length).trim();
        const parts = rest.split(' ').filter(Boolean);
        // The A1/A2 patterns here are verb-initial after a fronted frequency
        // phrase: "Spesso giocavo..." -> "Giocavo spesso...".
        if (parts.length >= 1) {
          return [parts[0], expression, ...parts.slice(1)].join(' ');
        }
      }

      // Reverse the same neutral pattern: "Giocavo spesso..." -> "Spesso giocavo...".
      const parts = normalizedSentence.split(' ').filter(Boolean);
      if (parts.length >= 2) {
        const afterFirst = parts.slice(1).join(' ');
        if (afterFirst === expression || afterFirst.startsWith(`${expression} `)) {
          const tail = afterFirst.slice(expression.length).trim();
          return [expression, parts[0], tail].filter(Boolean).join(' ');
        }
      }
    }
    return null;
  };

  const getNaturalWordOrderVariants = (normalizedSentence = '') => {
    const seen = new Set([normalizedSentence]);
    let frontier = [normalizedSentence];

    // A few sentences contain both a movable time/place frame and a frequency
    // adverb. Two rounds are enough to cover combinations without opening the
    // door to arbitrary word scrambling.
    for (let round = 0; round < 2; round += 1) {
      const next = [];
      frontier.forEach(value => {
        [getEdgeFrameVariant(value), getFrequencyVariant(value)]
          .filter(Boolean)
          .forEach(variant => {
            if (!seen.has(variant)) {
              seen.add(variant);
              next.push(variant);
            }
          });
      });
      frontier = next;
      if (!frontier.length) break;
    }

    seen.delete(normalizedSentence);
    return [...seen];
  };

  const evaluateItalianAnswer = (userText = '', targetText = '') => {
    const user = normalizeAnswerText(userText);
    const target = normalizeAnswerText(targetText);

    if (user === target) {
      return { correct: true, kind: 'exact', note: null };
    }

    const genderSwap = (value = '') => value
      .replace(/\bandato\b/g, '__ANDATO__')
      .replace(/\barrivato\b/g, '__ARRIVATO__')
      .replace(/\bpartito\b/g, '__PARTITO__')
      .replace(/\btornato\b/g, '__TORNATO__')
      .replace(/\bentrato\b/g, '__ENTRATO__')
      .replace(/\buscito\b/g, '__USCITO__')
      .replace(/\bstato\b/g, '__STATO__')
      .replace(/\blibero\b/g, '__LIBERO__')
      .replace(/\boccupato\b/g, '__OCCUPATO__')
      .replace(/\bsolo\b/g, '__SOLO__')
      .replace(/\brimasto\b/g, '__RIMASTO__')
      .replace(/\bnato\b/g, '__NATO__')
      .replace(/\btrasferito\b/g, '__TRASFERITO__')
      .replace(/\bsposato\b/g, '__SPOSATO__')
      .replace(/\bdivertito\b/g, '__DIVERTITO__')
      .replace(/\bemozionato\b/g, '__EMOZIONATO__')
      .replace(/\bsorpreso\b/g, '__SORPRESO__')
      .replace(/\bnervoso\b/g, '__NERVOSO__')
      .replace(/\bstanco\b/g, '__STANCO__')
      .replace(/\bsicuro\b/g, '__SICURO__')
      .replace(/\bbambino\b/g, '__BAMBINO__')
      .replace(/\ballergico\b/g, '__ALLERGICO__')
      .replace(/__ANDATO__/g, 'andata')
      .replace(/__ARRIVATO__/g, 'arrivata')
      .replace(/__PARTITO__/g, 'partita')
      .replace(/__TORNATO__/g, 'tornata')
      .replace(/__ENTRATO__/g, 'entrata')
      .replace(/__USCITO__/g, 'uscita')
      .replace(/__STATO__/g, 'stata')
      .replace(/__LIBERO__/g, 'libera')
      .replace(/__OCCUPATO__/g, 'occupata')
      .replace(/__SOLO__/g, 'sola')
      .replace(/__RIMASTO__/g, 'rimasta')
      .replace(/__NATO__/g, 'nata')
      .replace(/__TRASFERITO__/g, 'trasferita')
      .replace(/__SPOSATO__/g, 'sposata')
      .replace(/__DIVERTITO__/g, 'divertita')
      .replace(/__EMOZIONATO__/g, 'emozionata')
      .replace(/__SORPRESO__/g, 'sorpresa')
      .replace(/__NERVOSO__/g, 'nervosa')
      .replace(/__STANCO__/g, 'stanca')
      .replace(/__SICURO__/g, 'sicura')
      .replace(/__BAMBINO__/g, 'bambina')
      .replace(/__ALLERGICO__/g, 'allergica');

    const targetGenderVariant = genderSwap(target);
    const firstPersonGenderContext = /\b(sono|ero|mi sono)\b/.test(target);
    if (
      firstPersonGenderContext &&
      targetGenderVariant !== target &&
      user === targetGenderVariant
    ) {
      return { correct: true, kind: 'gender-variant', note: null };
    }

    const naturalWordOrderVariants = getNaturalWordOrderVariants(target);
    if (naturalWordOrderVariants.includes(user)) {
      return {
        correct: true,
        kind: 'word-order-variant',
        note: `Correct. This word order is natural Italian too. The course model is: “${targetText.trim()}”`,
      };
    }

    const naturalGenderVariants = naturalWordOrderVariants.map(genderSwap);
    if (
      firstPersonGenderContext &&
      naturalGenderVariants.includes(user)
    ) {
      return {
        correct: true,
        kind: 'word-order-gender-variant',
        note: `Correct. This word order is natural Italian too. The course model is: “${targetText.trim()}”`,
      };
    }

    return { correct: false, kind: 'incorrect', note: null };
  };

  const isAcceptableItalianAnswer = (userText = '', targetText = '') =>
    evaluateItalianAnswer(userText, targetText).correct;

  const getAcceptedItalianAnswerNote = (userText = '', targetText = '') =>
    evaluateItalianAnswer(userText, targetText).note;


  const resetA1AssessmentInteraction = (question) => {
    setA1AssessmentInput('');
    setA1AssessmentInputSelection({ start: 0, end: 0 });
    setA1AssessmentBuildAnswer([]);
    setA1AssessmentBuildTiles(
      question?.type === 'build' ? shuffleArray(question.tiles || []) : []
    );
  };

  const startA1Assessment = () => {
    const allSectionsComplete = A1_ALL_SECTIONS.every(section =>
      completedModules.includes(section)
    );

    if ((!allSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || a1CompletionAwarded) return;

    const questions = createA1Assessment();
    setA1AssessmentQuestions(questions);
    setA1AssessmentIndex(0);
    setA1AssessmentCorrect(0);
    setA1AssessmentIncorrect(0);
    setA1AssessmentScore(0);
    resetA1AssessmentInteraction(questions[0]);
    setCurrentScreen('a1Assessment');
  };

  const finishA1AssessmentAnswer = (isCorrect) => {
    const nextCorrect = a1AssessmentCorrect + (isCorrect ? 1 : 0);
    const nextIncorrect = a1AssessmentIncorrect + (isCorrect ? 0 : 1);
    const isLastQuestion = a1AssessmentIndex >= a1AssessmentQuestions.length - 1;

    setA1AssessmentCorrect(nextCorrect);
    setA1AssessmentIncorrect(nextIncorrect);

    // With a 24/30 pass mark, a seventh miss makes 80% impossible.
    if (nextIncorrect >= A1_ASSESSMENT_FAIL_MISSES) {
      setA1AssessmentScore(nextCorrect);
      setA1AssessmentQuestions([]);
      setA1AssessmentIndex(0);
      resetA1AssessmentInteraction(null);
      setCurrentScreen('a1AssessmentFailed');
      return;
    }

    if (isLastQuestion) {
      setA1AssessmentScore(nextCorrect);
      setA1AssessmentQuestions([]);
      setA1AssessmentIndex(0);
      resetA1AssessmentInteraction(null);

      if (nextCorrect >= A1_ASSESSMENT_PASS_SCORE) {
        setA1CompletionAwarded(true);
        setShowA1Completion(true);
        setCurrentScreen('sectionComplete');
      } else {
        setCurrentScreen('a1AssessmentFailed');
      }
      return;
    }

    const nextIndex = a1AssessmentIndex + 1;
    const nextQuestion = a1AssessmentQuestions[nextIndex];
    setA1AssessmentIndex(nextIndex);
    resetA1AssessmentInteraction(nextQuestion);
  };

  const insertA1AssessmentCharacter = (character) => {
    const start = a1AssessmentInputSelection?.start ?? a1AssessmentInput.length;
    const end = a1AssessmentInputSelection?.end ?? start;
    const nextValue =
      a1AssessmentInput.slice(0, start) +
      character +
      a1AssessmentInput.slice(end);
    const nextPosition = start + character.length;

    setA1AssessmentInput(nextValue);
    setA1AssessmentInputSelection({ start: nextPosition, end: nextPosition });

    requestAnimationFrame(() => {
      a1AssessmentInputRef.current?.focus();
    });
  };

  const resetA2AssessmentInteraction = (question) => {
    setA2AssessmentInput('');
    setA2AssessmentInputSelection({ start: 0, end: 0 });
    setA2AssessmentBuildAnswer([]);
    setA2AssessmentBuildTiles(
      question?.type === 'build' ? shuffleArray(question.tiles || []) : []
    );
  };

  const startA2Assessment = () => {
    const allSectionsComplete = A2_ALL_SECTIONS.every(section =>
      completedModules.includes(section)
    );

    if ((!allSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || a2CompletionAwarded) return;

    const questions = createA2Assessment();
    setA2AssessmentQuestions(questions);
    setA2AssessmentIndex(0);
    setA2AssessmentCorrect(0);
    setA2AssessmentIncorrect(0);
    setA2AssessmentScore(0);
    resetA2AssessmentInteraction(questions[0]);
    setCurrentScreen('a2Assessment');
  };

  const finishA2AssessmentAnswer = (isCorrect) => {
    const nextCorrect = a2AssessmentCorrect + (isCorrect ? 1 : 0);
    const nextIncorrect = a2AssessmentIncorrect + (isCorrect ? 0 : 1);
    const isLastQuestion = a2AssessmentIndex >= a2AssessmentQuestions.length - 1;

    setA2AssessmentCorrect(nextCorrect);
    setA2AssessmentIncorrect(nextIncorrect);

    // With a 36/45 pass mark, a tenth miss makes 80% impossible.
    if (nextIncorrect >= A2_ASSESSMENT_FAIL_MISSES) {
      setA2AssessmentScore(nextCorrect);
      setA2AssessmentQuestions([]);
      setA2AssessmentIndex(0);
      resetA2AssessmentInteraction(null);
      setCurrentScreen('a2AssessmentFailed');
      return;
    }

    if (isLastQuestion) {
      setA2AssessmentScore(nextCorrect);
      setA2AssessmentQuestions([]);
      setA2AssessmentIndex(0);
      resetA2AssessmentInteraction(null);

      if (nextCorrect >= A2_ASSESSMENT_PASS_SCORE) {
        setA2CompletionAwarded(true);
        setShowA2Completion(true);
        setCurrentScreen('sectionComplete');
      } else {
        setCurrentScreen('a2AssessmentFailed');
      }
      return;
    }

    const nextIndex = a2AssessmentIndex + 1;
    const nextQuestion = a2AssessmentQuestions[nextIndex];
    setA2AssessmentIndex(nextIndex);
    resetA2AssessmentInteraction(nextQuestion);
  };

  const insertA2AssessmentCharacter = (character) => {
    const start = a2AssessmentInputSelection?.start ?? a2AssessmentInput.length;
    const end = a2AssessmentInputSelection?.end ?? start;
    const nextValue =
      a2AssessmentInput.slice(0, start) +
      character +
      a2AssessmentInput.slice(end);
    const nextPosition = start + character.length;

    setA2AssessmentInput(nextValue);
    setA2AssessmentInputSelection({ start: nextPosition, end: nextPosition });

    requestAnimationFrame(() => {
      a2AssessmentInputRef.current?.focus();
    });
  };


  const resetB1AssessmentInteraction = (question) => {
    setB1AssessmentInput('');
    setB1AssessmentInputSelection({ start: 0, end: 0 });
    setB1AssessmentBuildAnswer([]);
    setB1AssessmentBuildTiles(
      question?.type === 'build' ? shuffleArray(question.tiles || []) : []
    );
  };

  const startB1Assessment = () => {
    const allSectionsComplete = B1_ALL_SECTIONS.every(section =>
      completedModules.includes(section)
    );

    if ((!allSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || b1CompletionAwarded) return;

    const questions = createB1Assessment();
    setB1AssessmentQuestions(questions);
    setB1AssessmentIndex(0);
    setB1AssessmentCorrect(0);
    setB1AssessmentIncorrect(0);
    setB1AssessmentScore(0);
    resetB1AssessmentInteraction(questions[0]);
    setCurrentScreen('b1Assessment');
  };

  const finishB1AssessmentAnswer = (isCorrect) => {
    const nextCorrect = b1AssessmentCorrect + (isCorrect ? 1 : 0);
    const nextIncorrect = b1AssessmentIncorrect + (isCorrect ? 0 : 1);
    const isLastQuestion = b1AssessmentIndex >= b1AssessmentQuestions.length - 1;

    setB1AssessmentCorrect(nextCorrect);
    setB1AssessmentIncorrect(nextIncorrect);

    // With a 40/50 pass mark, an eleventh miss makes 80% impossible.
    if (nextIncorrect >= B1_ASSESSMENT_FAIL_MISSES) {
      setB1AssessmentScore(nextCorrect);
      setB1AssessmentQuestions([]);
      setB1AssessmentIndex(0);
      resetB1AssessmentInteraction(null);
      setCurrentScreen('b1AssessmentFailed');
      return;
    }

    if (isLastQuestion) {
      setB1AssessmentScore(nextCorrect);
      setB1AssessmentQuestions([]);
      setB1AssessmentIndex(0);
      resetB1AssessmentInteraction(null);

      if (nextCorrect >= B1_ASSESSMENT_PASS_SCORE) {
        setB1CompletionAwarded(true);
        setShowB1Completion(true);
        setCurrentScreen('sectionComplete');
      } else {
        setCurrentScreen('b1AssessmentFailed');
      }
      return;
    }

    const nextIndex = b1AssessmentIndex + 1;
    const nextQuestion = b1AssessmentQuestions[nextIndex];
    setB1AssessmentIndex(nextIndex);
    resetB1AssessmentInteraction(nextQuestion);
  };

  const insertB1AssessmentCharacter = (character) => {
    const start = b1AssessmentInputSelection?.start ?? b1AssessmentInput.length;
    const end = b1AssessmentInputSelection?.end ?? start;
    const nextValue =
      b1AssessmentInput.slice(0, start) +
      character +
      b1AssessmentInput.slice(end);
    const nextPosition = start + character.length;

    setB1AssessmentInput(nextValue);
    setB1AssessmentInputSelection({ start: nextPosition, end: nextPosition });

    requestAnimationFrame(() => {
      b1AssessmentInputRef.current?.focus();
    });
  };


  const resetB2AssessmentInteraction = (question) => {
    setB2AssessmentInput('');
    setB2AssessmentInputSelection({ start: 0, end: 0 });
    setB2AssessmentBuildAnswer([]);
    setB2AssessmentBuildTiles(
      question?.type === 'build' ? shuffleArray(question.tiles || []) : []
    );
  };

  const startB2Assessment = () => {
    const allSectionsComplete = B2_ALL_SECTIONS.every(section =>
      completedModules.includes(section)
    );

    if ((!allSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || b2CompletionAwarded) return;

    const questions = createB2Assessment();
    setB2AssessmentQuestions(questions);
    setB2AssessmentIndex(0);
    setB2AssessmentCorrect(0);
    setB2AssessmentIncorrect(0);
    setB2AssessmentScore(0);
    resetB2AssessmentInteraction(questions[0]);
    setCurrentScreen('b2Assessment');
  };

  const finishB2AssessmentAnswer = (isCorrect) => {
    const nextCorrect = b2AssessmentCorrect + (isCorrect ? 1 : 0);
    const nextIncorrect = b2AssessmentIncorrect + (isCorrect ? 0 : 1);
    const isLastQuestion = b2AssessmentIndex >= b2AssessmentQuestions.length - 1;

    setB2AssessmentCorrect(nextCorrect);
    setB2AssessmentIncorrect(nextIncorrect);

    // With a 40/50 pass mark, an eleventh miss makes 80% impossible.
    if (nextIncorrect >= B2_ASSESSMENT_FAIL_MISSES) {
      setB2AssessmentScore(nextCorrect);
      setB2AssessmentQuestions([]);
      setB2AssessmentIndex(0);
      resetB2AssessmentInteraction(null);
      setCurrentScreen('b2AssessmentFailed');
      return;
    }

    if (isLastQuestion) {
      setB2AssessmentScore(nextCorrect);
      setB2AssessmentQuestions([]);
      setB2AssessmentIndex(0);
      resetB2AssessmentInteraction(null);

      if (nextCorrect >= B2_ASSESSMENT_PASS_SCORE) {
        setB2CompletionAwarded(true);
        setShowB2Completion(true);
        setCurrentScreen('sectionComplete');
      } else {
        setCurrentScreen('b2AssessmentFailed');
      }
      return;
    }

    const nextIndex = b2AssessmentIndex + 1;
    const nextQuestion = b2AssessmentQuestions[nextIndex];
    setB2AssessmentIndex(nextIndex);
    resetB2AssessmentInteraction(nextQuestion);
  };

  const insertB2AssessmentCharacter = (character) => {
    const start = b2AssessmentInputSelection?.start ?? b2AssessmentInput.length;
    const end = b2AssessmentInputSelection?.end ?? start;
    const nextValue =
      b2AssessmentInput.slice(0, start) +
      character +
      b2AssessmentInput.slice(end);
    const nextPosition = start + character.length;

    setB2AssessmentInput(nextValue);
    setB2AssessmentInputSelection({ start: nextPosition, end: nextPosition });

    requestAnimationFrame(() => {
      b2AssessmentInputRef.current?.focus();
    });
  };


  // Compare a learner's typed sentence with the target at word level. The Write
  // hints use this to point to the actual place that differs instead of telling
  // the learner to re-check the whole sentence.
  const getWritingTokenDiff = (userText = '', targetText = '') => {
    const userTokens = normalizeAnswerText(userText).split(' ').filter(Boolean);
    const targetTokens = normalizeAnswerText(targetText).split(' ').filter(Boolean);
    const m = userTokens.length;
    const n = targetTokens.length;

    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i += 1) dp[i][0] = i;
    for (let j = 0; j <= n; j += 1) dp[0][j] = j;

    for (let i = 1; i <= m; i += 1) {
      for (let j = 1; j <= n; j += 1) {
        if (userTokens[i - 1] === targetTokens[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(
            dp[i - 1][j - 1] + 1, // replacement
            dp[i - 1][j] + 1,     // extra learner word
            dp[i][j - 1] + 1      // missing target word
          );
        }
      }
    }

    const operations = [];
    let i = m;
    let j = n;

    while (i > 0 || j > 0) {
      if (
        i > 0 &&
        j > 0 &&
        userTokens[i - 1] === targetTokens[j - 1] &&
        dp[i][j] === dp[i - 1][j - 1]
      ) {
        operations.push({
          type: 'equal',
          user: userTokens[i - 1],
          target: targetTokens[j - 1],
          userIndex: i - 1,
          targetIndex: j - 1,
        });
        i -= 1;
        j -= 1;
        continue;
      }

      if (
        i > 0 &&
        j > 0 &&
        dp[i][j] === dp[i - 1][j - 1] + 1
      ) {
        operations.push({
          type: 'replace',
          user: userTokens[i - 1],
          target: targetTokens[j - 1],
          userIndex: i - 1,
          targetIndex: j - 1,
        });
        i -= 1;
        j -= 1;
        continue;
      }

      if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
        operations.push({
          type: 'extra',
          user: userTokens[i - 1],
          target: null,
          userIndex: i - 1,
          targetIndex: j,
        });
        i -= 1;
        continue;
      }

      operations.push({
        type: 'missing',
        user: null,
        target: targetTokens[j - 1],
        userIndex: i,
        targetIndex: j - 1,
      });
      j -= 1;
    }

    operations.reverse();
    return {
      userTokens,
      targetTokens,
      operations,
      edits: operations.filter(operation => operation.type !== 'equal'),
    };
  };

  const stripWritingAccents = (value = '') =>
    value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const sameWritingTokenCounts = (left = [], right = []) => {
    if (left.length !== right.length) return false;
    const counts = new Map();
    left.forEach(token => counts.set(token, (counts.get(token) || 0) + 1));
    for (const token of right) {
      const count = counts.get(token) || 0;
      if (!count) return false;
      if (count === 1) counts.delete(token);
      else counts.set(token, count - 1);
    }
    return counts.size === 0;
  };

  const getWritingLocationText = (previous, next) => {
    if (previous && next) return `between “${previous}” and “${next}”`;
    if (previous) return `after “${previous}”`;
    if (next) return `before “${next}”`;
    return 'in this sentence';
  };

  const getPreciseWritingHint = (userText = '', targetText = '', attempt = 1) => {
    const user = normalizeAnswerText(userText);
    const target = normalizeAnswerText(targetText);
    if (!user || !target || user === target) return null;

    const diff = getWritingTokenDiff(user, target);
    const { userTokens, targetTokens, edits } = diff;

    // If the learner has every correct word but has arranged them differently,
    // say exactly where the order first goes wrong.
    if (sameWritingTokenCounts(userTokens, targetTokens)) {
      const mismatchIndex = userTokens.findIndex(
        (token, index) => token !== targetTokens[index]
      );
      if (mismatchIndex >= 0) {
        const wrongWord = userTokens[mismatchIndex];
        const expectedWord = targetTokens[mismatchIndex];
        const previous = targetTokens[mismatchIndex - 1];

        if (attempt >= 2) {
          return {
            kind: 'word_order',
            editCount: edits.length,
            message: previous
              ? `You have the right words. After “${previous}”, put “${expectedWord}” next.`
              : `You have the right words. Start the sentence with “${expectedWord}”.`,
          };
        }

        return {
          kind: 'word_order',
          editCount: edits.length,
          message: `You have the right words, but “${wrongWord}” is in the wrong position.`,
        };
      }
    }

    const firstEdit = edits[0];
    if (!firstEdit) return null;

    const targetIndex = firstEdit.targetIndex;
    const previous = targetTokens[targetIndex - 1] || null;
    const next =
      firstEdit.type === 'missing'
        ? targetTokens[targetIndex + 1] || null
        : targetTokens[targetIndex + 1] || null;
    const location = getWritingLocationText(previous, next);

    const articles = new Set(['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una']);
    const auxiliaries = new Set([
      'ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno',
      'sono', 'sei', 'è', 'siamo', 'siete',
      'ero', 'eri', 'era', 'eravamo', 'eravate', 'erano',
    ]);
    const prepositions = new Set([
      'a', 'di', 'da', 'in', 'con', 'su', 'per', 'tra', 'fra',
      'al', 'allo', 'alla', 'ai', 'agli', 'alle',
      'del', 'dello', 'della', 'dei', 'degli', 'delle',
      'nel', 'nello', 'nella', 'nei', 'negli', 'nelle',
      'sul', 'sullo', 'sulla', 'sui', 'sugli', 'sulle',
    ]);
    const connectors = new Set([
      'e', 'ma', 'perché', 'quindi', 'poi', 'prima', 'mentre', 'quando',
      'se', 'anche', 'però', 'allora',
    ]);
    const pronouns = new Set(['mi', 'ti', 'si', 'ci', 'vi', 'lo', 'la', 'li', 'le', 'gli', 'ne']);

    if (firstEdit.type === 'missing') {
      const missing = firstEdit.target;
      if (articles.has(missing)) {
        return {
          kind: 'missing_article',
          editCount: edits.length,
          message: attempt >= 2
            ? `The noun phrase is missing its article. Add “${missing}” ${next ? `before “${next}”` : location}.`
            : `The noun phrase ${next ? `before “${next}”` : location} is missing its article.`,
        };
      }

      if (auxiliaries.has(missing)) {
        return {
          kind: 'missing_auxiliary',
          editCount: edits.length,
          message: attempt >= 2
            ? `The verb phrase is missing its helper verb. Add “${missing}” ${next ? `before “${next}”` : location}.`
            : `The verb ${next ? `“${next}”` : 'here'} is missing its helper verb.`,
        };
      }

      if (prepositions.has(missing)) {
        return {
          kind: 'missing_preposition',
          editCount: edits.length,
          message: attempt >= 2
            ? `A preposition is missing ${location}. Use “${missing}”.`
            : `A preposition is missing ${location}.`,
        };
      }

      if (connectors.has(missing)) {
        return {
          kind: 'missing_connector',
          editCount: edits.length,
          message: attempt >= 2
            ? `The two parts need a linking word ${location}. Use “${missing}”.`
            : `The two parts need a linking word ${location}.`,
        };
      }

      if (pronouns.has(missing)) {
        return {
          kind: 'missing_pronoun',
          editCount: edits.length,
          message: attempt >= 2
            ? `A short pronoun is missing ${location}. Add “${missing}”.`
            : `A short pronoun is missing ${location}.`,
        };
      }

      return {
        kind: 'missing_word',
        editCount: edits.length,
        message: attempt >= 2
          ? `One word is missing ${location}: add “${missing}”.`
          : `You're missing one word ${location}.`,
      };
    }

    if (firstEdit.type === 'extra') {
      const extra = firstEdit.user;
      const extraLocation = getWritingLocationText(
        targetTokens[firstEdit.targetIndex - 1] || null,
        targetTokens[firstEdit.targetIndex] || null
      );
      return {
        kind: 'extra_word',
        editCount: edits.length,
        message: `“${extra}” is extra ${extraLocation}. Remove it and read the sentence again.`,
      };
    }

    const received = firstEdit.user;
    const expected = firstEdit.target;

    if (
      stripWritingAccents(received) === stripWritingAccents(expected) &&
      received !== expected
    ) {
      return {
        kind: 'accent',
        editCount: edits.length,
        message: `Check “${received}”: the letters are right, but the accent is not. Write “${expected}”.`,
      };
    }

    if (
      received.replace(/'/g, '') === expected.replace(/'/g, '') &&
      received !== expected
    ) {
      return {
        kind: 'apostrophe',
        editCount: edits.length,
        message: `Check the apostrophe in “${received}”. Here it should be “${expected}”.`,
      };
    }

    if (articles.has(received) || articles.has(expected)) {
      return {
        kind: 'article',
        editCount: edits.length,
        message: attempt >= 2
          ? `Check the article ${next ? `before “${next}”` : location}. You used “${received}”; use “${expected}” here.`
          : `The article “${received}” is the part to fix ${next ? `before “${next}”` : location}.`,
      };
    }

    if (auxiliaries.has(received) || auxiliaries.has(expected)) {
      return {
        kind: 'auxiliary',
        editCount: edits.length,
        message: attempt >= 2
          ? `Check the helper verb ${next ? `before “${next}”` : location}. You used “${received}”; use “${expected}”.`
          : `The helper verb “${received}” is the part to fix ${next ? `before “${next}”` : location}.`,
      };
    }

    if (prepositions.has(received) || prepositions.has(expected)) {
      return {
        kind: 'preposition',
        editCount: edits.length,
        message: attempt >= 2
          ? `The preposition ${location} should be “${expected}”, not “${received}”.`
          : `The preposition “${received}” is the part to fix ${location}.`,
      };
    }

    if (connectors.has(received) || connectors.has(expected)) {
      return {
        kind: 'connector',
        editCount: edits.length,
        message: attempt >= 2
          ? `The linking word ${location} should be “${expected}”, not “${received}”.`
          : `The linking word “${received}” is the part to fix ${location}.`,
      };
    }

    if (pronouns.has(received) || pronouns.has(expected)) {
      return {
        kind: 'pronoun',
        editCount: edits.length,
        message: attempt >= 2
          ? `The pronoun ${location} should be “${expected}”, not “${received}”.`
          : `The pronoun “${received}” is the part to fix ${location}.`,
      };
    }

    return {
      kind: 'word',
      editCount: edits.length,
      message: attempt >= 2
        ? `The word “${received}” is where your sentence differs. Use “${expected}” ${location}.`
        : `The word “${received}” is the part to fix ${location}.`,
    };
  };

  const getWritingHint = (userText = '', targetText = '', attempt = 1) => {
    const user = normalizeAnswerText(userText);
    const target = normalizeAnswerText(targetText);

    const deepMistakeAnalysis = analyzeItalianMistake(user, target);

    // High-value sentence-specific coaching. These hints get more explicit after
    // repeated misses instead of falling back to vague advice such as
    // "check the small grammar words."
    if (target === 'ho bisogno di un ombrello') {
      if (attempt >= 3) {
        return 'Use the fixed chunk ho bisogno di first, then add un ombrello. Pattern: ho bisogno di + un + ombrello.';
      }

      if (!user.includes('ho bisogno di')) {
        return attempt >= 2
          ? 'Start with ho bisogno di — the fixed Italian expression for “I need.” Then add the thing you need.'
          : 'For “I need,” use the fixed expression ho bisogno di.';
      }

      if (!user.includes('un ombrello')) {
        return attempt >= 2
          ? 'Ombrello is masculine singular, so “an umbrella” is un ombrello.'
          : 'Check the article before ombrello. It is a masculine singular noun.';
      }

      return 'Keep the expression together: ho bisogno di + un ombrello.';
    }

    const weatherTimeExpression = FLEXIBLE_TIME_EXPRESSIONS.find(expression =>
      target.startsWith(`${expression} `) || target.endsWith(` ${expression}`)
    );

    if (weatherTimeExpression) {
      const core = target.startsWith(`${weatherTimeExpression} `)
        ? target.slice(weatherTimeExpression.length + 1)
        : target.slice(0, -(weatherTimeExpression.length + 1));

      if (/^(fa caldo|fa freddo)$/.test(core)) {
        return attempt >= 2
          ? `Keep ${core} together. Both “${weatherTimeExpression} ${core}” and “${core} ${weatherTimeExpression}” are correct.`
          : `${core} is one weather expression. ${capitalizeFirst(weatherTimeExpression)} can go at the beginning or the end.`;
      }

      if (/^(piove|nevica)$/.test(core)) {
        return attempt >= 2
          ? `${capitalizeFirst(core)} already expresses the weather. Put ${weatherTimeExpression} either before it or after it.`
          : `Keep ${core} as the weather verb. The time word can go before or after it.`;
      }

      if (/^c'è (il sole|vento)$/.test(core)) {
        return attempt >= 2
          ? `Keep “${core}” together. Both “${weatherTimeExpression} ${core}” and “${core} ${weatherTimeExpression}” are natural.`
          : `Treat “${core}” as the core weather phrase. The time expression can sit before or after it.`;
      }

      if (core === 'il tempo è nuvoloso') {
        return attempt >= 2
          ? `Keep “il tempo è nuvoloso” together. ${capitalizeFirst(weatherTimeExpression)} may come before the phrase or at the end.`
          : 'Keep the subject and description together: il tempo è nuvoloso.';
      }
    }

    const preciseWritingHint = getPreciseWritingHint(user, target, attempt);

    // For one or two concrete differences, point to the exact location first.
    // Larger structural mistakes still pass through the grammar-pattern coaching
    // below before we fall back to the first concrete mismatch.
    if (
      deepMistakeAnalysis &&
      (deepMistakeAnalysis.editCount <= 2 ||
        ['accent', 'apostrophe', 'word_order', 'agreement', 'verb_form'].includes(deepMistakeAnalysis.type))
    ) {
      return getProgressiveMistakeHint(deepMistakeAnalysis, attempt);
    }

    const esserePastTarget = /\bsono\s+(andato|arrivato|partito|tornato|entrato|uscito|stato)\b/;
    if (esserePastTarget.test(target) && !/\bsono\s+(andato|andata|arrivato|arrivata|partito|partita|tornato|tornata|entrato|entrata|uscito|uscita|stato|stata)\b/.test(user)) {
      return attempt >= 2
        ? 'This verb uses essere in the passato prossimo: sono + past participle. Use -o if the speaker is male or -a if the speaker is female.'
        : 'This completed movement uses essere, not ho. Start with sono + the past participle.';
    }

    if (/\bhai\s+(fatto|visto|mangiato|bevuto|comprato|parlato)\b/.test(target) && !/\bhai\s+/.test(user)) {
      return attempt >= 2
        ? 'For a past question with these avere verbs, start with hai and put the past participle directly after it: hai visto? · hai mangiato?'
        : 'There is no separate Italian word for English “did.” Use hai + past participle.';
    }

    if (/\bsei\s+(andato|stato)\b/.test(target) && !/\bsei\s+/.test(user)) {
      return attempt >= 2
        ? 'This past question uses essere: sei + past participle. The participle can end in -o or -a depending on the person addressed.'
        : 'For this question, use sei rather than hai.';
    }

    if (/\b(hai|sei)\s+mai\b/.test(target) && !/\b(hai|sei)\s+mai\b/.test(user)) {
      return attempt >= 2
        ? 'For “ever,” put mai after the helper verb: hai mai visto? · sei mai stato/a?'
        : 'Keep mai close to the helper verb.';
    }

    if (/\bnon\s+(ho|sono)\s+mai\b/.test(target) && !/\bnon\s+(ho|sono)\s+mai\b/.test(user)) {
      return attempt >= 2
        ? 'For “never,” use non + helper + mai: non ho mai visto · non sono mai stato/a.'
        : 'The negative starts with non, and mai comes after the helper verb.';
    }

    if (/\bho\s+già\b/.test(target) && !/\bho\s+già\b/.test(user)) {
      return attempt >= 2
        ? 'For “already,” use ho già + past participle: ho già visto · ho già mangiato.'
        : 'Put già directly after ho.';
    }

    if (/\bnon\s+ho\s+ancora\b/.test(target) && !/\bnon\s+ho\s+ancora\b/.test(user)) {
      return attempt >= 2
        ? 'For “not ... yet,” use non ho ancora + past participle.'
        : 'The pattern is non + ho + ancora.';
    }

    if (target.includes('prima ') && target.includes(' poi ') && !(user.includes('prima ') && user.includes(' poi '))) {
      return attempt >= 2
        ? 'Use prima for the first event and poi for the next one: prima + event, poi + event.'
        : 'You are linking two events. Look for prima and poi.';
    }

    if (/^(ho intenzione di|penso di|spero di)\b/.test(target)) {
      const opener = target.match(/^(ho intenzione di|penso di|spero di)/)?.[1];
      if (opener && !user.startsWith(opener)) {
        return attempt >= 2
          ? `Start with ${opener}, then use an infinitive such as partire, tornare or visitare.`
          : `This intention uses the fixed opener ${opener} + infinitive.`;
      }
    }

    if (target.startsWith('sto per ') && !user.startsWith('sto per ')) {
      return attempt >= 2
        ? 'Use sto per + infinitive for something that is about to happen: sto per partire.'
        : 'For “I’m about to...”, start with sto per.';
    }

    if (/\b(lavorerò|studierò|comprerò|mangerò|berrò|partirò|arriverò|tornerò|andrò|verrò|vedrò|farò|sarò|avrò)\b/.test(target)) {
      const futureForm = target.match(/\b(lavorerò|studierò|comprerò|mangerò|berrò|partirò|arriverò|tornerò|andrò|verrò|vedrò|farò|sarò|avrò)\b/)?.[1];
      if (futureForm && !user.includes(futureForm)) {
        return attempt >= 2
          ? `This sentence is about the future. Use the learned future form ${futureForm}, not the present or passato prossimo.`
          : `Look for the futuro semplice form you learned: ${futureForm}.`;
      }
    }

    if (/\b(sarai|avrai|farai|andrai|verrai|partirai|arriverai)\b/.test(target)) {
      const futureForm = target.match(/\b(sarai|avrai|farai|andrai|verrai|partirai|arriverai)\b/)?.[1];
      if (futureForm && !user.includes(futureForm)) {
        return attempt >= 2
          ? `The question is about “you” in the future. Use ${futureForm}; these tu future forms end in -rai.`
          : 'Use the tu form of the future, not the present tense.';
      }
    }

    if (/\b(faremo|andremo|vedremo|avremo)\b/.test(target)) {
      const futureForm = target.match(/\b(faremo|andremo|vedremo|avremo)\b/)?.[1];
      if (futureForm && !user.includes(futureForm)) {
        return attempt >= 2
          ? `This is a “we will...” sentence. Use ${futureForm}; the noi future forms here end in -remo.`
          : 'Use the noi future form ending in -remo.';
      }
    }

    if (/\b(ci sarà|farà caldo|farà freddo|pioverà|nevicherà|arriverà|costerà|durerà)\b/.test(target)) {
      const form = target.match(/\b(ci sarà|farà caldo|farà freddo|pioverà|nevicherà|arriverà|costerà|durerà)\b/)?.[1];
      if (form && !user.includes(form)) {
        return attempt >= 2
          ? `This is a prediction. Keep the future expression ${form} together.`
          : `Use the future prediction form ${form}.`;
      }
    }

    // If several things are wrong, the structural checks above get first chance
    // to explain the grammar. After that, point to the first concrete mismatch
    // instead of giving a generic "check verbs/articles/nouns" message.
    if (deepMistakeAnalysis) return getProgressiveMistakeHint(deepMistakeAnalysis, attempt);
    if (preciseWritingHint) return preciseWritingHint.message;

    return 'I could not isolate the difference cleanly. Keep your answer and change only the part you are least sure about.';
  };

  const normalizeGrammarToken = (token = '') =>
    token
      .normalize('NFC')
      .toLowerCase()
      .replace(/[’‘‛`´]/g, "'")
      .replace(/[.,!?;:]/g, '');

  const getGrammarInfo = (token = '') => {
    const normalized = normalizeGrammarToken(token);

    if (Object.prototype.hasOwnProperty.call(A2_LESSON_CONFIG, selectedCategory) && normalized === 'ho') {
      return {
        key: 'ho-past',
        note: 'Here ho is the helper verb for the passato prossimo. Keep it close to the past participle: ho lavorato, ho visto, ho fatto.',
      };
    }

    if (Object.prototype.hasOwnProperty.call(A2_LESSON_CONFIG, selectedCategory) && normalized === 'sono') {
      return {
        key: 'sono-past',
        note: 'Here sono is the helper verb for passato prossimo verbs such as andare, arrivare and tornare. The participle agrees with the speaker: sono andato / sono andata.',
      };
    }

    if (Object.prototype.hasOwnProperty.call(A2_LESSON_CONFIG, selectedCategory) && normalized === 'hai') {
      return {
        key: 'hai-past',
        note: 'Hai is the tu form of avere. In a past question, use hai + past participle: hai visto? · hai mangiato?',
      };
    }

    if (Object.prototype.hasOwnProperty.call(A2_LESSON_CONFIG, selectedCategory) && normalized === 'sei') {
      return {
        key: 'sei-past',
        note: 'Sei is the tu form of essere. It forms past questions with verbs such as andare and essere: sei andato/a? · sei stato/a?',
      };
    }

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


  const getWordOrderHintForSentence = (sentence = '', attempt = 1) => {
    const normalized = sentence.toLowerCase().replace(/[.!?,;:]/g, '');

    const timeExpression = FLEXIBLE_TIME_EXPRESSIONS.find(expression =>
      normalized.startsWith(`${expression} `) || normalized.endsWith(` ${expression}`)
    );

    if (timeExpression) {
      const core = normalized.startsWith(`${timeExpression} `)
        ? normalized.slice(timeExpression.length + 1)
        : normalized.slice(0, -(timeExpression.length + 1));

      if (/^(fa caldo|fa freddo)$/.test(core)) {
        return {
          short: `${capitalizeFirst(core)} stays together. ${capitalizeFirst(timeExpression)} can go either before the whole phrase or at the end.`,
          example: attempt >= 2
            ? `${timeExpression} ${core} · ${core} ${timeExpression}`
            : null,
        };
      }

      if (/^(piove|nevica)$/.test(core)) {
        return {
          short: `${capitalizeFirst(core)} is the complete weather verb here. Put ${timeExpression} before it or after it.`,
          example: attempt >= 2
            ? `${timeExpression} ${core} · ${core} ${timeExpression}`
            : null,
        };
      }

      if (/^c'è (il sole|vento)$/.test(core)) {
        return {
          short: `Keep “${core}” together. ${capitalizeFirst(timeExpression)} can sit before or after that phrase.`,
          example: attempt >= 2
            ? `${timeExpression} ${core} · ${core} ${timeExpression}`
            : null,
        };
      }

      if (core === 'il tempo è nuvoloso') {
        return {
          short: `Keep “il tempo è nuvoloso” together. ${capitalizeFirst(timeExpression)} may go at the beginning or the end.`,
          example: attempt >= 2
            ? `${timeExpression} il tempo è nuvoloso · il tempo è nuvoloso ${timeExpression}`
            : null,
        };
      }
    }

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
        short: attempt >= 2
          ? 'Start with ho bisogno di and keep those three words together. Then add the article + noun for the thing you need.'
          : 'Ho bisogno di is a fixed expression meaning “I need.” Keep the three words together.',
        example: attempt >= 2 ? 'ho bisogno di + article + noun' : null,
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

    // A2 passato prossimo: keep the helper and participle in a clear unit.
    if (/\bho\s+(fatto|visto|mangiato|bevuto|lavorato|studiato|comprato|parlato|avuto|incontrato|trovato|perso|aspettato|chiamato|scritto|iniziato|finito)\b/.test(normalized)) {
      return {
        short: 'For these completed past actions, keep ho close to the past participle.',
        example: 'ho + participio passato',
      };
    }

    if (/\bsono\s+(andato|arrivato|partito|tornato|entrato|uscito|stato)\b/.test(normalized)) {
      return {
        short: 'These verbs use essere in the passato prossimo: keep sono with the past participle.',
        example: attempt >= 2 ? 'sono + andato/a · arrivato/a · tornato/a' : 'sono + participio passato',
      };
    }

    if (/\bhai\s+(fatto|visto|mangiato|bevuto|comprato|parlato)\b/.test(normalized)) {
      return {
        short: 'A past question with these verbs starts directly with hai + past participle. Italian does not add a separate word for “did.”',
        example: 'hai visto? · hai mangiato?',
      };
    }

    if (/\bsei\s+(andato|stato)\b/.test(normalized)) {
      return {
        short: 'For these essere verbs, ask with sei + past participle.',
        example: 'sei andato/a? · sei stato/a?',
      };
    }

    if (/\b(hai|sei)\s+mai\b/.test(normalized) || /\b(non\s+)?(ho|sono)\s+(mai|già|ancora)\b/.test(normalized)) {
      return {
        short: 'Mai, già and ancora normally stay close to the helper verb.',
        example: 'hai mai visto · ho già visto · non ho ancora mangiato',
      };
    }

    if (normalized.includes('prima ') && normalized.includes(' poi ')) {
      return {
        short: 'Use prima for the first event and poi for the next event.',
        example: 'prima + event · poi + event',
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
  const renderDailyGoalPopup = () => (
    <Modal
      visible={showDailyGoalPopup}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => setShowDailyGoalPopup(false)}
    >
      <TouchableOpacity
        activeOpacity={1}
        style={styles.dailyGoalPopupBackdrop}
        onPress={() => setShowDailyGoalPopup(false)}
      >
        <Animated.Image
          source={APP_DAILY_GOAL_BRAVO}
          resizeMode="contain"
          style={[
            styles.dailyGoalPopupImage,
            {
              opacity: dailyGoalPopOpacity,
              transform: [
                { translateY: dailyGoalPopTranslateY },
                { scale: dailyGoalPopScale },
              ],
            },
          ]}
          pointerEvents="none"
        />
      </TouchableOpacity>
    </Modal>
  );

  const renderResultBackHeader = () => (
    <View style={styles.studyHeader}>
      <BackButton
        style={styles.studyBackButton}
        onPress={() => {
          setShowA1Completion(false);
          setShowA2Completion(false);
          setShowB1Completion(false);
          setShowB2Completion(false);
          setCurrentScreen('dashboard');
        }}
      >
        <Text style={styles.studyBack}>‹</Text>
      </BackButton>
      <View style={{ width: 48 }} />
    </View>
  );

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

            <BackButton
              style={styles.startupAuthBack}
              onPress={() => setCurrentScreen('auth')}
            >
              <Text style={styles.startupAuthBackText}>Back</Text>
            </BackButton>
          </View>
        </View>
      </View>
    );
  }

  // --- A1 FINAL ASSESSMENT INTRO ---
  if (currentScreen === 'a1AssessmentIntro') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentIntroScreen}
            showsVerticalScrollIndicator={false}
          >
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <Text style={styles.assessmentIntroHeading}>A1 Final Assessment</Text>

            <View style={styles.a2AssessmentMedalTeaser}>
              <Animated.Image
                source={APP_A1_COMPLETION}
                resizeMode="contain"
                style={[
                  styles.a2AssessmentMedalImage,
                  {
                    transform: [
                      { translateY: assessmentMedalTranslateY },
                      { scale: assessmentMedalScale },
                    ],
                  },
                ]}
              />
            </View>

            <View style={styles.a1AssessmentRulesCard}>
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>30</Text>
                <Text style={styles.a1AssessmentRuleText}>questions across vocabulary, Build, Write, and listening</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>80%</Text>
                <Text style={styles.a1AssessmentRuleText}>required to pass — 24 correct answers</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>7</Text>
                <Text style={styles.a1AssessmentRuleText}>misses end the attempt because 80% is no longer possible</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <Text style={styles.a1AssessmentNoticeInCard}>
                No hints, retries, grammar notes, or answer reveals. A new randomized assessment is generated for every attempt.
              </Text>
            </View>


            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('a1AssessmentBrief')}
            >
              <Text style={styles.practicePrimaryButtonText}>START ASSESSMENT</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.a1AssessmentSecondaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.a1AssessmentSecondaryText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- A1 FINAL ASSESSMENT BRIEF ---
  if (currentScreen === 'a1AssessmentBrief') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.assessmentBriefScreen}>
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('a1AssessmentIntro')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <View style={styles.assessmentBriefCard}>
              <Text style={styles.assessmentBriefKicker}>A1 FINAL ASSESSMENT</Text>
              <Text style={styles.assessmentBriefTitle}>Cumulative assessment</Text>
              <Text style={styles.assessmentBriefText}>
                This assessment samples the entire A1 course. Every A1 section appears at least once in each attempt.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={startA1Assessment}
            >
              <Text style={styles.practicePrimaryButtonText}>BEGIN ASSESSMENT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // --- A1 FINAL ASSESSMENT ---
  if (currentScreen === 'a1Assessment') {
    const question = a1AssessmentQuestions[a1AssessmentIndex];

    if (!question) {
      return (
        <View style={styles.outerWrapper}>
          <View style={styles.container}>
            <View style={{ paddingHorizontal: 24, paddingTop: 54 }}>{renderResultBackHeader()}</View>
            <View style={[styles.a1AssessmentIntroScreen, { paddingTop: 0 }]}>
              <ActivityIndicator size="large" color="#274B3A" />
            </View>
          </View>
        </View>
      );
    }

    const questionNumber = a1AssessmentIndex + 1;
    const assessmentWriteAccessoryId = `${A1_ASSESSMENT_WRITE_ACCESSORY_ID}-${a1AssessmentIndex}`;
    const progressPercent = `${(questionNumber / A1_ASSESSMENT_TOTAL) * 100}%`;
    const assessmentItalian = personalizeText(question.italian || '');
    const assessmentEnglish = personalizeText(question.english || '');

    const submitBuildAnswer = () => {
      if (a1AssessmentBuildAnswer.length === 0) return;
      const answer = normalizeAnswerText(a1AssessmentBuildAnswer.join(' '));
      const target = normalizeAnswerText(assessmentItalian);
      Haptics.selectionAsync();
      finishA1AssessmentAnswer(isAcceptableItalianAnswer(answer, target));
    };

    const submitWriteAnswer = () => {
      if (!a1AssessmentInput.trim()) return;
      const answer = normalizeAnswerText(a1AssessmentInput);
      const target = normalizeAnswerText(assessmentItalian);
      Haptics.selectionAsync();
      finishA1AssessmentAnswer(isAcceptableItalianAnswer(answer, target));
    };

    const submitChoice = (choice, target) => {
      Haptics.selectionAsync();
      finishA1AssessmentAnswer(choice === target);
    };

    const addAssessmentTile = (tile, tileIndex) => {
      setA1AssessmentBuildAnswer(prev => [...prev, tile]);
      setA1AssessmentBuildTiles(prev =>
        prev.filter((_, index) => index !== tileIndex)
      );
    };

    const removeAssessmentTile = (tile, answerIndex) => {
      setA1AssessmentBuildAnswer(prev =>
        prev.filter((_, index) => index !== answerIndex)
      );
      setA1AssessmentBuildTiles(prev => [...prev, tile]);
    };

    return (
      <View style={styles.outerWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentScreen}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.a1AssessmentHeader}>
              <View>
                <Text style={styles.a1AssessmentHeaderLabel}>A1 FINAL ASSESSMENT</Text>
                <Text style={styles.a1AssessmentHeaderProgress}>
                  Question {questionNumber} of {A1_ASSESSMENT_TOTAL}
                </Text>
              </View>
              <BackButton
                onPress={() => {
                  setA1AssessmentQuestions([]);
                  resetA1AssessmentInteraction(null);
                  setCurrentScreen('dashboard');
                }}
              >
                <Text style={styles.a1AssessmentExit}>EXIT</Text>
              </BackButton>
            </View>

            <View style={styles.a1AssessmentProgressTrack}>
              <View
                style={[
                  styles.a1AssessmentProgressFill,
                  { width: progressPercent },
                ]}
              />
            </View>

            <Text style={styles.a1AssessmentTypeLabel}>
              {question.type === 'vocabulary'
                ? 'VOCABULARY'
                : question.type === 'build'
                  ? 'BUILD'
                  : question.type === 'write'
                    ? 'WRITE'
                    : 'LISTENING'}
            </Text>

            {question.type === 'vocabulary' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>
                    {question.direction === 'it-en'
                      ? 'Choose the English meaning.'
                      : 'Choose the Italian.'}
                  </Text>
                  <Text style={styles.a1AssessmentMainPrompt}>{question.prompt}</Text>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.answer)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            {question.type === 'build' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Build the Italian sentence.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>

                  <View style={styles.answerArea}>
                    {a1AssessmentBuildAnswer.length === 0 ? (
                      <Text style={styles.answerPlaceholder}>Tap the words in the correct order</Text>
                    ) : (
                      <View style={styles.tileWrap}>
                        {a1AssessmentBuildAnswer.map((tile, index) => (
                          <TouchableOpacity
                            key={`answer-${tile}-${index}`}
                            style={styles.answerTile}
                            onPress={() => removeAssessmentTile(tile, index)}
                          >
                            <Text style={styles.answerTileText}>{tile}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.tileWrap}>
                  {a1AssessmentBuildTiles.map((tile, index) => (
                    <TouchableOpacity
                      key={`tile-${tile}-${index}`}
                      style={styles.wordTile}
                      onPress={() => addAssessmentTile(tile, index)}
                    >
                      <Text style={styles.wordTileText}>{tile}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    a1AssessmentBuildAnswer.length === 0 && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={a1AssessmentBuildAnswer.length === 0}
                  onPress={submitBuildAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'write' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Write this in Italian.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>
                </View>

                <TextInput
                  key={`a1-assessment-write-${a1AssessmentIndex}`}
                  ref={a1AssessmentInputRef}
                  style={styles.a1AssessmentTextInput}
                  value={a1AssessmentInput}
                  onChangeText={setA1AssessmentInput}
                  onSelectionChange={({ nativeEvent }) =>
                    setA1AssessmentInputSelection(nativeEvent.selection)
                  }
                  selection={a1AssessmentInputSelection}
                  placeholder="Scrivi in italiano..."
                  placeholderTextColor="#A69D91"
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="off"
                  textContentType="none"
                  autoFocus
                  inputAccessoryViewID={
                    Platform.OS === 'ios' ? assessmentWriteAccessoryId : undefined
                  }
                  returnKeyType="done"
                  onSubmitEditing={submitWriteAnswer}
                />

                {Platform.OS === 'ios' ? (
                <InputAccessoryView key={assessmentWriteAccessoryId} nativeID={assessmentWriteAccessoryId}>
                  <View style={styles.accentKeyboardBar}>
                    {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                      <TouchableOpacity
                        key={character}
                        style={styles.accentKey}
                        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        onPress={() => insertA1AssessmentCharacter(character)}
                      >
                        <Text style={styles.accentKeyText}>{character}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </InputAccessoryView>
              ) : (
                <View style={styles.accentKeyboardFallback}>
                  {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                    <TouchableOpacity
                      key={character}
                      style={styles.accentKey}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                      onPress={() => insertA1AssessmentCharacter(character)}
                    >
                      <Text style={styles.accentKeyText}>{character}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    !a1AssessmentInput.trim() && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={!a1AssessmentInput.trim()}
                  onPress={submitWriteAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'listening' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Listen and choose the meaning.</Text>
                  <TouchableOpacity
                    style={styles.a1AssessmentListenButton}
                    onPress={() => speakItalian(assessmentItalian)}
                  >
                    <Image source={APP_SPEAKER} style={styles.a1AssessmentSpeakerIcon} resizeMode="contain" />
                    <Text style={styles.a1AssessmentListenText}>PLAY AUDIO</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.english)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            <Text style={styles.a1AssessmentNoFeedback}>
              Answers are scored silently until the assessment ends.
            </Text>
          </PinnedScrollView>

        </KeyboardAvoidingView>
      </View>
    );
  }

  // --- A1 ASSESSMENT FAILED ---
  if (currentScreen === 'a1AssessmentFailed') {
    const percentage = Math.round((a1AssessmentScore / A1_ASSESSMENT_TOTAL) * 100);

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={[styles.a1AssessmentResultScreen, { flex: 0, flexGrow: 1, paddingTop: 54 }]}
            showsVerticalScrollIndicator={false}
          >
            {renderResultBackHeader()}
            <View style={styles.a1AssessmentFailMark}>
              <Text style={styles.a1AssessmentFailMarkText}>×</Text>
            </View>
            <Text style={styles.a1AssessmentEyebrow}>ASSESSMENT NOT PASSED</Text>
            <Text style={styles.a1AssessmentResultTitle}>Review and try again</Text>
            <Text style={styles.a1AssessmentResultScore}>
              {a1AssessmentScore} / {A1_ASSESSMENT_TOTAL} · {percentage}%
            </Text>
            <Text style={styles.a1AssessmentResultText}>
              You need 24 correct answers to earn the A1 medal. This attempt has ended; your completed A1 lessons remain available for review.
            </Text>

            <View style={styles.a1AssessmentPassRequirement}>
              <Text style={styles.a1AssessmentPassRequirementLabel}>PASS MARK</Text>
              <Text style={styles.a1AssessmentPassRequirementValue}>24 / 30 · 80%</Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sectionCompleteHomeButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.sectionCompleteHomeButtonText}>BACK HOME</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }


  // --- A2 FINAL ASSESSMENT INTRO ---
  if (currentScreen === 'a2AssessmentIntro') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentIntroScreen}
            showsVerticalScrollIndicator={false}
          >
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <Text style={styles.assessmentIntroHeading}>A2 Final Assessment</Text>

            <View style={styles.a2AssessmentMedalTeaser}>
              <Animated.Image
                source={APP_A2_COMPLETION}
                resizeMode="contain"
                style={[
                  styles.a2AssessmentMedalImage,
                  {
                    transform: [
                      { translateY: assessmentMedalTranslateY },
                      { scale: assessmentMedalScale },
                    ],
                  },
                ]}
              />
            </View>

            <View style={styles.a1AssessmentRulesCard}>
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>45</Text>
                <Text style={styles.a1AssessmentRuleText}>questions: 6 Vocabulary · 12 Build · 19 Write · 8 Listening</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>80%</Text>
                <Text style={styles.a1AssessmentRuleText}>required to pass — 36 correct answers</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>10</Text>
                <Text style={styles.a1AssessmentRuleText}>misses end the attempt because 80% is no longer possible</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <Text style={styles.a1AssessmentNoticeInCard}>
                No hints, retries, grammar notes, answer reveals, or correctness feedback during the test. A new randomized assessment is generated for every attempt.
              </Text>
            </View>


            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('a2AssessmentBrief')}
            >
              <Text style={styles.practicePrimaryButtonText}>START ASSESSMENT</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.a1AssessmentSecondaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.a1AssessmentSecondaryText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- A2 FINAL ASSESSMENT BRIEF ---
  if (currentScreen === 'a2AssessmentBrief') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.assessmentBriefScreen}>
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('a2AssessmentIntro')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <View style={styles.assessmentBriefCard}>
              <Text style={styles.assessmentBriefKicker}>A2 FINAL ASSESSMENT</Text>
              <Text style={styles.assessmentBriefTitle}>Cumulative assessment</Text>
              <Text style={styles.assessmentBriefText}>
                This is a cumulative assessment of all six A2 collections. Every one of the 30 A2 lessons appears at least once in every attempt, with extra weight on tense choice, connected storytelling, practical problem-solving, and productive language.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={startA2Assessment}
            >
              <Text style={styles.practicePrimaryButtonText}>BEGIN ASSESSMENT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // --- A2 FINAL ASSESSMENT ---
  if (currentScreen === 'a2Assessment') {
    const question = a2AssessmentQuestions[a2AssessmentIndex];

    if (!question) {
      return (
        <View style={styles.outerWrapper}>
          <View style={styles.container}>
            <View style={{ paddingHorizontal: 24, paddingTop: 54 }}>{renderResultBackHeader()}</View>
            <View style={[styles.a1AssessmentIntroScreen, { paddingTop: 0 }]}>
              <ActivityIndicator size="large" color="#274B3A" />
            </View>
          </View>
        </View>
      );
    }

    const questionNumber = a2AssessmentIndex + 1;
    const assessmentWriteAccessoryId = `${A2_ASSESSMENT_WRITE_ACCESSORY_ID}-${a2AssessmentIndex}`;
    const progressPercent = `${(questionNumber / A2_ASSESSMENT_TOTAL) * 100}%`;
    const assessmentItalian = personalizeText(question.italian || '');
    const assessmentEnglish = personalizeText(question.english || '');
    const acceptedItalianTargets = (question.acceptedItalian || [question.italian])
      .map(target => personalizeText(target || ''))
      .filter(Boolean);

    const isAcceptedA2WrittenAnswer = answer =>
      acceptedItalianTargets.some(target =>
        isAcceptableItalianAnswer(answer, target)
      );

    const submitBuildAnswer = () => {
      if (a2AssessmentBuildAnswer.length === 0) return;
      const answer = normalizeAnswerText(a2AssessmentBuildAnswer.join(' '));
      Haptics.selectionAsync();
      finishA2AssessmentAnswer(isAcceptableItalianAnswer(answer, assessmentItalian));
    };

    const submitWriteAnswer = () => {
      if (!a2AssessmentInput.trim()) return;
      const answer = normalizeAnswerText(a2AssessmentInput);
      Haptics.selectionAsync();
      finishA2AssessmentAnswer(isAcceptedA2WrittenAnswer(answer));
    };

    const submitChoice = (choice, target) => {
      Haptics.selectionAsync();
      finishA2AssessmentAnswer(choice === target);
    };

    const addAssessmentTile = (tile, tileIndex) => {
      setA2AssessmentBuildAnswer(prev => [...prev, tile]);
      setA2AssessmentBuildTiles(prev =>
        prev.filter((_, index) => index !== tileIndex)
      );
    };

    const removeAssessmentTile = (tile, answerIndex) => {
      setA2AssessmentBuildAnswer(prev =>
        prev.filter((_, index) => index !== answerIndex)
      );
      setA2AssessmentBuildTiles(prev => [...prev, tile]);
    };

    return (
      <View style={styles.outerWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentScreen}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.a1AssessmentHeader}>
              <View>
                <Text style={styles.a1AssessmentHeaderLabel}>A2 FINAL ASSESSMENT</Text>
                <Text style={styles.a1AssessmentHeaderProgress}>
                  Question {questionNumber} of {A2_ASSESSMENT_TOTAL}
                </Text>
              </View>
              <BackButton
                onPress={() => {
                  setA2AssessmentQuestions([]);
                  resetA2AssessmentInteraction(null);
                  setCurrentScreen('dashboard');
                }}
              >
                <Text style={styles.a1AssessmentExit}>EXIT</Text>
              </BackButton>
            </View>

            <View style={styles.a1AssessmentProgressTrack}>
              <View
                style={[
                  styles.a1AssessmentProgressFill,
                  { width: progressPercent },
                ]}
              />
            </View>

            <Text style={styles.a1AssessmentTypeLabel}>
              {question.type === 'vocabulary'
                ? 'VOCABULARY'
                : question.type === 'build'
                  ? 'BUILD'
                  : question.type === 'write'
                    ? 'WRITE'
                    : 'LISTENING'}
            </Text>

            {question.type === 'vocabulary' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>
                    {question.direction === 'it-en'
                      ? 'Choose the English meaning.'
                      : 'Choose the Italian.'}
                  </Text>
                  <Text style={styles.a1AssessmentMainPrompt}>{question.prompt}</Text>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.answer)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            {question.type === 'build' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Build the Italian sentence.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>

                  <View style={styles.answerArea}>
                    {a2AssessmentBuildAnswer.length === 0 ? (
                      <Text style={styles.answerPlaceholder}>Tap the words in the correct order</Text>
                    ) : (
                      <View style={styles.tileWrap}>
                        {a2AssessmentBuildAnswer.map((tile, index) => (
                          <TouchableOpacity
                            key={`a2-answer-${tile}-${index}`}
                            style={styles.answerTile}
                            onPress={() => removeAssessmentTile(tile, index)}
                          >
                            <Text style={styles.answerTileText}>{tile}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.tileWrap}>
                  {a2AssessmentBuildTiles.map((tile, index) => (
                    <TouchableOpacity
                      key={`a2-tile-${tile}-${index}`}
                      style={styles.wordTile}
                      onPress={() => addAssessmentTile(tile, index)}
                    >
                      <Text style={styles.wordTileText}>{tile}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    a2AssessmentBuildAnswer.length === 0 && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={a2AssessmentBuildAnswer.length === 0}
                  onPress={submitBuildAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'write' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Write this in Italian.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>
                </View>

                <TextInput
                  key={`a2-assessment-write-${a2AssessmentIndex}`}
                  ref={a2AssessmentInputRef}
                  style={styles.a1AssessmentTextInput}
                  value={a2AssessmentInput}
                  onChangeText={setA2AssessmentInput}
                  onSelectionChange={({ nativeEvent }) =>
                    setA2AssessmentInputSelection(nativeEvent.selection)
                  }
                  selection={a2AssessmentInputSelection}
                  placeholder="Scrivi in italiano..."
                  placeholderTextColor="#A69D91"
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="off"
                  textContentType="none"
                  autoFocus
                  inputAccessoryViewID={
                    Platform.OS === 'ios' ? assessmentWriteAccessoryId : undefined
                  }
                  returnKeyType="done"
                  onSubmitEditing={submitWriteAnswer}
                />

                {Platform.OS === 'ios' ? (
                <InputAccessoryView key={assessmentWriteAccessoryId} nativeID={assessmentWriteAccessoryId}>
                  <View style={styles.accentKeyboardBar}>
                    {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                      <TouchableOpacity
                        key={character}
                        style={styles.accentKey}
                        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        onPress={() => insertA2AssessmentCharacter(character)}
                      >
                        <Text style={styles.accentKeyText}>{character}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </InputAccessoryView>
              ) : (
                <View style={styles.accentKeyboardFallback}>
                  {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                    <TouchableOpacity
                      key={character}
                      style={styles.accentKey}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                      onPress={() => insertA2AssessmentCharacter(character)}
                    >
                      <Text style={styles.accentKeyText}>{character}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    !a2AssessmentInput.trim() && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={!a2AssessmentInput.trim()}
                  onPress={submitWriteAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'listening' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Listen and choose the meaning.</Text>
                  <TouchableOpacity
                    style={styles.a1AssessmentListenButton}
                    onPress={() => speakItalian(assessmentItalian)}
                  >
                    <Image source={APP_SPEAKER} style={styles.a1AssessmentSpeakerIcon} resizeMode="contain" />
                    <Text style={styles.a1AssessmentListenText}>PLAY AUDIO</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.english)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            <Text style={styles.a1AssessmentNoFeedback}>
              Answers are scored silently until the assessment ends.
            </Text>
          </PinnedScrollView>

        </KeyboardAvoidingView>
      </View>
    );
  }

  // --- A2 ASSESSMENT FAILED ---
  if (currentScreen === 'a2AssessmentFailed') {
    const percentage = Math.round((a2AssessmentScore / A2_ASSESSMENT_TOTAL) * 100);

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={[styles.a1AssessmentResultScreen, { flex: 0, flexGrow: 1, paddingTop: 54 }]}
            showsVerticalScrollIndicator={false}
          >
            {renderResultBackHeader()}
            <View style={styles.a1AssessmentFailMark}>
              <Text style={styles.a1AssessmentFailMarkText}>×</Text>
            </View>
            <Text style={styles.a1AssessmentEyebrow}>A2 ASSESSMENT NOT PASSED</Text>
            <Text style={styles.a1AssessmentResultTitle}>Review and try again</Text>
            <Text style={styles.a1AssessmentResultScore}>
              {a2AssessmentScore} / {A2_ASSESSMENT_TOTAL} · {percentage}%
            </Text>
            <Text style={styles.a1AssessmentResultText}>
              You need 36 correct answers to earn the A2 medal. This attempt has ended; all 30 completed A2 lessons remain available for review before you start a new randomized test.
            </Text>

            <View style={styles.a1AssessmentPassRequirement}>
              <Text style={styles.a1AssessmentPassRequirementLabel}>PASS MARK</Text>
              <Text style={styles.a1AssessmentPassRequirementValue}>36 / 45 · 80%</Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }


  // --- B1 FINAL ASSESSMENT INTRO ---
  if (currentScreen === 'b1AssessmentIntro') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentIntroScreen}
            showsVerticalScrollIndicator={false}
          >
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <Text style={styles.assessmentIntroHeading}>B1 Final Assessment</Text>

            <View style={styles.a2AssessmentMedalTeaser}>
              <Animated.Image
                source={APP_B1_COMPLETION}
                resizeMode="contain"
                style={[
                  styles.a2AssessmentMedalImage,
                  {
                    transform: [
                      { translateY: assessmentMedalTranslateY },
                      { scale: assessmentMedalScale },
                    ],
                  },
                ]}
              />
            </View>

            <View style={styles.a1AssessmentRulesCard}>
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>50</Text>
                <Text style={styles.a1AssessmentRuleText}>questions: 7 Vocabulary · 12 Build · 25 Write · 6 Listening</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>80%</Text>
                <Text style={styles.a1AssessmentRuleText}>required to pass — 40 correct answers</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>11</Text>
                <Text style={styles.a1AssessmentRuleText}>misses end the attempt because 80% is no longer possible</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <Text style={styles.a1AssessmentNoticeInCard}>
                No hints, retries, grammar notes, answer reveals, or correctness feedback during the test. A new randomized assessment is generated for every attempt.
              </Text>
            </View>


            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('b1AssessmentBrief')}
            >
              <Text style={styles.practicePrimaryButtonText}>START ASSESSMENT</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.a1AssessmentSecondaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.a1AssessmentSecondaryText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- B1 FINAL ASSESSMENT BRIEF ---
  if (currentScreen === 'b1AssessmentBrief') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.assessmentBriefScreen}>
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('b1AssessmentIntro')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <View style={styles.assessmentBriefCard}>
              <Text style={styles.assessmentBriefKicker}>B1 FINAL ASSESSMENT</Text>
              <Text style={styles.assessmentBriefTitle}>Cumulative assessment</Text>
              <Text style={styles.assessmentBriefText}>
                This is a cumulative assessment of all seven B1 collections. Every one of the 35 B1 lessons appears at least once in every attempt, with extra weight on connected narration, congiuntivo and conditional forms, practical interaction, advice and decisions, and developed discussion.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={startB1Assessment}
            >
              <Text style={styles.practicePrimaryButtonText}>BEGIN ASSESSMENT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // --- B1 FINAL ASSESSMENT ---
  if (currentScreen === 'b1Assessment') {
    const question = b1AssessmentQuestions[b1AssessmentIndex];

    if (!question) {
      return (
        <View style={styles.outerWrapper}>
          <View style={styles.container}>
            <View style={{ paddingHorizontal: 24, paddingTop: 54 }}>{renderResultBackHeader()}</View>
            <View style={[styles.a1AssessmentIntroScreen, { paddingTop: 0 }]}>
              <ActivityIndicator size="large" color="#274B3A" />
            </View>
          </View>
        </View>
      );
    }

    const questionNumber = b1AssessmentIndex + 1;
    const assessmentWriteAccessoryId = `${B1_ASSESSMENT_WRITE_ACCESSORY_ID}-${b1AssessmentIndex}`;
    const progressPercent = `${(questionNumber / B1_ASSESSMENT_TOTAL) * 100}%`;
    const assessmentItalian = personalizeText(question.italian || '');
    const assessmentEnglish = personalizeText(question.english || '');
    const acceptedItalianTargets = (question.acceptedItalian || [question.italian])
      .map(target => personalizeText(target || ''))
      .filter(Boolean);

    const isAcceptedB1WrittenAnswer = answer =>
      acceptedItalianTargets.some(target =>
        isAcceptableItalianAnswer(answer, target)
      );

    const submitBuildAnswer = () => {
      if (b1AssessmentBuildAnswer.length === 0) return;
      const answer = normalizeAnswerText(b1AssessmentBuildAnswer.join(' '));
      Haptics.selectionAsync();
      finishB1AssessmentAnswer(isAcceptableItalianAnswer(answer, assessmentItalian));
    };

    const submitWriteAnswer = () => {
      if (!b1AssessmentInput.trim()) return;
      const answer = normalizeAnswerText(b1AssessmentInput);
      Haptics.selectionAsync();
      finishB1AssessmentAnswer(isAcceptedB1WrittenAnswer(answer));
    };

    const submitChoice = (choice, target) => {
      Haptics.selectionAsync();
      finishB1AssessmentAnswer(choice === target);
    };

    const addAssessmentTile = (tile, tileIndex) => {
      setB1AssessmentBuildAnswer(prev => [...prev, tile]);
      setB1AssessmentBuildTiles(prev =>
        prev.filter((_, index) => index !== tileIndex)
      );
    };

    const removeAssessmentTile = (tile, answerIndex) => {
      setB1AssessmentBuildAnswer(prev =>
        prev.filter((_, index) => index !== answerIndex)
      );
      setB1AssessmentBuildTiles(prev => [...prev, tile]);
    };

    return (
      <View style={styles.outerWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentScreen}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.a1AssessmentHeader}>
              <View>
                <Text style={styles.a1AssessmentHeaderLabel}>B1 FINAL ASSESSMENT</Text>
                <Text style={styles.a1AssessmentHeaderProgress}>
                  Question {questionNumber} of {B1_ASSESSMENT_TOTAL}
                </Text>
              </View>
              <BackButton
                onPress={() => {
                  setB1AssessmentQuestions([]);
                  resetB1AssessmentInteraction(null);
                  setCurrentScreen('dashboard');
                }}
              >
                <Text style={styles.a1AssessmentExit}>EXIT</Text>
              </BackButton>
            </View>

            <View style={styles.a1AssessmentProgressTrack}>
              <View
                style={[
                  styles.a1AssessmentProgressFill,
                  { width: progressPercent },
                ]}
              />
            </View>

            <Text style={styles.a1AssessmentTypeLabel}>
              {question.type === 'vocabulary'
                ? 'VOCABULARY'
                : question.type === 'build'
                  ? 'BUILD'
                  : question.type === 'write'
                    ? 'WRITE'
                    : 'LISTENING'}
            </Text>

            {question.type === 'vocabulary' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>
                    {question.direction === 'it-en'
                      ? 'Choose the English meaning.'
                      : 'Choose the Italian.'}
                  </Text>
                  <Text style={styles.a1AssessmentMainPrompt}>{question.prompt}</Text>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.answer)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            {question.type === 'build' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Build the Italian sentence.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>

                  <View style={styles.answerArea}>
                    {b1AssessmentBuildAnswer.length === 0 ? (
                      <Text style={styles.answerPlaceholder}>Tap the words in the correct order</Text>
                    ) : (
                      <View style={styles.tileWrap}>
                        {b1AssessmentBuildAnswer.map((tile, index) => (
                          <TouchableOpacity
                            key={`b1-answer-${tile}-${index}`}
                            style={styles.answerTile}
                            onPress={() => removeAssessmentTile(tile, index)}
                          >
                            <Text style={styles.answerTileText}>{tile}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.tileWrap}>
                  {b1AssessmentBuildTiles.map((tile, index) => (
                    <TouchableOpacity
                      key={`b1-tile-${tile}-${index}`}
                      style={styles.wordTile}
                      onPress={() => addAssessmentTile(tile, index)}
                    >
                      <Text style={styles.wordTileText}>{tile}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    b1AssessmentBuildAnswer.length === 0 && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={b1AssessmentBuildAnswer.length === 0}
                  onPress={submitBuildAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'write' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Write this in Italian.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>
                </View>

                <TextInput
                  key={`b1-assessment-write-${b1AssessmentIndex}`}
                  ref={b1AssessmentInputRef}
                  style={styles.a1AssessmentTextInput}
                  value={b1AssessmentInput}
                  onChangeText={setB1AssessmentInput}
                  onSelectionChange={({ nativeEvent }) =>
                    setB1AssessmentInputSelection(nativeEvent.selection)
                  }
                  selection={b1AssessmentInputSelection}
                  placeholder="Scrivi in italiano..."
                  placeholderTextColor="#A69D91"
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="off"
                  textContentType="none"
                  autoFocus
                  inputAccessoryViewID={
                    Platform.OS === 'ios' ? assessmentWriteAccessoryId : undefined
                  }
                  returnKeyType="done"
                  onSubmitEditing={submitWriteAnswer}
                />

                {Platform.OS === 'ios' ? (
                <InputAccessoryView key={assessmentWriteAccessoryId} nativeID={assessmentWriteAccessoryId}>
                  <View style={styles.accentKeyboardBar}>
                    {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                      <TouchableOpacity
                        key={character}
                        style={styles.accentKey}
                        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        onPress={() => insertB1AssessmentCharacter(character)}
                      >
                        <Text style={styles.accentKeyText}>{character}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </InputAccessoryView>
              ) : (
                <View style={styles.accentKeyboardFallback}>
                  {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                    <TouchableOpacity
                      key={character}
                      style={styles.accentKey}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                      onPress={() => insertB1AssessmentCharacter(character)}
                    >
                      <Text style={styles.accentKeyText}>{character}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    !b1AssessmentInput.trim() && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={!b1AssessmentInput.trim()}
                  onPress={submitWriteAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'listening' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Listen and choose the meaning.</Text>
                  <TouchableOpacity
                    style={styles.a1AssessmentListenButton}
                    onPress={() => speakItalian(assessmentItalian)}
                  >
                    <Image source={APP_SPEAKER} style={styles.a1AssessmentSpeakerIcon} resizeMode="contain" />
                    <Text style={styles.a1AssessmentListenText}>PLAY AUDIO</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.english)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            <Text style={styles.a1AssessmentNoFeedback}>
              Answers are scored silently until the assessment ends.
            </Text>
          </PinnedScrollView>

        </KeyboardAvoidingView>
      </View>
    );
  }

  // --- B1 ASSESSMENT FAILED ---
  if (currentScreen === 'b1AssessmentFailed') {
    const percentage = Math.round((b1AssessmentScore / B1_ASSESSMENT_TOTAL) * 100);

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={[styles.a1AssessmentResultScreen, { flex: 0, flexGrow: 1, paddingTop: 54 }]}
            showsVerticalScrollIndicator={false}
          >
            {renderResultBackHeader()}
            <View style={styles.a1AssessmentFailMark}>
              <Text style={styles.a1AssessmentFailMarkText}>×</Text>
            </View>
            <Text style={styles.a1AssessmentEyebrow}>B1 ASSESSMENT NOT PASSED</Text>
            <Text style={styles.a1AssessmentResultTitle}>Review and try again</Text>
            <Text style={styles.a1AssessmentResultScore}>
              {b1AssessmentScore} / {B1_ASSESSMENT_TOTAL} · {percentage}%
            </Text>
            <Text style={styles.a1AssessmentResultText}>
              You need 40 correct answers to earn the B1 medal. This attempt has ended; all 35 completed B1 lessons remain available for review before you start a new randomized test.
            </Text>

            <View style={styles.a1AssessmentPassRequirement}>
              <Text style={styles.a1AssessmentPassRequirementLabel}>PASS MARK</Text>
              <Text style={styles.a1AssessmentPassRequirementValue}>40 / 50 · 80%</Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }


  // --- B2 FINAL ASSESSMENT INTRO ---
  if (currentScreen === 'b2AssessmentIntro') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentIntroScreen}
            showsVerticalScrollIndicator={false}
          >
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <Text style={styles.assessmentIntroHeading}>B2 Final Assessment</Text>

            <View style={styles.a2AssessmentMedalTeaser}>
              <Animated.Image
                source={APP_B2_COMPLETION}
                resizeMode="contain"
                style={[
                  styles.a2AssessmentMedalImage,
                  {
                    transform: [
                      { translateY: assessmentMedalTranslateY },
                      { scale: assessmentMedalScale },
                    ],
                  },
                ]}
              />
            </View>

            <View style={styles.a1AssessmentRulesCard}>
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>50</Text>
                <Text style={styles.a1AssessmentRuleText}>questions: 6 Vocabulary · 10 Build · 28 Write · 6 Listening</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>80%</Text>
                <Text style={styles.a1AssessmentRuleText}>required to pass — 40 correct answers</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <View style={styles.a1AssessmentRuleRow}>
                <Text style={styles.a1AssessmentRuleNumber}>11</Text>
                <Text style={styles.a1AssessmentRuleText}>misses end the attempt because 80% is no longer possible</Text>
              </View>
              <View style={styles.a1AssessmentRuleDivider} />
              <Text style={styles.a1AssessmentNoticeInCard}>
                No hints, retries, grammar notes, answer reveals, or correctness feedback during the test. A new randomized assessment is generated for every attempt.
              </Text>
            </View>


            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('b2AssessmentBrief')}
            >
              <Text style={styles.practicePrimaryButtonText}>START ASSESSMENT</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.a1AssessmentSecondaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.a1AssessmentSecondaryText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- B2 FINAL ASSESSMENT BRIEF ---
  if (currentScreen === 'b2AssessmentBrief') {
    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.assessmentBriefScreen}>
            <BackButton
              style={[styles.studyBackButton, styles.assessmentIntroBackButton]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setCurrentScreen('b2AssessmentIntro')}
            >
              <Text style={styles.studyBack}>‹</Text>
            </BackButton>

            <View style={styles.assessmentBriefCard}>
              <Text style={styles.assessmentBriefKicker}>B2 FINAL ASSESSMENT</Text>
              <Text style={styles.assessmentBriefTitle}>Cumulative assessment</Text>
              <Text style={styles.assessmentBriefText}>
                This is a cumulative assessment of all six B2 collections. Every one of the 30 B2 lessons appears at least once in every attempt, with extra weight on productive language, advanced grammar, register, argumentation, complex narration, critical evaluation and nuanced discussion.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={startB2Assessment}
            >
              <Text style={styles.practicePrimaryButtonText}>BEGIN ASSESSMENT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // --- B2 FINAL ASSESSMENT ---
  if (currentScreen === 'b2Assessment') {
    const question = b2AssessmentQuestions[b2AssessmentIndex];

    if (!question) {
      return (
        <View style={styles.outerWrapper}>
          <View style={styles.container}>
            <View style={{ paddingHorizontal: 24, paddingTop: 54 }}>{renderResultBackHeader()}</View>
            <View style={[styles.a1AssessmentIntroScreen, { paddingTop: 0 }]}>
              <ActivityIndicator size="large" color="#274B3A" />
            </View>
          </View>
        </View>
      );
    }

    const questionNumber = b2AssessmentIndex + 1;
    const assessmentWriteAccessoryId = `${B2_ASSESSMENT_WRITE_ACCESSORY_ID}-${b2AssessmentIndex}`;
    const progressPercent = `${(questionNumber / B2_ASSESSMENT_TOTAL) * 100}%`;
    const assessmentItalian = personalizeText(question.italian || '');
    const assessmentEnglish = personalizeText(question.english || '');
    const acceptedItalianTargets = (question.acceptedItalian || [question.italian])
      .map(target => personalizeText(target || ''))
      .filter(Boolean);

    const isAcceptedB2WrittenAnswer = answer =>
      acceptedItalianTargets.some(target =>
        isAcceptableItalianAnswer(answer, target)
      );

    const submitBuildAnswer = () => {
      if (b2AssessmentBuildAnswer.length === 0) return;
      const answer = normalizeAnswerText(b2AssessmentBuildAnswer.join(' '));
      Haptics.selectionAsync();
      finishB2AssessmentAnswer(isAcceptableItalianAnswer(answer, assessmentItalian));
    };

    const submitWriteAnswer = () => {
      if (!b2AssessmentInput.trim()) return;
      const answer = normalizeAnswerText(b2AssessmentInput);
      Haptics.selectionAsync();
      finishB2AssessmentAnswer(isAcceptedB2WrittenAnswer(answer));
    };

    const submitChoice = (choice, target) => {
      Haptics.selectionAsync();
      finishB2AssessmentAnswer(choice === target);
    };

    const addAssessmentTile = (tile, tileIndex) => {
      setB2AssessmentBuildAnswer(prev => [...prev, tile]);
      setB2AssessmentBuildTiles(prev =>
        prev.filter((_, index) => index !== tileIndex)
      );
    };

    const removeAssessmentTile = (tile, answerIndex) => {
      setB2AssessmentBuildAnswer(prev =>
        prev.filter((_, index) => index !== answerIndex)
      );
      setB2AssessmentBuildTiles(prev => [...prev, tile]);
    };

    return (
      <View style={styles.outerWrapper}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <PinnedScrollView
            contentContainerStyle={styles.a1AssessmentScreen}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.a1AssessmentHeader}>
              <View>
                <Text style={styles.a1AssessmentHeaderLabel}>B2 FINAL ASSESSMENT</Text>
                <Text style={styles.a1AssessmentHeaderProgress}>
                  Question {questionNumber} of {B2_ASSESSMENT_TOTAL}
                </Text>
              </View>
              <BackButton
                onPress={() => {
                  setB2AssessmentQuestions([]);
                  resetB2AssessmentInteraction(null);
                  setCurrentScreen('dashboard');
                }}
              >
                <Text style={styles.a1AssessmentExit}>EXIT</Text>
              </BackButton>
            </View>

            <View style={styles.a1AssessmentProgressTrack}>
              <View
                style={[
                  styles.a1AssessmentProgressFill,
                  { width: progressPercent },
                ]}
              />
            </View>

            <Text style={styles.a1AssessmentTypeLabel}>
              {question.type === 'vocabulary'
                ? 'VOCABULARY'
                : question.type === 'build'
                  ? 'BUILD'
                  : question.type === 'write'
                    ? 'WRITE'
                    : 'LISTENING'}
            </Text>

            {question.type === 'vocabulary' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>
                    {question.direction === 'it-en'
                      ? 'Choose the English meaning.'
                      : 'Choose the Italian.'}
                  </Text>
                  <Text style={styles.a1AssessmentMainPrompt}>{question.prompt}</Text>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.answer)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            {question.type === 'build' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Build the Italian sentence.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>

                  <View style={styles.answerArea}>
                    {b2AssessmentBuildAnswer.length === 0 ? (
                      <Text style={styles.answerPlaceholder}>Tap the words in the correct order</Text>
                    ) : (
                      <View style={styles.tileWrap}>
                        {b2AssessmentBuildAnswer.map((tile, index) => (
                          <TouchableOpacity
                            key={`b2-answer-${tile}-${index}`}
                            style={styles.answerTile}
                            onPress={() => removeAssessmentTile(tile, index)}
                          >
                            <Text style={styles.answerTileText}>{tile}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.tileWrap}>
                  {b2AssessmentBuildTiles.map((tile, index) => (
                    <TouchableOpacity
                      key={`b2-tile-${tile}-${index}`}
                      style={styles.wordTile}
                      onPress={() => addAssessmentTile(tile, index)}
                    >
                      <Text style={styles.wordTileText}>{tile}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    b2AssessmentBuildAnswer.length === 0 && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={b2AssessmentBuildAnswer.length === 0}
                  onPress={submitBuildAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'write' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Write this in Italian.</Text>
                  <Text style={styles.a1AssessmentEnglishPrompt}>{assessmentEnglish}</Text>
                </View>

                <TextInput
                  key={`b2-assessment-write-${b2AssessmentIndex}`}
                  ref={b2AssessmentInputRef}
                  style={styles.a1AssessmentTextInput}
                  value={b2AssessmentInput}
                  onChangeText={setB2AssessmentInput}
                  onSelectionChange={({ nativeEvent }) =>
                    setB2AssessmentInputSelection(nativeEvent.selection)
                  }
                  selection={b2AssessmentInputSelection}
                  placeholder="Scrivi in italiano..."
                  placeholderTextColor="#A69D91"
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="off"
                  textContentType="none"
                  autoFocus
                  inputAccessoryViewID={
                    Platform.OS === 'ios' ? assessmentWriteAccessoryId : undefined
                  }
                  returnKeyType="done"
                  onSubmitEditing={submitWriteAnswer}
                />

                {Platform.OS === 'ios' ? (
                <InputAccessoryView key={assessmentWriteAccessoryId} nativeID={assessmentWriteAccessoryId}>
                  <View style={styles.accentKeyboardBar}>
                    {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                      <TouchableOpacity
                        key={character}
                        style={styles.accentKey}
                        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        onPress={() => insertB2AssessmentCharacter(character)}
                      >
                        <Text style={styles.accentKeyText}>{character}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </InputAccessoryView>
              ) : (
                <View style={styles.accentKeyboardFallback}>
                  {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                    <TouchableOpacity
                      key={character}
                      style={styles.accentKey}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                      onPress={() => insertB2AssessmentCharacter(character)}
                    >
                      <Text style={styles.accentKeyText}>{character}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

                <TouchableOpacity
                  style={[
                    styles.practicePrimaryButton,
                    !b2AssessmentInput.trim() && styles.a1AssessmentButtonDisabled,
                  ]}
                  disabled={!b2AssessmentInput.trim()}
                  onPress={submitWriteAnswer}
                >
                  <Text style={styles.practicePrimaryButtonText}>SUBMIT</Text>
                </TouchableOpacity>
              </>
            ) : null}

            {question.type === 'listening' ? (
              <>
                <View style={styles.a1AssessmentPromptCard}>
                  <Text style={styles.a1AssessmentInstruction}>Listen and choose the meaning.</Text>
                  <TouchableOpacity
                    style={styles.a1AssessmentListenButton}
                    onPress={() => speakItalian(assessmentItalian)}
                  >
                    <Image source={APP_SPEAKER} style={styles.a1AssessmentSpeakerIcon} resizeMode="contain" />
                    <Text style={styles.a1AssessmentListenText}>PLAY AUDIO</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.a1AssessmentChoices}>
                  {question.choices.map((choice, index) => (
                    <TouchableOpacity
                      key={`${choice}-${index}`}
                      style={styles.a1AssessmentChoice}
                      onPress={() => submitChoice(choice, question.english)}
                    >
                      <Text style={styles.a1AssessmentChoiceText}>{choice}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            <Text style={styles.a1AssessmentNoFeedback}>
              Answers are scored silently until the assessment ends.
            </Text>
          </PinnedScrollView>

        </KeyboardAvoidingView>
      </View>
    );
  }

  // --- B2 ASSESSMENT FAILED ---
  if (currentScreen === 'b2AssessmentFailed') {
    const percentage = Math.round((b2AssessmentScore / B2_ASSESSMENT_TOTAL) * 100);

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={[styles.a1AssessmentResultScreen, { flex: 0, flexGrow: 1, paddingTop: 54 }]}
            showsVerticalScrollIndicator={false}
          >
            {renderResultBackHeader()}
            <View style={styles.a1AssessmentFailMark}>
              <Text style={styles.a1AssessmentFailMarkText}>×</Text>
            </View>
            <Text style={styles.a1AssessmentEyebrow}>B2 ASSESSMENT NOT PASSED</Text>
            <Text style={styles.a1AssessmentResultTitle}>Review and try again</Text>
            <Text style={styles.a1AssessmentResultScore}>
              {b2AssessmentScore} / {B2_ASSESSMENT_TOTAL} · {percentage}%
            </Text>
            <Text style={styles.a1AssessmentResultText}>
              You need 40 correct answers to earn the B2 medal. This attempt has ended; all 30 completed B2 lessons remain available for review before you start a new randomized test.
            </Text>

            <View style={styles.a1AssessmentPassRequirement}>
              <Text style={styles.a1AssessmentPassRequirementLabel}>PASS MARK</Text>
              <Text style={styles.a1AssessmentPassRequirementValue}>40 / 50 · 80%</Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- SCREEN 1: WORD STUDY MODE ---
  if (currentScreen === 'learnWords') {
    const lessonConfig = A2_LESSON_CONFIG[selectedCategory];
    const studyLimit = lessonConfig?.learn ?? 10;
    const quickCheckCount = lessonConfig?.quick ?? 8;

    const studyWords = words
      .filter(w => w.category === selectedCategory)
      .slice(0, studyLimit);
    const currentWord = studyWords[wordIndex] || studyWords[0];

    const startQuickCheck = () => {
      const learnedWords = studyWords.slice(0, studyLimit);
      const sample = shuffleArray(learnedWords).slice(
        0,
        Math.min(quickCheckCount, learnedWords.length)
      );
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
        {renderDailyGoalPopup()}
        <View style={styles.container}>
          <View style={styles.studyScreen}>

            <View style={styles.studyHeader}>
              <BackButton
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={confirmExitLesson}
              >
                <Text style={styles.studyBack}>‹</Text>
              </BackButton>

              <Text style={styles.studyProgress}>
                LEARN · {wordIndex + 1}/{studyWords.length}
              </Text>

              <TouchableOpacity onPress={() => setIsMuted(!isMuted)}>
                <Text style={styles.studySoundToggle}>
                  {isMuted ? 'Muted' : 'Sound'}
                </Text>
              </TouchableOpacity>
            </View>

            {A2_LESSON_INTROS[selectedCategory] && wordIndex === 0 ? (
              <View style={styles.a2GrammarIntro}>
                <Text style={styles.a2GrammarIntroLabel}>{A2_LESSON_INTROS[selectedCategory].label}</Text>
                <Text style={styles.a2GrammarIntroPattern}>{A2_LESSON_INTROS[selectedCategory].pattern}</Text>
                <Text style={styles.a2GrammarIntroText}>{A2_LESSON_INTROS[selectedCategory].text}</Text>
              </View>
            ) : null}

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

            {selectedCategory === 'Everyday Essentials' &&
            wordIndex === 0 &&
            !completedModules.includes('Everyday Essentials') ? (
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
        recordLessonReviewResult('words', targetWord, 'correct');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        speakWord(targetWord);
      } else {
        recordLessonReviewResult('words', targetWord, 'incorrect', {
          errorType: 'vocabulary',
          userAnswer: choice?.english || choice?.italian || '',
          targetAnswer: targetWord?.english || '',
        });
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

      const builderCount =
        A2_LESSON_CONFIG[selectedCategory]?.build ?? 8;

      const initialBuilderQueue = moduleSentences
        .slice(0, builderCount)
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
      setBuilderMistakeHint(null);
      setWordOrderHintLevel(0);
      setCurrentScreen('buildSentences');
    };

    return (
      <View style={styles.outerWrapper}>
        {renderDailyGoalPopup()}
        <View style={styles.container}>
          <View style={styles.recognitionScreen}>

            <View style={styles.studyHeader}>
              <BackButton
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={confirmExitLesson}
              >
                <Text style={styles.studyBack}>‹</Text>
              </BackButton>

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

              <TouchableOpacity
                style={styles.recognitionWordTouch}
                onPress={() => speakWord(targetWord)}
              >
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

    const revealGrammarNote = (grammarInfo, { fromLongPress = false } = {}) => {
      if (!grammarInfo) return;

      seenGrammarNotesRef.current.add(grammarInfo.key);
      setActiveGrammarNote({
        token: grammarInfo.key,
        note: grammarInfo.note,
      });

      if (fromLongPress) {
        Haptics.selectionAsync();
      }
    };

    const maybeIntroduceGrammar = (grammarInfo) => {
      if (!grammarInfo || seenGrammarNotesRef.current.has(grammarInfo.key)) return;

      revealGrammarNote(grammarInfo);

      // Teach the interaction only once, in the first A1 lesson. After this,
      // underlined grammar remains available without repeatedly interrupting taps.
      if (
        selectedCategory === 'Everyday Essentials' &&
        !completedModules.includes('Everyday Essentials') &&
        !grammarCoachShownRef.current
      ) {
        grammarCoachShownRef.current = true;
        setShowGrammarLongPressCoach(true);
      }
    };

    const handleGrammarLongPress = (grammarInfo) => {
      if (!grammarInfo) return;
      grammarLongPressRef.current = true;
      revealGrammarNote(grammarInfo, { fromLongPress: true });
    };

    const finishGrammarPress = () => {
      if (!grammarLongPressRef.current) return;

      // Give React Native's press event time to fire so a long press does not
      // accidentally also add/remove the word.
      setTimeout(() => {
        grammarLongPressRef.current = false;
      }, 300);
    };

    const consumeLongPressIfNeeded = () => {
      if (!grammarLongPressRef.current) return false;
      grammarLongPressRef.current = false;
      return true;
    };

    const addTile = (tile, tileIndex) => {
      if (builderFeedback) return;

      const grammarInfo = getGrammarInfo(tile);
      maybeIntroduceGrammar(grammarInfo);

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

      const correct = isAcceptableItalianAnswer(normalizedAnswer, normalizedTarget);

      if (correct) {
        recordLessonReviewResult('build', currentSentence, 'correct');
        setBuilderFeedback('correct');
        setBuilderMistakeHint(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        speakItalian(currentItalian);
      } else {
        const missingGrammar = getMissingGrammarHint(
          currentItalian,
          builderAnswer
        );
        const orderHint = getWordOrderHintForSentence(
          currentSentence.italian,
          builderRound + 1
        );

        const buildMistake = analyzeItalianMistake(normalizedAnswer, normalizedTarget);
        recordLessonReviewResult('build', currentSentence, 'incorrect', {
          errorType: buildMistake?.type || (missingGrammar ? 'grammar' : orderHint ? 'word_order' : 'build'),
          userAnswer: builderAnswer.join(' '),
          targetAnswer: currentItalian,
          hint: buildMistake ? getProgressiveMistakeHint(buildMistake, builderRound + 1) : null,
        });

        setBuilderMistakeHint(
          buildMistake ? getProgressiveMistakeHint(buildMistake, builderRound + 1) : null
        );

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
          seenGrammarNotesRef.current.add(missingGrammar.key);
          setActiveGrammarNote({
            token: missingGrammar.key,
            note: missingGrammar.note,
          });
          setWordOrderHint(orderHint || null);
          if (orderHint) setWordOrderHintLevel(prev => prev + 1);
        } else if (orderHint) {
          setWordOrderHint(orderHint);
          setWordOrderHintLevel(prev => prev + 1);
        }

        setBuilderFeedback('incorrect');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    };


    const nextBuiltSentence = () => {
      setShowGrammarLongPressCoach(false);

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


    const acceptedBuildVariantNote =
      builderFeedback === 'correct'
        ? getAcceptedItalianAnswerNote(builderAnswer.join(' '), currentItalian)
        : null;

    return (
      <View style={styles.outerWrapper}>
        {renderDailyGoalPopup()}
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.practiceScreen}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.studyHeader}>
              <BackButton
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={confirmExitLesson}
              >
                <Text style={styles.studyBack}>‹</Text>
              </BackButton>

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
                            if (consumeLongPressIfNeeded()) return;
                            removeAnswerWord(word, index);
                          }}
                          onLongPress={
                            grammarInfo
                              ? () => handleGrammarLongPress(grammarInfo)
                              : undefined
                          }
                          onPressOut={finishGrammarPress}
                          delayLongPress={450}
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
                    onPress={() => {
                      if (consumeLongPressIfNeeded()) return;
                      addTile(word, index);
                    }}
                    onLongPress={
                      grammarInfo
                        ? () => handleGrammarLongPress(grammarInfo)
                        : undefined
                    }
                    onPressOut={finishGrammarPress}
                    delayLongPress={450}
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

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={builderFeedback ? nextBuiltSentence : checkBuiltSentence}
            >
              <Text style={styles.practicePrimaryButtonText}>
                {!builderFeedback
                  ? 'CHECK'
                  : builderFeedback === 'correct' &&
                      builderIndex === builderQueue.length - 1 &&
                      builderRetryQueue.length === 0
                    ? 'Write Sentences'
                    : builderIndex === builderQueue.length - 1 &&
                        builderRetryQueue.length > 0
                      ? 'Retry Missed'
                      : 'Next Sentence'}
              </Text>
            </TouchableOpacity>

            <View style={styles.practiceBelowActionArea}>
              {activeGrammarNote && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.grammarNoteCard}
                  onPress={() => {
                    setActiveGrammarNote(null);
                    setShowGrammarLongPressCoach(false);
                  }}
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

              {showGrammarLongPressCoach && activeGrammarNote ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.grammarLongPressCoach,
                    { opacity: grammarCoachOpacity },
                  ]}
                >
                  <Text style={styles.grammarLongPressCoachLabel}>PRESS & HOLD</Text>
                  <Text style={styles.grammarLongPressCoachText}>
                    Underlined words have extra grammar info. Long press them anytime to see it again.
                  </Text>
                </Animated.View>
              ) : null}

              {wordOrderHint && (
                <View style={styles.wordOrderHintCard}>
                  <Text style={styles.wordOrderHintLabel}>WORD ORDER</Text>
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

              {builderFeedback === 'incorrect' && builderMistakeHint && !wordOrderHint && !activeGrammarNote ? (
                <View style={styles.writingHintBox}>
                  <Text style={styles.writingHintLabel}>TRY AGAIN</Text>
                  <Text style={styles.writingHintText}>{builderMistakeHint}</Text>
                </View>
              ) : null}

              {builderFeedback === 'correct' && acceptedBuildVariantNote ? (
                <View style={styles.sentenceInsightCard}>
                  <Text style={styles.sentenceInsightLabel}>NATURAL ALTERNATIVE</Text>
                  <Text style={styles.sentenceInsightText}>{acceptedBuildVariantNote}</Text>
                </View>
              ) : null}

              {builderFeedback === 'correct' && sentenceInsight ? (
                <View style={styles.sentenceInsightCard}>
                  <Text style={styles.sentenceInsightLabel}>WHY THIS WORKS</Text>
                  <Text style={styles.sentenceInsightText}>{sentenceInsight}</Text>
                </View>
              ) : null}
            </View>

          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- SCREEN 4: SENTENCE WRITING ---
  if (currentScreen === 'sentenceWriting') {
    const builderCount =
      A2_LESSON_CONFIG[selectedCategory]?.build ?? 8;

    const writingCount =
      A2_LESSON_CONFIG[selectedCategory]?.write ??
        (selectedCategory === 'Everyday Essentials'
          ? 2
          : selectedCategory === 'Food & Drink' || selectedCategory === 'People & Family'
            ? 3
            : 5);

    const writingSet = moduleSentences.slice(
      builderCount,
      builderCount + writingCount
    );
    const currentSentence = writingSet[writingIndex] || writingSet[0];
    const currentItalian = personalizeText(currentSentence?.italian || '');
    const currentEnglish = personalizeText(currentSentence?.english || '');
    const sentenceInsight = getSentenceInsight(currentItalian);
    const lessonWriteAccessoryId = `${LESSON_WRITE_ACCESSORY_ID}-${String(selectedCategory || 'lesson').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${writingIndex}`;
    const acceptedWriteVariantNote =
      feedback === 'correct'
        ? getAcceptedItalianAnswerNote(userInput, currentItalian)
        : null;

    const checkAnswer = () => {
      const cleanUser = normalizeAnswerText(userInput);
      const cleanTarget = normalizeAnswerText(currentItalian);

      if (cleanUser === cleanTarget || isAcceptableItalianAnswer(cleanUser, cleanTarget)) {
        recordLessonReviewResult('write', currentSentence, 'correct');
        setWritingHint(null);
        setWritingAttemptCount(0);
        setFeedback('correct');
        speakItalian(currentItalian);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        const nextAttempt = writingAttemptCount + 1;
        const writingMistake = analyzeItalianMistake(userInput, currentItalian);
        recordLessonReviewResult('write', currentSentence, 'incorrect', {
          errorType: writingMistake?.type || 'writing',
          userAnswer: userInput,
          targetAnswer: currentItalian,
          hint: getProgressiveMistakeHint(writingMistake, nextAttempt),
        });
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

        // Keep the learner's attempt in place so TRY AGAIN means edit/correct,
        // not retype the entire sentence from scratch.
        const cursorPosition = userInput.length;
        setInputSelection({ start: cursorPosition, end: cursorPosition });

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
        const readingStory = READING_STORIES[selectedCategory];

        setFeedback(null);
        setWritingHint(null);
        setWritingAttemptCount(0);
        setUserInput('');
        setInputSelection({ start: 0, end: 0 });

        if (readingStory) {
          setReadingQuestionIndex(0);
          setReadingSelectedIndex(null);
          setReadingScore(0);
          setReadingShowStory(false);
          setCurrentScreen('readingStory');
          return;
        }

        const moduleWasAlreadyComplete = completedModules.includes(selectedCategory);
        const nextCompletedModules = moduleWasAlreadyComplete
          ? completedModules
          : [...completedModules, selectedCategory];

        if (!moduleWasAlreadyComplete) {
          setCompletedModules(nextCompletedModules);
        }

        // Completing all A1 sections unlocks the final assessment.
        // The full A1 medal is awarded only after the learner passes that assessment.
        setShowA1Completion(false);
        setCurrentScreen('sectionComplete');
      }
    };

    return (
      <View style={styles.outerWrapper}>
        {renderDailyGoalPopup()}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <PinnedScrollView
            contentContainerStyle={styles.practiceScreen}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.studyHeader}>
              <BackButton
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={confirmExitLesson}
              >
                <Text style={styles.studyBack}>‹</Text>
              </BackButton>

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
                key={`lesson-write-input-${lessonWriteAccessoryId}`}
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
                autoCapitalize="sentences"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                textContentType="none"
                autoFocus
                inputAccessoryViewID={
                  Platform.OS === 'ios' ? lessonWriteAccessoryId : undefined
                }
              />

              {Platform.OS === 'ios' ? (
                <InputAccessoryView key={lessonWriteAccessoryId} nativeID={lessonWriteAccessoryId}>
                  <View style={styles.accentKeyboardBar}>
                    {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                      <TouchableOpacity
                        key={character}
                        style={styles.accentKey}
                        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        onPress={() => insertItalianCharacter(character)}
                      >
                        <Text style={styles.accentKeyText}>{character}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </InputAccessoryView>
              ) : (
                <View style={styles.accentKeyboardFallback}>
                  {['à', 'è', 'é', 'ì', 'ò', 'ù'].map(character => (
                    <TouchableOpacity
                      key={character}
                      style={styles.accentKey}
                      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                      onPress={() => insertItalianCharacter(character)}
                    >
                      <Text style={styles.accentKeyText}>{character}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={feedback ? continueWriting : checkAnswer}
            >
              <Text style={styles.practicePrimaryButtonText}>
                {!feedback
                  ? 'CHECK'
                  : feedback === 'incorrect'
                    ? 'TRY AGAIN'
                    : writingIndex === writingSet.length - 1
                      ? READING_STORIES[selectedCategory]
                        ? 'Continue to Reading'
                        : 'Finish Module'
                      : 'Next Sentence'}
              </Text>
            </TouchableOpacity>

            <View style={styles.practiceBelowActionArea}>
              {feedback === 'incorrect' && writingHint ? (
                <View style={styles.writingHintBox}>
                  <Text style={styles.writingHintLabel}>HINT</Text>
                  <Text style={styles.writingHintText}>{writingHint}</Text>
                </View>
              ) : null}

              {feedback === 'correct' && acceptedWriteVariantNote ? (
                <View style={styles.sentenceInsightCard}>
                  <Text style={styles.sentenceInsightLabel}>NATURAL ALTERNATIVE</Text>
                  <Text style={styles.sentenceInsightText}>{acceptedWriteVariantNote}</Text>
                </View>
              ) : null}

              {feedback === 'correct' && sentenceInsight ? (
                <View style={styles.sentenceInsightCard}>
                  <Text style={styles.sentenceInsightLabel}>WHY THIS WORKS</Text>
                  <Text style={styles.sentenceInsightText}>{sentenceInsight}</Text>
                </View>
              ) : null}
            </View>

          </PinnedScrollView>

        </KeyboardAvoidingView>
      </View>
    );
  }

  // --- SHORT READING: PASSAGE ---
  if (currentScreen === 'readingStory') {
    const story = READING_STORIES[selectedCategory];

    if (!story) return null;

    return (
      <View style={styles.outerWrapper}>
        {renderDailyGoalPopup()}
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.readingScreen}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.studyHeader}>
              <BackButton
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={confirmExitLesson}
              >
                <Text style={styles.studyBack}>‹</Text>
              </BackButton>

              <Text style={styles.studyProgress}>READING · {story.level}</Text>

              <View style={styles.readingHeaderSpacer} />
            </View>

            <Text style={styles.readingEyebrow}>SHORT READING</Text>
            <Text style={styles.readingTitle}>{story.title}</Text>
            <Text style={styles.readingIntro}>
              {story.intro || 'Read the whole text once before answering. You can reopen it while answering the questions.'}
            </Text>

            <View style={styles.readingStoryCard}>
              <Text style={styles.readingStoryText}>{story.text}</Text>
            </View>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => {
                setReadingQuestionIndex(0);
                setReadingSelectedIndex(null);
                setReadingScore(0);
                setReadingShowStory(false);
                setCurrentScreen('readingComprehension');
              }}
            >
              <Text style={styles.practicePrimaryButtonText}>CHECK UNDERSTANDING</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- SHORT READING: COMPREHENSION ---
  if (currentScreen === 'readingComprehension') {
    const story = READING_STORIES[selectedCategory];

    if (!story) return null;

    const question = story.questions[readingQuestionIndex];
    const answered = readingSelectedIndex !== null;
    const selectedCorrect =
      answered && readingSelectedIndex === question.answer;

    const chooseReadingAnswer = (index) => {
      if (answered) return;
      setReadingSelectedIndex(index);

      if (index === question.answer) {
        setReadingScore(prev => prev + 1);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
    };

    const continueReadingQuestion = () => {
      const isLast = readingQuestionIndex >= story.questions.length - 1;

      if (isLast) {
        setCurrentScreen('readingResult');
        return;
      }

      setReadingQuestionIndex(prev => prev + 1);
      setReadingSelectedIndex(null);
      setReadingShowStory(false);
    };

    return (
      <View style={styles.outerWrapper}>
        {renderDailyGoalPopup()}
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.readingScreen}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.studyHeader}>
              <BackButton
                style={styles.studyBackButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={confirmExitLesson}
              >
                <Text style={styles.studyBack}>‹</Text>
              </BackButton>

              <Text style={styles.studyProgress}>
                COMPREHENSION · {readingQuestionIndex + 1}/{story.questions.length}
              </Text>

              <View style={styles.readingHeaderSpacer} />
            </View>

            <TouchableOpacity
              style={styles.readingStoryToggle}
              activeOpacity={0.8}
              onPress={() => setReadingShowStory(prev => !prev)}
            >
              <Text style={styles.readingStoryToggleText}>
                {readingShowStory ? 'HIDE STORY' : 'VIEW STORY'}
              </Text>
              <Text style={styles.readingStoryToggleChevron}>
                {readingShowStory ? '⌃' : '⌄'}
              </Text>
            </TouchableOpacity>

            {readingShowStory ? (
              <View style={styles.readingReferenceCard}>
                <Text style={styles.readingReferenceTitle}>{story.title}</Text>
                <Text style={styles.readingReferenceText}>{story.text}</Text>
              </View>
            ) : null}

            <View style={styles.readingQuestionCard}>
              <Text style={styles.readingQuestionLabel}>{question.type || 'UNDERSTANDING'}</Text>
              <Text style={styles.readingQuestionText}>{question.prompt}</Text>
            </View>

            <View style={styles.readingChoices}>
              {question.choices.map((choice, index) => {
                const isSelected = readingSelectedIndex === index;
                const isCorrectChoice = answered && index === question.answer;
                const isIncorrectSelected =
                  answered && isSelected && index !== question.answer;

                return (
                  <TouchableOpacity
                    key={`${choice}-${index}`}
                    style={[
                      styles.readingChoice,
                      isCorrectChoice && styles.readingChoiceCorrect,
                      isIncorrectSelected && styles.readingChoiceIncorrect,
                    ]}
                    activeOpacity={answered ? 1 : 0.78}
                    onPress={() => chooseReadingAnswer(index)}
                  >
                    <View
                      style={[
                        styles.readingChoiceMarker,
                        isCorrectChoice && styles.readingChoiceMarkerCorrect,
                        isIncorrectSelected && styles.readingChoiceMarkerIncorrect,
                      ]}
                    >
                      <Text style={styles.readingChoiceMarkerText}>
                        {String.fromCharCode(65 + index)}
                      </Text>
                    </View>
                    <Text style={styles.readingChoiceText}>{choice}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {answered ? (
              <View
                style={[
                  styles.readingFeedbackCard,
                  selectedCorrect
                    ? styles.readingFeedbackCardCorrect
                    : styles.readingFeedbackCardIncorrect,
                ]}
              >
                <Text style={styles.readingFeedbackLabel}>
                  {selectedCorrect ? 'CORRECT' : 'NOT QUITE'}
                </Text>
                <Text style={styles.readingFeedbackText}>
                  {story.evidenceLead || 'The text says:'} {question.evidence}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[
                styles.practicePrimaryButton,
                !answered && styles.readingButtonDisabled,
              ]}
              disabled={!answered}
              onPress={continueReadingQuestion}
            >
              <Text style={styles.practicePrimaryButtonText}>
                {readingQuestionIndex === story.questions.length - 1
                  ? 'SEE RESULT'
                  : 'NEXT QUESTION'}
              </Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- SHORT READING: RESULT ---
  if (currentScreen === 'readingResult') {
    const story = READING_STORIES[selectedCategory];

    if (!story) return null;

    const total = story.questions.length;
    const percentage = Math.round((readingScore / total) * 100);
    const strongResult = readingScore >= Math.ceil(total * 0.75);

    const completeReadingSection = () => {
      const moduleWasAlreadyComplete = completedModules.includes(selectedCategory);

      if (!moduleWasAlreadyComplete) {
        setCompletedModules([...completedModules, selectedCategory]);
      }

      setShowA1Completion(false);
      setReadingQuestionIndex(0);
      setReadingSelectedIndex(null);
      setReadingScore(0);
      setReadingShowStory(false);
      setCurrentScreen('sectionComplete');
    };

    const readAgain = () => {
      setReadingQuestionIndex(0);
      setReadingSelectedIndex(null);
      setReadingScore(0);
      setReadingShowStory(false);
      setCurrentScreen('readingStory');
    };

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={styles.readingResultScreen}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.studyHeader}>
              <BackButton style={styles.studyBackButton} onPress={readAgain}>
                <Text style={styles.studyBack}>‹</Text>
              </BackButton>
              <Text style={styles.studyProgress}>READING</Text>
              <View style={{ width: 48 }} />
            </View>
            <View style={styles.readingResultMark}>
              <Text style={styles.readingResultMarkText}>
                {strongResult ? '✓' : '↺'}
              </Text>
            </View>

            <Text style={styles.readingEyebrow}>READING COMPLETE</Text>
            <Text style={styles.readingResultTitle}>{story.title}</Text>
            <Text style={styles.readingResultScore}>
              {readingScore} / {total} · {percentage}%
            </Text>

            <Text style={styles.readingResultText}>
              {readingScore === total
                ? 'You understood every question on the first pass.'
                : strongResult
                  ? 'Good comprehension. Review the evidence from anything you missed and keep going.'
                  : 'This passage is worth another read. Focus on the details that answer each question.'}
            </Text>

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={completeReadingSection}
            >
              <Text style={styles.practicePrimaryButtonText}>CONTINUE</Text>
            </TouchableOpacity>

            {readingScore < total ? (
              <TouchableOpacity
                style={styles.readingSecondaryButton}
                onPress={readAgain}
              >
                <Text style={styles.readingSecondaryButtonText}>READ AGAIN</Text>
              </TouchableOpacity>
            ) : null}
          </PinnedScrollView>
        </View>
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

    const a2PastExperienceSections = [
      'Yesterday & Recent Events',
      'Going Places',
      'Asking About the Past',
      'Life Experiences',
      'Telling What Happened',
    ];

    const a2OpinionsInteractionSections = [
      'Opinions & Preferences',
      'Comparisons',
      'Suggestions & Invitations',
      'Everyday Problems',
      'Explaining Choices',
    ];

    const a2FutureArrangementSections = [
      'Intentions & Near Future',
      'Future Simple',
      'Planning Together',
      'Appointments & Changes',
      'Predictions & Possibilities',
    ];

    const a2PastHabitsBackgroundSections = [
      'When I Was Younger',
      'Past Routines',
      'What Things Were Like',
      'While It Was Happening',
      'Background vs Completed Events',
    ];

    const a2ProblemsSolutionsSections = [
      'Hotel & Accommodation',
      'Lost Things & Documents',
      'Transport Problems',
      'Pharmacy & Feeling Unwell',
      'Asking for Help & Solutions',
    ];

    const a2TravelStoriesSections = [
      'Trips & Travel Memories',
      'Important Life Events',
      'Reactions & Feelings',
      'Telling a Story Clearly',
      'My A2 Story',
    ];

    const b1OpinionsReasonsSections = B1_OPINIONS_REASONS_SECTIONS;
    const b1ExperiencesStorytellingSections = B1_EXPERIENCES_STORYTELLING_SECTIONS;
    const b1WorkStudySections = B1_WORK_STUDY_SECTIONS;
    const b1TravelSituationsSections = B1_TRAVEL_SITUATIONS_SECTIONS;
    const b1RelationshipsSocialLifeSections = B1_RELATIONSHIPS_SOCIAL_LIFE_SECTIONS;
    const b1ProblemsAdviceDecisionsSections = B1_PROBLEMS_ADVICE_DECISIONS_SECTIONS;
    const b1MediaCultureSocietySections = B1_MEDIA_CULTURE_SOCIETY_SECTIONS;
    const b2NuancedOpinionsSections = B2_NUANCED_OPINIONS_ARGUMENTATION_SECTIONS;
    const b2ComplexNarrativesSections = B2_COMPLEX_NARRATIVES_EXPERIENCES_SECTIONS;
    const b2WorkProjectsSections = B2_WORK_PROJECTS_PROFESSIONAL_COMMUNICATION_SECTIONS;
    const b2RelationshipsIdentitySections = B2_RELATIONSHIPS_IDENTITY_SOCIAL_NUANCE_SECTIONS;
    const b2MediaCriticalThinkingSections = B2_MEDIA_INFORMATION_CRITICAL_THINKING_SECTIONS;
    const b2SocietyChangeSections = B2_SOCIETY_CHANGE_CONTEMPORARY_ISSUES_SECTIONS;

    const activeCollection =
      a2PastExperienceSections.includes(selectedCategory)
        ? 'Past & Experiences'
        : a2OpinionsInteractionSections.includes(selectedCategory)
          ? 'Opinions & Interaction'
          : a2FutureArrangementSections.includes(selectedCategory)
            ? 'Future & Arrangements'
            : a2PastHabitsBackgroundSections.includes(selectedCategory)
              ? 'Past Habits & Background'
              : a2ProblemsSolutionsSections.includes(selectedCategory)
                ? 'Everyday Problems & Solutions'
                : a2TravelStoriesSections.includes(selectedCategory)
                  ? 'Travel, Stories & Life Events'
                  : b1OpinionsReasonsSections.includes(selectedCategory)
                    ? 'Opinions, Reasons & Discussion'
                    : b1ExperiencesStorytellingSections.includes(selectedCategory)
                      ? 'Experiences & Storytelling'
                      : b1WorkStudySections.includes(selectedCategory)
                        ? 'Work & Study'
                        : b1TravelSituationsSections.includes(selectedCategory)
                          ? 'Travel & Situations'
                          : b1RelationshipsSocialLifeSections.includes(selectedCategory)
                            ? 'Relationships & Social Life'
                            : b1ProblemsAdviceDecisionsSections.includes(selectedCategory)
                              ? 'Problems, Advice & Decisions'
                              : b1MediaCultureSocietySections.includes(selectedCategory)
                                ? 'Media, Culture & Everyday Society'
                                : b2NuancedOpinionsSections.includes(selectedCategory)
                                  ? 'Nuanced Opinions & Argumentation'
                                  : b2ComplexNarrativesSections.includes(selectedCategory)
                                    ? 'Complex Narratives & Experiences'
                                    : b2WorkProjectsSections.includes(selectedCategory)
                                      ? 'Work, Projects & Professional Communication'
                                      : b2RelationshipsIdentitySections.includes(selectedCategory)
                                        ? 'Relationships, Identity & Social Nuance'
                                        : b2MediaCriticalThinkingSections.includes(selectedCategory)
                                          ? 'Media, Information & Critical Thinking'
                                          : b2SocietyChangeSections.includes(selectedCategory)
                                            ? 'Society, Change & Contemporary Issues'
                  : plansCommunicationSections.includes(selectedCategory)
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
      activeCollection === 'Past & Experiences'
        ? a2PastExperienceSections
        : activeCollection === 'Opinions & Interaction'
          ? a2OpinionsInteractionSections
          : activeCollection === 'Future & Arrangements'
            ? a2FutureArrangementSections
            : activeCollection === 'Past Habits & Background'
              ? a2PastHabitsBackgroundSections
              : activeCollection === 'Everyday Problems & Solutions'
                ? a2ProblemsSolutionsSections
                : activeCollection === 'Travel, Stories & Life Events'
                  ? a2TravelStoriesSections
                  : activeCollection === 'Opinions, Reasons & Discussion'
                    ? b1OpinionsReasonsSections
                    : activeCollection === 'Experiences & Storytelling'
                      ? b1ExperiencesStorytellingSections
                      : activeCollection === 'Work & Study'
                        ? b1WorkStudySections
                        : activeCollection === 'Travel & Situations'
                          ? b1TravelSituationsSections
                          : activeCollection === 'Relationships & Social Life'
                            ? b1RelationshipsSocialLifeSections
                            : activeCollection === 'Problems, Advice & Decisions'
                              ? b1ProblemsAdviceDecisionsSections
                              : activeCollection === 'Media, Culture & Everyday Society'
                                ? b1MediaCultureSocietySections
                                : activeCollection === 'Nuanced Opinions & Argumentation'
                                  ? b2NuancedOpinionsSections
                                  : activeCollection === 'Complex Narratives & Experiences'
                                    ? b2ComplexNarrativesSections
                                    : activeCollection === 'Work, Projects & Professional Communication'
                                      ? b2WorkProjectsSections
                                      : activeCollection === 'Relationships, Identity & Social Nuance'
                                        ? b2RelationshipsIdentitySections
                                        : activeCollection === 'Media, Information & Critical Thinking'
                                          ? b2MediaCriticalThinkingSections
                                          : activeCollection === 'Society, Change & Contemporary Issues'
                                            ? b2SocietyChangeSections
                  : activeCollection === 'Plans & Simple Communication'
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

    // Let the learner continue directly into the next lesson from the completion
    // screen instead of forcing a trip back to the dashboard between sections.
    const completedCourseLevel =
      A1_ALL_SECTIONS.includes(selectedCategory)
        ? 'A1'
        : A2_ALL_SECTIONS.includes(selectedCategory)
          ? 'A2'
          : B1_ALL_SECTIONS.includes(selectedCategory)
            ? 'B1'
            : B2_ALL_SECTIONS.includes(selectedCategory)
              ? 'B2'
              : null;

    const completedCourseSections =
      completedCourseLevel === 'A1'
        ? A1_ALL_SECTIONS
        : completedCourseLevel === 'A2'
          ? A2_ALL_SECTIONS
          : completedCourseLevel === 'B1'
            ? B1_ALL_SECTIONS
            : completedCourseLevel === 'B2'
              ? B2_ALL_SECTIONS
              : [];

    const completedSectionIndex = completedCourseSections.indexOf(selectedCategory);
    const nextSectionCategory =
      completedSectionIndex >= 0 && completedSectionIndex < completedCourseSections.length - 1
        ? completedCourseSections[completedSectionIndex + 1]
        : null;

    const finalAssessmentScreen =
      completedCourseLevel === 'A1'
        ? 'a1AssessmentIntro'
        : completedCourseLevel === 'A2'
          ? 'a2AssessmentIntro'
          : completedCourseLevel === 'B1'
            ? 'b1AssessmentIntro'
            : completedCourseLevel === 'B2'
              ? 'b2AssessmentIntro'
              : 'dashboard';

    const startSectionFromCompletion = category => {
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
      setReadingQuestionIndex(0);
      setReadingSelectedIndex(null);
      setReadingScore(0);
      setReadingShowStory(false);
      setCurrentScreen('learnWords');
    };

    const continueFromSectionComplete = () => {
      if (nextSectionCategory) {
        startSectionFromCompletion(nextSectionCategory);
        return;
      }

      setCurrentScreen(finalAssessmentScreen);
    };

    const remainingSections = Math.max(activeSections.length - completedCount, 0);
    const completionPercent = `${(completedCount / activeSections.length) * 100}%`;
    const earnedA1EssentialsBadge =
      activeCollection === 'A1 Essentials' &&
      completedCount === a1EssentialsSections.length;

    const earnedPastExperiencesBadge =
      activeCollection === 'Past & Experiences' &&
      completedCount === a2PastExperienceSections.length;

    const earnedOpinionsInteractionBadge =
      activeCollection === 'Opinions & Interaction' &&
      completedCount === a2OpinionsInteractionSections.length;

    const earnedFutureArrangementsBadge =
      activeCollection === 'Future & Arrangements' &&
      completedCount === a2FutureArrangementSections.length;

    const earnedPastHabitsBadge =
      activeCollection === 'Past Habits & Background' &&
      completedCount === a2PastHabitsBackgroundSections.length;

    const earnedEverydayProblemsBadge =
      activeCollection === 'Everyday Problems & Solutions' &&
      completedCount === a2ProblemsSolutionsSections.length;

    const earnedTravelStoriesBadge =
      activeCollection === 'Travel, Stories & Life Events' &&
      completedCount === a2TravelStoriesSections.length;

    const earnedB1OpinionsBadge =
      activeCollection === 'Opinions, Reasons & Discussion' &&
      completedCount === b1OpinionsReasonsSections.length;

    const earnedB1StorytellingBadge =
      activeCollection === 'Experiences & Storytelling' &&
      completedCount === b1ExperiencesStorytellingSections.length;

    const earnedB1WorkStudyBadge =
      activeCollection === 'Work & Study' &&
      completedCount === b1WorkStudySections.length;

    const earnedB1TravelSituationsBadge =
      activeCollection === 'Travel & Situations' &&
      completedCount === b1TravelSituationsSections.length;

    const earnedB1RelationshipsBadge =
      activeCollection === 'Relationships & Social Life' &&
      completedCount === b1RelationshipsSocialLifeSections.length;

    const earnedB1ProblemsBadge =
      activeCollection === 'Problems, Advice & Decisions' &&
      completedCount === b1ProblemsAdviceDecisionsSections.length;

    const earnedB1MediaBadge =
      activeCollection === 'Media, Culture & Everyday Society' &&
      completedCount === b1MediaCultureSocietySections.length;

    const earnedB2NuancedOpinionsBadge =
      activeCollection === 'Nuanced Opinions & Argumentation' &&
      completedCount === b2NuancedOpinionsSections.length;

    const earnedB2ComplexNarrativesBadge =
      activeCollection === 'Complex Narratives & Experiences' &&
      completedCount === b2ComplexNarrativesSections.length;

    const earnedB2WorkProjectsBadge =
      activeCollection === 'Work, Projects & Professional Communication' &&
      completedCount === b2WorkProjectsSections.length;

    const earnedB2RelationshipsBadge =
      activeCollection === 'Relationships, Identity & Social Nuance' &&
      completedCount === b2RelationshipsIdentitySections.length;

    const earnedB2MediaBadge =
      activeCollection === 'Media, Information & Critical Thinking' &&
      completedCount === b2MediaCriticalThinkingSections.length;

    const earnedB2SocietyBadge =
      activeCollection === 'Society, Change & Contemporary Issues' &&
      completedCount === b2SocietyChangeSections.length;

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
      activeCollection === 'Past & Experiences'
        ? APP_A2_PAST_BADGE
        : activeCollection === 'Opinions & Interaction'
          ? APP_A2_OPINIONS_BADGE
          : activeCollection === 'Future & Arrangements'
            ? APP_A2_FUTURE_BADGE
            : activeCollection === 'Past Habits & Background'
              ? APP_A2_PAST_HABITS_BADGE
              : activeCollection === 'Everyday Problems & Solutions'
                ? APP_A2_EVERYDAY_PROBLEMS_BADGE
                : activeCollection === 'Travel, Stories & Life Events'
                  ? APP_A2_TRAVEL_STORIES_BADGE
                  : activeCollection === 'Opinions, Reasons & Discussion'
                    ? APP_B1_OPINIONS_BADGE
                    : activeCollection === 'Experiences & Storytelling'
                      ? APP_B1_STORYTELLING_BADGE
                      : activeCollection === 'Work & Study'
                        ? APP_B1_WORK_STUDY_BADGE
                        : activeCollection === 'Travel & Situations'
                          ? APP_B1_TRAVEL_SITUATIONS_BADGE
                          : activeCollection === 'Relationships & Social Life'
                            ? APP_B1_RELATIONSHIPS_BADGE
                            : activeCollection === 'Problems, Advice & Decisions'
                              ? APP_B1_PROBLEMS_BADGE
                              : activeCollection === 'Media, Culture & Everyday Society'
                                ? APP_B1_MEDIA_BADGE
                                : activeCollection === 'Nuanced Opinions & Argumentation'
                                  ? APP_B2_NUANCED_BADGE
                                  : activeCollection === 'Complex Narratives & Experiences'
                                    ? APP_B2_COMPLEX_BADGE
                                    : activeCollection === 'Work, Projects & Professional Communication'
                                      ? APP_B2_WORK_PROJECTS_BADGE
                                      : activeCollection === 'Relationships, Identity & Social Nuance'
                                        ? APP_B2_RELATIONSHIPS_BADGE
                                        : activeCollection === 'Media, Information & Critical Thinking'
                                          ? APP_B2_MEDIA_BADGE
                                          : activeCollection === 'Society, Change & Contemporary Issues'
                                            ? APP_B2_SOCIETY_BADGE
                  : activeCollection === 'Plans & Simple Communication'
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
      activeCollection === 'Past & Experiences'
        ? 'Past & Experiences Badge'
        : activeCollection === 'Opinions & Interaction'
          ? 'Opinions & Interactions Badge'
          : activeCollection === 'Future & Arrangements'
            ? 'Future & Arrangements Badge'
            : activeCollection === 'Past Habits & Background'
              ? 'Past Habits & Background Badge'
              : activeCollection === 'Everyday Problems & Solutions'
                ? 'Everyday Problems & Solutions Badge'
                : activeCollection === 'Travel, Stories & Life Events'
                  ? 'Travel, Stories & Life Events Badge'
                  : activeCollection === 'Opinions, Reasons & Discussion'
                    ? 'Opinions, Reasons & Discussion Badge'
                    : activeCollection === 'Experiences & Storytelling'
                      ? 'Experiences & Storytelling Badge'
                      : activeCollection === 'Work & Study'
                        ? 'Work & Study Badge'
                        : activeCollection === 'Travel & Situations'
                          ? 'Travel & Situations Badge'
                          : activeCollection === 'Relationships & Social Life'
                            ? 'Relationships & Social Life Badge'
                            : activeCollection === 'Problems, Advice & Decisions'
                              ? 'Problems, Advice & Decisions Badge'
                              : activeCollection === 'Media, Culture & Everyday Society'
                                ? 'Media, Culture & Everyday Society Badge'
                                : activeCollection === 'Nuanced Opinions & Argumentation'
                                  ? 'Nuanced Opinions & Argumentation Badge'
                                  : activeCollection === 'Complex Narratives & Experiences'
                                    ? 'Complex Narratives & Experiences Badge'
                                    : activeCollection === 'Work, Projects & Professional Communication'
                                      ? 'Work, Projects & Professional Communication Badge'
                                      : activeCollection === 'Relationships, Identity & Social Nuance'
                                        ? 'Relationships, Identity & Social Nuance Badge'
                                        : activeCollection === 'Media, Information & Critical Thinking'
                                          ? 'Media, Information & Critical Thinking Badge'
                                          : activeCollection === 'Society, Change & Contemporary Issues'
                                            ? 'Society, Change & Contemporary Issues Badge'
                  : activeCollection === 'Plans & Simple Communication'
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
      activeCollection === 'Past & Experiences'
        ? earnedPastExperiencesBadge
        : activeCollection === 'Opinions & Interaction'
          ? earnedOpinionsInteractionBadge
          : activeCollection === 'Future & Arrangements'
            ? earnedFutureArrangementsBadge
            : activeCollection === 'Past Habits & Background'
              ? earnedPastHabitsBadge
              : activeCollection === 'Everyday Problems & Solutions'
                ? earnedEverydayProblemsBadge
                : activeCollection === 'Travel, Stories & Life Events'
                  ? earnedTravelStoriesBadge
                  : activeCollection === 'Opinions, Reasons & Discussion'
                    ? earnedB1OpinionsBadge
                    : activeCollection === 'Experiences & Storytelling'
                      ? earnedB1StorytellingBadge
                      : activeCollection === 'Work & Study'
                        ? earnedB1WorkStudyBadge
                        : activeCollection === 'Travel & Situations'
                          ? earnedB1TravelSituationsBadge
                          : activeCollection === 'Relationships & Social Life'
                            ? earnedB1RelationshipsBadge
                            : activeCollection === 'Problems, Advice & Decisions'
                              ? earnedB1ProblemsBadge
                              : activeCollection === 'Media, Culture & Everyday Society'
                                ? earnedB1MediaBadge
                                : activeCollection === 'Nuanced Opinions & Argumentation'
                                  ? earnedB2NuancedOpinionsBadge
                                  : activeCollection === 'Complex Narratives & Experiences'
                                    ? earnedB2ComplexNarrativesBadge
                                    : activeCollection === 'Work, Projects & Professional Communication'
                                      ? earnedB2WorkProjectsBadge
                                      : activeCollection === 'Relationships, Identity & Social Nuance'
                                        ? earnedB2RelationshipsBadge
                                        : activeCollection === 'Media, Information & Critical Thinking'
                                          ? earnedB2MediaBadge
                                          : activeCollection === 'Society, Change & Contemporary Issues'
                                            ? earnedB2SocietyBadge
                  : activeCollection === 'Plans & Simple Communication'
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

    const hasCollectionBadge = Boolean(collectionBadgeImage);

    if (showA1Completion || showA2Completion || showB1Completion || showB2Completion) {
      const completedLevel = showB2Completion ? 'B2' : showB1Completion ? 'B1' : showA2Completion ? 'A2' : 'A1';
      const completedLevelScore = showB2Completion
        ? b2AssessmentScore
        : showB1Completion
          ? b1AssessmentScore
          : showA2Completion
            ? a2AssessmentScore
            : a1AssessmentScore;
      const completedLevelTotal = showB2Completion
        ? B2_ASSESSMENT_TOTAL
        : showB1Completion
          ? B1_ASSESSMENT_TOTAL
          : showA2Completion
            ? A2_ASSESSMENT_TOTAL
            : A1_ASSESSMENT_TOTAL;
      const completedLevelSections = showB2Completion ? 30 : showB1Completion ? 35 : showA2Completion ? 30 : 28;

      return (
        <View style={styles.outerWrapper}>
          <View style={styles.container}>
            <PinnedScrollView
              contentContainerStyle={[styles.a1FullCompletionScreen, { flex: 0, flexGrow: 1, paddingTop: 54 }]}
              showsVerticalScrollIndicator={false}
            >
              {renderResultBackHeader()}
              <Text style={styles.a1FullCompletionEyebrow}>{completedLevel} MASTERY CONFIRMED</Text>

              <View style={styles.a1FullCompletionStage}>
                <Reanimated.Image
                  source={LEVEL_COMPLETION_BADGES[completedLevel]}
                  resizeMode="contain"
                  style={[styles.a1FullCompletionBadge, a1BadgeAnimatedStyle]}
                />
              </View>

              <Reanimated.View style={[styles.a1FullCompletionTextWrap, a1TextAnimatedStyle]}>
                <Text style={styles.a1FullCompletionTitle}>{completedLevel} Complete</Text>
                <Text style={styles.a1FullCompletionSubtitle}>
                  {showB2Completion
                    ? 'You passed the cumulative B2 assessment and earned the full Upper Intermediate medal.'
                    : showB1Completion
                      ? 'You passed the cumulative B1 assessment and earned the full Intermediate medal.'
                      : showA2Completion
                      ? 'You passed the cumulative A2 assessment and earned the full Elementary medal.'
                      : 'You passed the final assessment and earned the full Beginner medal.'}
                </Text>
              </Reanimated.View>

              <Reanimated.View style={[styles.a1FullCompletionSummary, a1SummaryAnimatedStyle]}>
                <View style={styles.a1FullCompletionStat}>
                  <Text style={styles.a1FullCompletionStatNumber}>
                    {completedLevelScore}/{completedLevelTotal}
                  </Text>
                  <Text style={styles.a1FullCompletionStatLabel}>FINAL SCORE</Text>
                </View>
                <View style={styles.a1FullCompletionDivider} />
                <View style={styles.a1FullCompletionStat}>
                  <Text style={styles.a1FullCompletionStatNumber}>{completedLevelSections}</Text>
                  <Text style={styles.a1FullCompletionStatLabel}>SECTIONS</Text>
                </View>
              </Reanimated.View>

              <Reanimated.View style={[styles.a1FullCompletionButtonWrap, a1ButtonAnimatedStyle]}>
                <TouchableOpacity
                  style={styles.practicePrimaryButton}
                  onPress={() => {
                    setShowA1Completion(false);
                    setShowA2Completion(false);
                    setShowB1Completion(false);
                    setShowB2Completion(false);
                    setCurrentScreen('dashboard');
                  }}
                >
                  <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
                </TouchableOpacity>
              </Reanimated.View>
            </PinnedScrollView>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView
            contentContainerStyle={[styles.sectionCompleteScreen, { flex: 0, flexGrow: 1, paddingTop: 54 }]}
            showsVerticalScrollIndicator={false}
          >
            {renderResultBackHeader()}
            <View style={styles.sectionCompleteCheck}>
              <Text style={styles.sectionCompleteCheckText}>✓</Text>
            </View>

            <Text style={styles.sectionCompleteEyebrow}>SECTION COMPLETE</Text>
            <Text style={styles.sectionCompleteTitle}>{selectedCategory}</Text>

            <Text style={styles.sectionCompleteSubtitle}>
              {activeCollection === 'Past & Experiences'
                ? selectedCategory === 'Yesterday & Recent Events'
                  ? 'You can now describe simple completed past actions with avere.'
                  : selectedCategory === 'Going Places'
                    ? 'You can now talk about where you went using passato prossimo with essere.'
                    : selectedCategory === 'Asking About the Past'
                      ? 'You can now ask someone what they did and where they went.'
                      : selectedCategory === 'Life Experiences'
                        ? 'You can now talk about things you have done, never done, or already done.'
                        : 'You can now connect completed events into a simple past narrative.'
                : activeCollection === 'Opinions & Interaction'
                  ? selectedCategory === 'Opinions & Preferences'
                    ? 'You can now give simple opinions and say what you prefer.'
                    : selectedCategory === 'Comparisons'
                      ? 'You can now compare people, things, and options more naturally.'
                      : selectedCategory === 'Suggestions & Invitations'
                        ? 'You can now make suggestions and respond to invitations more smoothly.'
                        : selectedCategory === 'Everyday Problems'
                          ? 'You can now explain simple problems and ask for practical help.'
                          : 'You can now give short reasons and explain your choices.'
                : activeCollection === 'Future & Arrangements'
                  ? selectedCategory === 'Intentions & Near Future'
                    ? 'You can now describe plans and intentions before they happen.'
                    : selectedCategory === 'Future Simple'
                      ? 'You can now talk about what you will do using the futuro semplice.'
                      : selectedCategory === 'Planning Together'
                        ? 'You can now ask about someone’s future plans and make plans together.'
                        : selectedCategory === 'Appointments & Changes'
                          ? 'You can now confirm, cancel, and change everyday arrangements.'
                          : 'You can now make simple predictions about weather, travel, and everyday events.'
                : activeCollection === 'Past Habits & Background'
                  ? selectedCategory === 'When I Was Younger'
                    ? 'You can now describe past situations and habits with the imperfetto.'
                    : selectedCategory === 'Past Routines'
                      ? 'You can now describe regular past routines with common imperfetto forms.'
                      : selectedCategory === 'What Things Were Like'
                        ? 'You can now describe past places, weather, feelings and background conditions.'
                        : selectedCategory === 'While It Was Happening'
                          ? 'You can now combine a background action with a completed event.'
                          : 'You can now choose between imperfetto and passato prossimo by meaning.'
                : activeCollection === 'Everyday Problems & Solutions'
                  ? selectedCategory === 'Hotel & Accommodation'
                    ? 'You can now explain common accommodation problems clearly.'
                    : selectedCategory === 'Lost Things & Documents'
                      ? 'You can now report a lost item and describe where you last had it.'
                      : selectedCategory === 'Transport Problems'
                        ? 'You can now deal with delays, cancellations and missed connections.'
                        : selectedCategory === 'Pharmacy & Feeling Unwell'
                          ? 'You can now explain common symptoms and understand basic pharmacy questions.'
                          : 'You can now ask for help and discuss a practical solution politely.'
                : activeCollection === 'Travel, Stories & Life Events'
                  ? selectedCategory === 'Trips & Travel Memories'
                    ? 'You can now describe a completed trip with more detail.'
                    : selectedCategory === 'Important Life Events'
                      ? 'You can now talk about several important events in your life.'
                      : selectedCategory === 'Reactions & Feelings'
                        ? 'You can now explain how an experience felt and how you reacted.'
                        : selectedCategory === 'Telling a Story Clearly'
                          ? 'You can now make the sequence of a short story easier to follow.'
                          : 'You have now practised the core grammar and communication skills of the full A2 course.'
                : activeCollection === 'Opinions, Reasons & Discussion'
                  ? selectedCategory === 'What I Think'
                    ? 'You can now express a more developed opinion and use common congiuntivo forms after opinion phrases.'
                    : selectedCategory === 'Agreeing & Disagreeing'
                      ? 'You can now react to another person’s view without sounding abrupt or repetitive.'
                      : selectedCategory === 'Giving Reasons'
                        ? 'You can now explain causes and consequences with several natural connectors.'
                        : selectedCategory === 'Contrasting Ideas'
                          ? 'You can now compare two sides of an issue and express contrast more clearly.'
                          : 'You can now combine opinions, reasons, reactions and contrasts into a short B1 discussion.'
                : activeCollection === 'Experiences & Storytelling'
                  ? selectedCategory === 'Memorable Experiences'
                    ? 'You can now introduce a personal experience and explain why it stands out in your memory.'
                    : selectedCategory === 'Setting the Scene'
                      ? 'You can now build a clearer background around the main event of a story.'
                      : selectedCategory === 'What Had Happened'
                        ? 'You can now use the trapassato prossimo to show what happened before another past event.'
                        : selectedCategory === 'Unexpected Turns'
                          ? 'You can now signal an unexpected change and explain how you reacted to it.'
                          : 'You can now combine background, earlier events, main events and reflection into a complete B1 story.'
                : activeCollection === 'Work & Study'
                  ? selectedCategory === 'Roles & Responsibilities'
                    ? 'You can now describe a work or study role through its main responsibilities and tasks.'
                    : selectedCategory === 'Experience & Skills'
                      ? 'You can now describe ongoing experience, completed experience and practical skills more precisely.'
                      : selectedCategory === 'Learning & Progress'
                        ? 'You can now explain what you are improving, what you find difficult and how you make progress.'
                        : selectedCategory === 'Deadlines & Priorities'
                          ? 'You can now explain deadlines, priorities and the order in which tasks need to be completed.'
                          : 'You can now connect details about your work or studies with natural B1 relative clauses.'
                : activeCollection === 'Travel & Situations'
                  ? selectedCategory === 'Planning & Booking'
                    ? 'You can now organize a booking and state travel preferences with more precise B1 language.'
                    : selectedCategory === 'Getting Information'
                      ? 'You can now ask for travel information using natural indirect questions.'
                      : selectedCategory === 'Requests & Arrangements'
                        ? 'You can now make polite requests and negotiate practical arrangements using the conditional.'
                        : selectedCategory === 'When Plans Change'
                          ? 'You can now explain realistic travel problems, conditions and alternative plans.'
                          : 'You can now report information, clarify options and explain how a travel situation was resolved.'
                : activeCollection === 'Relationships & Social Life'
                  ? selectedCategory === 'Meeting & Connecting'
                    ? 'You can now describe how people meet, connect and discover things they have in common.'
                    : selectedCategory === 'Friendship & Trust'
                      ? 'You can now talk about trust, support and the qualities that make a friendship strong.'
                      : selectedCategory === 'Keeping in Touch'
                        ? 'You can now explain how people stay connected and how contact changes over time.'
                        : selectedCategory === 'Misunderstandings & Making Up'
                          ? 'You can now describe a misunderstanding, an argument and how people resolve it.'
                          : 'You can now give a connected B1 description of how a relationship begins, develops and changes.'
                : activeCollection === 'Problems, Advice & Decisions'
                  ? selectedCategory === 'Dilemmas & Uncertainty'
                    ? 'You can now explain why a decision is difficult and describe uncertainty more precisely.'
                    : selectedCategory === 'Giving Advice'
                      ? 'You can now give softer, more natural advice with conditional forms and se fossi in te.'
                      : selectedCategory === 'Weighing the Options'
                        ? 'You can now compare options using criteria, factors, risks and short- or long-term effects.'
                        : selectedCategory === 'Making a Decision'
                          ? 'You can now explain how you reached a decision, rejected alternatives or changed your mind.'
                          : 'You can now reflect on a past decision, express regret and say what you could have done differently.'
                : activeCollection === 'Media, Culture & Everyday Society'
                  ? selectedCategory === 'News & Information'
                    ? 'You can now discuss news more critically by identifying sources, reporting information and checking reliability.'
                    : selectedCategory === 'Film, Music & Books'
                      ? 'You can now describe and evaluate a film, book or cultural work with more developed B1 language.'
                      : selectedCategory === 'Online Life'
                        ? 'You can now describe online habits and discuss privacy, content and how platforms influence what people see.'
                        : selectedCategory === 'Customs & Everyday Society'
                          ? 'You can now describe customs, traditions and general social behaviour using impersonal si.'
                          : 'You can now develop a B1 discussion about media, culture or an everyday social issue with examples and contrasts.'
                : activeCollection === 'Nuanced Opinions & Argumentation'
                  ? selectedCategory === 'Framing a Position'
                    ? 'You can now frame a B2 position by making its perspective, premises and central thesis explicit.'
                    : selectedCategory === 'Degrees of Certainty'
                      ? 'You can now qualify claims by expressing probability, doubt and different degrees of certainty.'
                      : selectedCategory === 'Building an Argument'
                        ? 'You can now build a structured argument by linking reasons, evidence and conclusions explicitly.'
                        : selectedCategory === 'Concession & Counterargument'
                          ? 'You can now acknowledge opposing points and respond with concessive structures without losing your position.'
                          : 'You can now defend a B2 viewpoint by responding to objections, clarifying limits and reformulating your conclusion.'
                : activeCollection === 'Complex Narratives & Experiences'
                  ? selectedCategory === 'Narrative Structure'
                    ? 'You can now structure a complex B2 story by controlling background, chronology and the sequence of events.'
                    : selectedCategory === 'Reported Speech'
                      ? 'You can now report what other people said while keeping their words distinct from your own interpretation.'
                      : selectedCategory === 'Future in the Past'
                        ? 'You can now describe expectations and future events from a past point of view using the past conditional.'
                        : selectedCategory === 'Turning Points & Consequences'
                          ? 'You can now explain how a turning point triggered consequences and changed the direction of a story.'
                          : 'You can now reflect on an experience by reassessing it from a later perspective and explaining how your interpretation changed.'
                : activeCollection === 'Work, Projects & Professional Communication'
                  ? selectedCategory === 'Responsibilities & Coordination'
                    ? 'You can now describe professional responsibilities, reporting lines, delegation and coordination more precisely.'
                    : selectedCategory === 'Meetings & Collaboration'
                      ? 'You can now participate more naturally in meetings by taking the floor, giving updates and summarizing where the group stands.'
                      : selectedCategory === 'Proposals & Feasibility'
                        ? 'You can now present a B2 proposal by explaining requirements, constraints, feasibility and formal conditions.'
                        : selectedCategory === 'Negotiation & Compromise'
                          ? 'You can now negotiate conditions, make concessions and define what you are willing to accept in return.'
                          : 'You can now give balanced professional feedback by identifying strengths, critical issues and concrete areas for improvement.'
                : activeCollection === 'Relationships, Identity & Social Nuance'
                  ? selectedCategory === 'Social Roles & Expectations'
                    ? 'You can now explain how social roles, conventions and implicit expectations shape behaviour.'
                    : selectedCategory === 'Tone & Register'
                      ? 'You can now adapt tone, register and formality to different social relationships and situations.'
                      : selectedCategory === 'Implication & Subtext'
                        ? 'You can now interpret implications, allusions and subtext instead of relying only on literal meaning.'
                        : selectedCategory === 'Boundaries & Conflict'
                          ? 'You can now state personal boundaries assertively while handling disagreement with tact.'
                          : 'You can now discuss identity, integration and belonging without reducing them to simple labels.'
                : activeCollection === 'Media, Information & Critical Thinking'
                  ? selectedCategory === 'Sources & Reliability'
                    ? 'You can now evaluate a source by examining authority, traceability and independent corroboration.'
                    : selectedCategory === 'Bias & Framing'
                      ? 'You can now explain how selection, emphasis, omission and framing can shape interpretation.'
                      : selectedCategory === 'Evidence & Claims'
                        ? 'You can now separate claims from evidence and distinguish correlation from causality.'
                        : selectedCategory === 'Digital Information & Misinformation'
                          ? 'You can now assess online information by checking context, authenticity and patterns of misinformation.'
                          : 'You can now evaluate a public debate by examining premises, evidence, reasoning and rhetoric separately.'
                : activeCollection === 'Society, Change & Contemporary Issues'
                  ? selectedCategory === 'Social Change & Trends'
                    ? 'You can now describe social trends while distinguishing observed change from prediction and certainty.'
                    : selectedCategory === 'Environment & Sustainability'
                      ? 'You can now discuss sustainability by connecting environmental objectives with implementation and long-term effects.'
                      : selectedCategory === 'Technology & Everyday Life'
                        ? 'You can now evaluate technology through convenience, access, privacy, dependence and unintended consequences.'
                        : selectedCategory === 'Community & Public Life'
                          ? 'You can now discuss public services and community decisions using formal, impersonal and participatory language.'
                          : 'You can now compare complex solutions by weighing trade-offs, opportunity costs and long-term distributional effects.'
                : activeCollection === 'Plans & Simple Communication'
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
                    {activeCollection === 'Past & Experiences'
                      ? 'Past & Experiences Complete'
                      : activeCollection === 'Opinions & Interaction'
                        ? 'Opinions & Interactions Complete'
                        : activeCollection === 'Future & Arrangements'
                          ? 'Future & Arrangements Complete'
                          : activeCollection === 'Past Habits & Background'
                            ? 'Past Habits & Background Complete'
                            : activeCollection === 'Everyday Problems & Solutions'
                              ? 'Everyday Problems & Solutions Complete'
                              : activeCollection === 'Travel, Stories & Life Events'
                                ? 'Travel, Stories & Life Events Complete'
                                : activeCollection === 'Opinions, Reasons & Discussion'
                                  ? 'Opinions, Reasons & Discussion Complete'
                                  : activeCollection === 'Experiences & Storytelling'
                                    ? 'Experiences & Storytelling Complete'
                                    : activeCollection === 'Work & Study'
                                      ? 'Work & Study Complete'
                                      : activeCollection === 'Travel & Situations'
                                        ? 'Travel & Situations Complete'
                                        : activeCollection === 'Relationships & Social Life'
                                          ? 'Relationships & Social Life Complete'
                                          : activeCollection === 'Problems, Advice & Decisions'
                                            ? 'Problems, Advice & Decisions Complete'
                                            : activeCollection === 'Media, Culture & Everyday Society'
                                              ? 'Media, Culture & Everyday Society Complete'
                                              : activeCollection === 'Nuanced Opinions & Argumentation'
                                                ? 'Nuanced Opinions & Argumentation Complete'
                                                : activeCollection === 'Complex Narratives & Experiences'
                                                  ? 'Complex Narratives & Experiences Complete'
                                                  : activeCollection === 'Work, Projects & Professional Communication'
                                                    ? 'Work, Projects & Professional Communication Complete'
                                                    : activeCollection === 'Relationships, Identity & Social Nuance'
                                                      ? 'Relationships, Identity & Social Nuance Complete'
                                                      : activeCollection === 'Media, Information & Critical Thinking'
                                                        ? 'Media, Information & Critical Thinking Complete'
                                                        : activeCollection === 'Society, Change & Contemporary Issues'
                                                          ? 'Society, Change & Contemporary Issues Complete'
                                : activeCollection === 'Plans & Simple Communication'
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
            ) : hasCollectionBadge ? (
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
            ) : null}

            <TouchableOpacity
              style={styles.practicePrimaryButton}
              onPress={() => setCurrentScreen('dashboard')}
            >
              <Text style={styles.practicePrimaryButtonText}>BACK TO COURSES</Text>
            </TouchableOpacity>
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  if (currentScreen === 'practice') {
    const exitPractice = () => {
      setPracticeMode(null);
      setMistakeReviewFocus(null);
      setCurrentScreen('dashboard');
    };

    const exitMistakeReview = () => {
      setMistakeReviewFocus(null);
      setPracticeMode('mistakes');
    };

    return (
      <>
        {practiceMode === 'mistakes' ? (
          <ErrorNotebookFlow
            unlockedLevels={practiceUnlockedLevels}
            completedModules={completedModules}
            reviewHistory={reviewHistory}
            reviewHistoryHydrated={reviewHistoryHydrated}
            onExit={exitPractice}
            onReviewAll={() => {
              setMistakeReviewFocus(null);
              setPracticeMode('mistakeReview');
            }}
            onReviewItem={focus => {
              setMistakeReviewFocus(focus);
              setPracticeMode('mistakeReview');
            }}
            onMastery={() => {
              setMistakeReviewFocus(null);
              setPracticeMode('mastery');
            }}
            masteryScore={masterySummary.score}
            masteryCheckedCount={masterySummary.checkedCount}
            masteryCompletedCount={masterySummary.completedCount}
          />
        ) : practiceMode === 'mistakeReview' ? (
          <DailyReviewFlow
            unlockedLevels={practiceUnlockedLevels}
            completedModules={completedModules}
            reviewHistory={reviewHistory}
            reviewHistoryHydrated={reviewHistoryHydrated}
            onReviewResult={recordAdaptiveReviewResult}
            onExit={exitMistakeReview}
            speakItalian={speakItalian}
            stopItalianSpeech={stopItalianSpeech}
            speakItalianSlow={speakItalianSlow}
            speakWord={speakWord}
            isAcceptableItalianAnswer={isAcceptableItalianAnswer}
            getAcceptedItalianAnswerNote={getAcceptedItalianAnswerNote}
            getWritingHint={getWritingHint}
            mistakesOnly
            focusReviewItem={mistakeReviewFocus}
          />
        ) : practiceMode === 'daily' ? (
          <DailyReviewFlow
            unlockedLevels={practiceUnlockedLevels}
            completedModules={completedModules}
            reviewHistory={reviewHistory}
            reviewHistoryHydrated={reviewHistoryHydrated}
            onReviewResult={recordAdaptiveReviewResult}
            onExit={exitPractice}
            speakItalian={speakItalian}
            stopItalianSpeech={stopItalianSpeech}
            speakItalianSlow={speakItalianSlow}
            speakWord={speakWord}
            isAcceptableItalianAnswer={isAcceptableItalianAnswer}
            getAcceptedItalianAnswerNote={getAcceptedItalianAnswerNote}
            getWritingHint={getWritingHint}
          />
        ) : practiceMode === 'moduleMastery' ? (
          <MasteryCheckFlow
            moduleId={selectedMasteryModuleId}
            attemptNumber={(masteryChecks?.[selectedMasteryModuleId]?.attempts || 0) + 1}
            learnerName={learnerName}
            onComplete={result => recordModuleMasteryResult(selectedMasteryModuleId, result)}
            onReviewResult={recordAdaptiveReviewResult}
            onExit={() => {
              setSelectedMasteryModuleId(null);
              setPracticeMode('mastery');
            }}
            speakItalian={speakItalian}
            isAcceptableItalianAnswer={isAcceptableItalianAnswer}
            getAcceptedItalianAnswerNote={getAcceptedItalianAnswerNote}
          />
        ) : practiceMode === 'mastery' ? (
          <MasteryFlow
            masterySummary={masterySummary}
            unlockedLevels={practiceUnlockedLevels}
            onExit={() => setPracticeMode('mistakes')}
            onStartModule={startModuleMastery}
          />
        ) : practiceMode === 'transform' ? (
          <TransformPracticeFlow
            unlockedLevels={practiceUnlockedLevels}
            completedModules={completedModules}
            reviewHistory={reviewHistory}
            reviewHistoryHydrated={reviewHistoryHydrated}
            onReviewResult={recordAdaptiveReviewResult}
            onExit={exitPractice}
            speakItalian={speakItalian}
            isAcceptableItalianAnswer={isAcceptableItalianAnswer}
            getWritingHint={getWritingHint}
          />
        ) : practiceMode === 'listen' ? (
          <ListeningPracticeFlow
            unlockedLevels={practiceUnlockedLevels}
            completedModules={completedModules}
            reviewHistory={reviewHistory}
            reviewHistoryHydrated={reviewHistoryHydrated}
            onReviewResult={recordAdaptiveReviewResult}
            onExit={exitPractice}
            speakItalian={speakItalian}
            speakItalianSlow={speakItalianSlow}
          />
        ) : practiceMode === 'speak' ? (
          <SpeakingPracticeFlow
            unlockedLevels={practiceUnlockedLevels}
            completedModules={completedModules}
            reviewHistory={reviewHistory}
            reviewHistoryHydrated={reviewHistoryHydrated}
            onReviewResult={recordAdaptiveReviewResult}
            onExit={exitPractice}
            speakItalian={speakItalian}
            stopItalianSpeech={stopItalianSpeech}
            isAcceptableItalianAnswer={isAcceptableItalianAnswer}
          />
        ) : (
          <PracticeFlow
            initialMode={practiceMode || 'words'}
            unlockedLevels={practiceUnlockedLevels}
            completedModules={completedModules}
            reviewHistory={reviewHistory}
            reviewHistoryHydrated={reviewHistoryHydrated}
            onReviewResult={recordAdaptiveReviewResult}
            onExit={exitPractice}
            speakItalian={speakItalian}
            speakWord={speakWord}
            isAcceptableItalianAnswer={isAcceptableItalianAnswer}
            getAcceptedItalianAnswerNote={getAcceptedItalianAnswerNote}
            getWritingHint={getWritingHint}
          />
        )}
        {renderDailyGoalPopup()}
      </>
    );
  }

  const openStreakCoin = coin => {
    const has3DModel = Boolean(coin?.model);
    const has2DAssets = Boolean(coin?.front && coin?.side && coin?.back);
    if ((!has3DModel && !has2DAssets) || streakDays < coin.days) return;
    streakCoinRotation.stopAnimation();
    streakCoinRotationValueRef.current = 0;
    streakCoinRotation.setValue(0);
    setSelectedStreakCoin(coin);
    setCurrentScreen('streakCoinDetail');
  };

  // --- SCREEN: STREAK COIN DETAIL ---
  if (currentScreen === 'streakCoinDetail' && selectedStreakCoin) {
    // Three real artwork states are blended through the rotation:
    // front face -> photographed/illustrated edge -> reverse face.
    // The face artwork narrows as it approaches the edge so the swap happens
    // while the coin is physically thin, not as a detached overlay.
    const rotationStops = [
      -360, -315, -285, -270, -255, -225, -180, -135, -105, -90, -75, -45,
      0,
      45, 75, 90, 105, 135, 180, 225, 255, 270, 285, 315, 360,
    ];

    const faceScaleX = streakCoinRotation.interpolate({
      inputRange: [-360, -270, -180, -90, 0, 90, 180, 270, 360],
      outputRange: [1, 0.12, 1, 0.12, 1, 0.12, 1, 0.12, 1],
      extrapolate: 'extend',
    });

    const frontOpacity = streakCoinRotation.interpolate({
      inputRange: rotationStops,
      outputRange: [
        1, 1, 0.35, 0, 0, 0, 0, 0, 0, 0, 0.35, 1,
        1,
        1, 0.35, 0, 0, 0, 0, 0, 0, 0, 0.35, 1, 1,
      ],
      extrapolate: 'clamp',
    });

    const backOpacity = streakCoinRotation.interpolate({
      inputRange: rotationStops,
      outputRange: [
        0, 0, 0, 0, 0, 0.35, 1, 0.35, 0, 0, 0, 0,
        0,
        0, 0, 0, 0, 0.35, 1, 0.35, 0, 0, 0, 0, 0,
      ],
      extrapolate: 'clamp',
    });

    const sideOpacity = streakCoinRotation.interpolate({
      inputRange: rotationStops,
      outputRange: [
        0, 0, 0.4, 1, 0.4, 0, 0, 0, 0.4, 1, 0.4, 0,
        0,
        0, 0.4, 1, 0.4, 0, 0, 0, 0.4, 1, 0.4, 0, 0,
      ],
      extrapolate: 'clamp',
    });

    const sideScaleX = streakCoinRotation.interpolate({
      inputRange: [-360, -315, -285, -270, -255, -225, -180, -135, -105, -90, -75, -45, 0, 45, 75, 90, 105, 135, 180, 225, 255, 270, 285, 315, 360],
      outputRange: [0.7, 0.7, 0.88, 1, 0.88, 0.7, 0.7, 0.7, 0.88, 1, 0.88, 0.7, 0.7, 0.7, 0.88, 1, 0.88, 0.7, 0.7, 0.7, 0.88, 1, 0.88, 0.7, 0.7],
      extrapolate: 'clamp',
    });

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <View style={styles.coinDetailScreen}>
            <View style={styles.progressTopBar}>
              <BackButton
                style={styles.progressBackButton}
                onPress={() => {
                  setSelectedStreakCoin(null);
                  setCurrentScreen('progress');
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.progressBackGlyph}>‹</Text>
              </BackButton>
              <Text style={styles.progressTopBarLabel}>{selectedStreakCoin.label}</Text>
              <View style={styles.progressTopBarSpacer} />
            </View>

            <View style={styles.coinInteractionStage} {...streakCoinPanResponder.panHandlers}>
              {selectedStreakCoin.model ? (
                <View style={styles.coinCanvasWrap} pointerEvents="none">
                  {streakCoinModelUri ? (
                  <Canvas
                    style={styles.coinCanvas}
                    camera={{ position: [0, 0, 3.8], fov: 34, near: 0.1, far: 100 }}
                    gl={{ alpha: true, antialias: true }}
                    onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
                  >
                    <ambientLight intensity={1.25} />
                    <directionalLight position={[3, 4, 5]} intensity={1.7} />
                    <directionalLight position={[-3, -2, 4]} intensity={0.8} />
                    <Suspense fallback={null}>
                      <StreakCoin3DModel
                        uri={streakCoinModelUri}
                        rotationRef={streakCoinRotationValueRef}
                        textures={{
                          front: selectedStreakCoin.front,
                          back: selectedStreakCoin.back,
                          side: selectedStreakCoin.side,
                        }}
                      />
                    </Suspense>
                  </Canvas>
                  ) : (
                    <ActivityIndicator size="small" />
                  )}
                </View>
              ) : (
                <>
                  <Animated.View
                    style={[
                      styles.coinFaceLayer,
                      {
                        opacity: frontOpacity,
                        transform: [{ scaleX: faceScaleX }],
                      },
                    ]}
                  >
                    <Image
                      source={selectedStreakCoin.front}
                      style={styles.coinFaceImage}
                      resizeMode="contain"
                    />
                  </Animated.View>

                  <Animated.View
                    style={[
                      styles.coinSideLayer,
                      {
                        opacity: sideOpacity,
                        transform: [{ scaleX: sideScaleX }],
                      },
                    ]}
                  >
                    <Image
                      source={selectedStreakCoin.side}
                      style={styles.coinSideImage}
                      resizeMode="contain"
                    />
                  </Animated.View>

                  <Animated.View
                    style={[
                      styles.coinFaceLayer,
                      {
                        opacity: backOpacity,
                        transform: [{ scaleX: faceScaleX }],
                      },
                    ]}
                  >
                    <Image
                      source={selectedStreakCoin.back}
                      style={styles.coinFaceImage}
                      resizeMode="contain"
                    />
                  </Animated.View>
                </>
              )}
            </View>

            <Text style={styles.coinDragHint} pointerEvents="none">Drag to rotate</Text>
          </View>
        </View>
      </View>
    );
  }

  // --- SCREEN: MY PROGRESS / ACHIEVEMENT COLLECTION ---
  if (currentScreen === 'progress') {
    const completeSections = sections =>
      sections.every(section => completedModules.includes(section));

    const A1_PROGRESS_COLLECTIONS = [
      {
        title: 'Essentials',
        badge: APP_A1_ESSENTIALS_BADGE,
        sections: ['Everyday Essentials', 'Food & Drink', 'People & Family', 'At Home', 'Around Town', 'Simple Needs & Problems'],
      },
      {
        title: 'Daily Life',
        badge: APP_DAILY_LIFE_BADGE,
        sections: ['Daily Routine', 'Time & Schedules', 'Work & Study', 'Free Time'],
      },
      {
        title: 'People & Descriptions',
        badge: APP_PEOPLE_BADGE,
        sections: ['Appearance', 'Personality', 'Clothes & Colors', 'Describing People'],
      },
      {
        title: 'Getting Around',
        badge: APP_GETTING_BADGE,
        sections: ['Transport', 'Directions', 'Tickets & Stations', 'Simple Travel'],
      },
      {
        title: 'Shopping & Services',
        badge: APP_SHOPPING_BADGE,
        sections: ['Numbers & Prices', 'In a Shop', 'Clothes & Sizes', 'Everyday Services', 'Paying & Asking for Help'],
      },
      {
        title: 'Plans & Communication',
        badge: APP_PLANS_BADGE,
        sections: ['Days & Dates', 'Weather', 'Making Plans', 'Invitations & Responses', 'Messages & Simple Communication'],
      },
    ];

    const A2_PROGRESS_COLLECTIONS = [
      { title: 'Past & Experiences', badge: APP_A2_PAST_BADGE, sections: A2_ASSESSMENT_COLLECTIONS['Past & Experiences'] },
      { title: 'Opinions & Interactions', badge: APP_A2_OPINIONS_BADGE, sections: A2_ASSESSMENT_COLLECTIONS['Opinions & Interaction'] },
      { title: 'Future & Arrangements', badge: APP_A2_FUTURE_BADGE, sections: A2_ASSESSMENT_COLLECTIONS['Future & Arrangements'] },
      { title: 'Past Habits & Background', badge: APP_A2_PAST_HABITS_BADGE, sections: A2_ASSESSMENT_COLLECTIONS['Past Habits & Background'] },
      { title: 'Everyday Problems & Solutions', badge: APP_A2_EVERYDAY_PROBLEMS_BADGE, sections: A2_ASSESSMENT_COLLECTIONS['Everyday Problems & Solutions'] },
      { title: 'Travel, Stories & Life Events', badge: APP_A2_TRAVEL_STORIES_BADGE, sections: A2_ASSESSMENT_COLLECTIONS['Travel, Stories & Life Events'] },
    ];

    const B1_PROGRESS_COLLECTIONS = [
      { title: 'Opinions, Reasons & Discussion', badge: APP_B1_OPINIONS_BADGE, sections: B1_OPINIONS_REASONS_SECTIONS },
      { title: 'Experiences & Storytelling', badge: APP_B1_STORYTELLING_BADGE, sections: B1_EXPERIENCES_STORYTELLING_SECTIONS },
      { title: 'Work & Study', badge: APP_B1_WORK_STUDY_BADGE, sections: B1_WORK_STUDY_SECTIONS },
      { title: 'Travel & Situations', badge: APP_B1_TRAVEL_SITUATIONS_BADGE, sections: B1_TRAVEL_SITUATIONS_SECTIONS },
      { title: 'Relationships & Social Life', badge: APP_B1_RELATIONSHIPS_BADGE, sections: B1_RELATIONSHIPS_SOCIAL_LIFE_SECTIONS },
      { title: 'Problems, Advice & Decisions', badge: APP_B1_PROBLEMS_BADGE, sections: B1_PROBLEMS_ADVICE_DECISIONS_SECTIONS },
      { title: 'Media, Culture & Everyday Society', badge: APP_B1_MEDIA_BADGE, sections: B1_MEDIA_CULTURE_SOCIETY_SECTIONS },
    ];

    const BadgeSlot = ({ title, badge, earned }) => (
      <View style={styles.progressBadgeItem}>
        <View style={[styles.progressBadgeSlot, earned && styles.progressBadgeSlotEarned]}>
          {earned && badge ? (
            <Image source={badge} style={styles.progressBadgeImage} resizeMode="contain" />
          ) : (
            <View style={styles.progressBadgeEmptyInner} />
          )}
        </View>
        <Text style={styles.progressBadgeTitle}>{title}</Text>
      </View>
    );

    const LevelProgressSection = ({ level, label, completionBadge, completionEarned, collections, accent }) => (
        <View style={styles.progressLevelCard}>
          <View style={styles.progressLevelHeader}>
            <View style={[styles.progressLevelPill, { backgroundColor: accent }]}>
              <Text style={styles.progressLevelPillText}>{level}</Text>
            </View>
            <Text style={styles.progressLevelTitle}>{label}</Text>
          </View>

          <View style={styles.progressFinalMedalRow}>
            <View style={[styles.progressFinalMedalSlot, completionEarned && styles.progressFinalMedalSlotEarned]}>
              {completionEarned ? (
                <Image source={completionBadge} style={styles.progressFinalMedalImage} resizeMode="contain" />
              ) : (
                <View style={styles.progressFinalMedalEmptyInner} />
              )}
            </View>
            <Text style={styles.progressFinalMedalTitle}>Completion</Text>
          </View>

          <View style={styles.progressBadgeGrid}>
            {collections.map(item => (
              <BadgeSlot
                key={`${level}-${item.title}`}
                title={item.title}
                badge={item.badge}
                earned={item.earned}
              />
            ))}
          </View>
        </View>
      );

    const a1Collections = A1_PROGRESS_COLLECTIONS.map(item => ({ ...item, earned: completeSections(item.sections) }));
    const a2Collections = A2_PROGRESS_COLLECTIONS.map(item => ({ ...item, earned: completeSections(item.sections) }));
    const b1Collections = B1_PROGRESS_COLLECTIONS.map(item => ({ ...item, earned: completeSections(item.sections) }));
    const b2Collections = [
      {
        title: 'Nuanced Opinions & Argumentation',
        badge: APP_B2_NUANCED_BADGE,
        earned: completeSections(B2_NUANCED_OPINIONS_ARGUMENTATION_SECTIONS),
      },
      {
        title: 'Complex Narratives & Experiences',
        badge: APP_B2_COMPLEX_BADGE,
        earned: completeSections(B2_COMPLEX_NARRATIVES_EXPERIENCES_SECTIONS),
      },
      {
        title: 'Work, Projects & Professional Communication',
        badge: APP_B2_WORK_PROJECTS_BADGE,
        earned: completeSections(B2_WORK_PROJECTS_PROFESSIONAL_COMMUNICATION_SECTIONS),
      },
      {
        title: 'Relationships, Identity & Social Nuance',
        badge: APP_B2_RELATIONSHIPS_BADGE,
        earned: completeSections(B2_RELATIONSHIPS_IDENTITY_SOCIAL_NUANCE_SECTIONS),
      },
      {
        title: 'Media, Information & Critical Thinking',
        badge: APP_B2_MEDIA_BADGE,
        earned: completeSections(B2_MEDIA_INFORMATION_CRITICAL_THINKING_SECTIONS),
      },
      {
        title: 'Society, Change & Contemporary Issues',
        badge: APP_B2_SOCIETY_BADGE,
        earned: completeSections(B2_SOCIETY_CHANGE_CONTEMPORARY_ISSUES_SECTIONS),
      },
    ];

    return (
      <View style={styles.outerWrapper}>
        <View style={styles.container}>
          <PinnedScrollView contentContainerStyle={styles.progressScreen} showsVerticalScrollIndicator={false}>
            <View style={styles.progressTopBar}>
              <BackButton
                style={styles.progressBackButton}
                onPress={() => setCurrentScreen('dashboard')}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.progressBackGlyph}>‹</Text>
              </BackButton>
              <View style={styles.progressTopBarSpacer} />
            </View>

            <Text style={styles.progressSimpleHeading}>Streak Coins</Text>
            <View style={styles.streakCollectionCard}>
              <View style={styles.streakCoinGrid}>
                {STREAK_COIN_SERIES.map(coin => {
                  const earned = streakDays >= coin.days;
                  const hasArtwork = Boolean(coin.front && coin.side && coin.back);
                  const interactive = earned && hasArtwork;
                  return (
                    <TouchableOpacity
                      key={coin.days}
                      style={styles.streakCoinItem}
                      activeOpacity={interactive ? 0.82 : 1}
                      disabled={!interactive}
                      onPress={() => openStreakCoin(coin)}
                    >
                      <View
                        style={[
                          styles.streakCoinSlot,
                          interactive && styles.streakCoinSlotEarned,
                          coin.special && styles.streakCoinSlotSpecial,
                        ]}
                      >
                        {interactive ? (
                          <Image source={coin.front} style={styles.streakCoinImage} resizeMode="contain" />
                        ) : (
                          <View style={styles.streakCoinEmptyInner} />
                        )}
                      </View>
                      <Text style={styles.streakCoinLabel}>{coin.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <Text style={styles.progressSimpleHeading}>Course Medals</Text>

            <LevelProgressSection
              level="A1"
              label="Beginner"
              completionBadge={LEVEL_COMPLETION_BADGES.A1}
              completionEarned={a1CompletionAwarded}
              collections={a1Collections}
              accent="#274B3A"
            />

            <LevelProgressSection
              level="A2"
              label="Elementary"
              completionBadge={LEVEL_COMPLETION_BADGES.A2}
              completionEarned={a2CompletionAwarded}
              collections={a2Collections}
              accent="#748366"
            />

            <LevelProgressSection
              level="B1"
              label="Intermediate"
              completionBadge={LEVEL_COMPLETION_BADGES.B1}
              completionEarned={b1CompletionAwarded}
              collections={b1Collections}
              accent="#596B59"
            />

            <LevelProgressSection
              level="B2"
              label="Upper Intermediate"
              completionBadge={LEVEL_COMPLETION_BADGES.B2}
              completionEarned={b2CompletionAwarded}
              collections={b2Collections}
              accent="#3A7C75"
            />
          </PinnedScrollView>
        </View>
      </View>
    );
  }

  // --- SCREEN: MAIN DASHBOARD ---
  const currentMinutes = Math.min(Math.floor(learningTime / 60), DAILY_GOAL_MINUTES);
  const goalMinutes = DAILY_GOAL_MINUTES;
  const dailyGoalComplete = learningTime >= DAILY_GOAL_SECONDS;
  const progressPercent = Math.min((learningTime / DAILY_GOAL_SECONDS) * 100, 100);

  return (
    <View style={styles.outerWrapper}>
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          
          {/* Top Navigation Header */}
          <View style={styles.topHeader}>
            <TouchableOpacity
              style={styles.stampContainer}
              activeOpacity={0.76}
              onPress={() => {
                setMistakeReviewFocus(null);
                setPracticeMode('mistakes');
                setCurrentScreen('practice');
              }}
              accessibilityRole="button"
              accessibilityLabel="Open My Notebook"
            >
              <Image
                source={APP_STAMP}
                style={styles.stampImage}
                resizeMode="contain"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.streakContainer}
              activeOpacity={0.78}
              onPress={() => setCurrentScreen('progress')}
              accessibilityRole="button"
              accessibilityLabel={`Open streak coins. Current streak ${streakDays} days.`}
            >
              <View style={styles.streakTextColumn}>
                <View style={styles.streakVisualWrap} pointerEvents="none">
                  <Reanimated.View
                    style={[
                      styles.streakLaurelRevealWrap,
                      streakLaurelRevealAnimatedStyle,
                    ]}
                  >
                    <Image
                      source={APP_STREAK_LAUREL}
                      style={styles.streakLaurelImage}
                      resizeMode="contain"
                    />
                  </Reanimated.View>

                  <Reanimated.View
                    style={[styles.streakNumberAnimatedWrap, streakNumberAnimatedStyle]}
                  >
                    <Text style={styles.streakNumber}>{streakDays}</Text>
                  </Reanimated.View>
                </View>
                <Text style={styles.streakLabel}>Streak</Text>
              </View>
            </TouchableOpacity>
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
  <TouchableOpacity
    style={styles.welcomeHeroCard}
    activeOpacity={0.96}
    onPress={() => setCurrentScreen('progress')}
  >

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
          {dailyGoalComplete ? 'DAILY GOAL · COMPLETE' : 'DAILY GOAL'}
        </Text>

        <Text style={styles.timerTextMain}>
          {dailyGoalComplete ? <Text style={styles.dailyGoalCheck}>✓ </Text> : null}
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

    <View style={styles.welcomeProgressCue} pointerEvents="none">
      <Text style={styles.welcomeProgressCueText}>MY PROGRESS</Text>
      <Text style={styles.welcomeProgressCueChevron}>›</Text>
    </View>

  </TouchableOpacity>
</View>

          <TouchableOpacity
            style={[styles.dailyReviewQuickAction, !practiceA1Unlocked && styles.dailyReviewQuickActionLocked]}
            activeOpacity={practiceA1Unlocked ? 0.82 : 1}
            disabled={!practiceA1Unlocked}
            onPress={() => {
              setMistakeReviewFocus(null);
              setPracticeMode('daily');
              setCurrentScreen('practice');
            }}
          >
            <View style={styles.dailyReviewQuickText}>
              <Text style={[styles.dailyReviewQuickLabel, !practiceA1Unlocked && styles.dailyReviewQuickTextLocked]}>DAILY REVIEW</Text>
              <Text style={[styles.dailyReviewQuickSubtitle, !practiceA1Unlocked && styles.dailyReviewQuickTextLocked]}>
                {practiceA1Unlocked ? 'A short mixed review from what you have learned' : 'Complete Everyday Essentials to unlock'}
              </Text>
            </View>
            <Text style={[styles.dailyReviewQuickChevron, !practiceA1Unlocked && styles.dailyReviewQuickTextLocked]}>›</Text>
          </TouchableOpacity>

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

            const yesterdayRecentComplete = completedModules.includes('Yesterday & Recent Events');
            const goingPlacesComplete = completedModules.includes('Going Places');
            const askingPastComplete = completedModules.includes('Asking About the Past');
            const lifeExperiencesComplete = completedModules.includes('Life Experiences');
            const tellingHappenedComplete = completedModules.includes('Telling What Happened');
            const a2PastTotal = 5;
            const a2PastCompleted = [
              yesterdayRecentComplete,
              goingPlacesComplete,
              askingPastComplete,
              lifeExperiencesComplete,
              tellingHappenedComplete,
            ].filter(Boolean).length;
            const a2PastProgress = `${(a2PastCompleted / a2PastTotal) * 100}%`;

            const opinionsPreferencesComplete = completedModules.includes('Opinions & Preferences');
            const comparisonsComplete = completedModules.includes('Comparisons');
            const suggestionsInvitationsComplete = completedModules.includes('Suggestions & Invitations');
            const everydayProblemsA2Complete = completedModules.includes('Everyday Problems');
            const explainingChoicesComplete = completedModules.includes('Explaining Choices');
            const a2InteractionTotal = 5;
            const a2InteractionCompleted = [
              opinionsPreferencesComplete,
              comparisonsComplete,
              suggestionsInvitationsComplete,
              everydayProblemsA2Complete,
              explainingChoicesComplete,
            ].filter(Boolean).length;
            const a2InteractionProgress = `${(a2InteractionCompleted / a2InteractionTotal) * 100}%`;

            const intentionsFutureComplete = completedModules.includes('Intentions & Near Future');
            const futureSimpleComplete = completedModules.includes('Future Simple');
            const planningTogetherComplete = completedModules.includes('Planning Together');
            const appointmentsChangesComplete = completedModules.includes('Appointments & Changes');
            const predictionsPossibilitiesComplete = completedModules.includes('Predictions & Possibilities');
            const a2FutureTotal = 5;
            const a2FutureCompleted = [
              intentionsFutureComplete,
              futureSimpleComplete,
              planningTogetherComplete,
              appointmentsChangesComplete,
              predictionsPossibilitiesComplete,
            ].filter(Boolean).length;
            const a2FutureProgress = `${(a2FutureCompleted / a2FutureTotal) * 100}%`;

            const whenYoungerComplete = completedModules.includes('When I Was Younger');
            const pastRoutinesComplete = completedModules.includes('Past Routines');
            const thingsWereLikeComplete = completedModules.includes('What Things Were Like');
            const whileHappeningComplete = completedModules.includes('While It Was Happening');
            const backgroundVsEventsComplete = completedModules.includes('Background vs Completed Events');
            const a2PastHabitsTotal = 5;
            const a2PastHabitsCompleted = [
              whenYoungerComplete,
              pastRoutinesComplete,
              thingsWereLikeComplete,
              whileHappeningComplete,
              backgroundVsEventsComplete,
            ].filter(Boolean).length;
            const a2PastHabitsProgress = `${(a2PastHabitsCompleted / a2PastHabitsTotal) * 100}%`;

            const hotelAccommodationComplete = completedModules.includes('Hotel & Accommodation');
            const lostThingsComplete = completedModules.includes('Lost Things & Documents');
            const transportProblemsComplete = completedModules.includes('Transport Problems');
            const pharmacyUnwellComplete = completedModules.includes('Pharmacy & Feeling Unwell');
            const askingHelpSolutionsComplete = completedModules.includes('Asking for Help & Solutions');
            const a2ProblemsTotal = 5;
            const a2ProblemsCompleted = [
              hotelAccommodationComplete,
              lostThingsComplete,
              transportProblemsComplete,
              pharmacyUnwellComplete,
              askingHelpSolutionsComplete,
            ].filter(Boolean).length;
            const a2ProblemsProgress = `${(a2ProblemsCompleted / a2ProblemsTotal) * 100}%`;

            const tripsMemoriesComplete = completedModules.includes('Trips & Travel Memories');
            const lifeEventsA2Complete = completedModules.includes('Important Life Events');
            const reactionsFeelingsComplete = completedModules.includes('Reactions & Feelings');
            const storyClearlyComplete = completedModules.includes('Telling a Story Clearly');
            const myA2StoryComplete = completedModules.includes('My A2 Story');
            const a2TravelStoriesTotal = 5;
            const a2TravelStoriesCompleted = [
              tripsMemoriesComplete,
              lifeEventsA2Complete,
              reactionsFeelingsComplete,
              storyClearlyComplete,
              myA2StoryComplete,
            ].filter(Boolean).length;
            const a2TravelStoriesProgress = `${(a2TravelStoriesCompleted / a2TravelStoriesTotal) * 100}%`;

            const a2Total = a2PastTotal + a2InteractionTotal + a2FutureTotal + a2PastHabitsTotal + a2ProblemsTotal + a2TravelStoriesTotal;
            const a2Completed = a2PastCompleted + a2InteractionCompleted + a2FutureCompleted + a2PastHabitsCompleted + a2ProblemsCompleted + a2TravelStoriesCompleted;
            const a2Progress = `${Math.min((a2Completed / a2Total) * 100, 100)}%`;
            const a2AllSectionsComplete = A2_ALL_SECTIONS.every(section =>
              completedModules.includes(section)
            );

            const whatIThinkComplete = completedModules.includes('What I Think');
            const agreeingDisagreeingComplete = completedModules.includes('Agreeing & Disagreeing');
            const givingReasonsComplete = completedModules.includes('Giving Reasons');
            const contrastingIdeasComplete = completedModules.includes('Contrasting Ideas');
            const discussingTopicComplete = completedModules.includes('Discussing a Topic');
            const b1OpinionsReasonsCompleted = [
              whatIThinkComplete,
              agreeingDisagreeingComplete,
              givingReasonsComplete,
              contrastingIdeasComplete,
              discussingTopicComplete,
            ].filter(Boolean).length;
            const b1OpinionsReasonsTotal = B1_OPINIONS_REASONS_SECTIONS.length;
            const b1OpinionsReasonsProgress = `${(b1OpinionsReasonsCompleted / b1OpinionsReasonsTotal) * 100}%`;

            const memorableExperiencesComplete = completedModules.includes('Memorable Experiences');
            const settingSceneComplete = completedModules.includes('Setting the Scene');
            const whatHadHappenedComplete = completedModules.includes('What Had Happened');
            const unexpectedTurnsComplete = completedModules.includes('Unexpected Turns');
            const tellingWholeStoryComplete = completedModules.includes('Telling the Whole Story');
            const b1ExperiencesStorytellingCompleted = [
              memorableExperiencesComplete,
              settingSceneComplete,
              whatHadHappenedComplete,
              unexpectedTurnsComplete,
              tellingWholeStoryComplete,
            ].filter(Boolean).length;
            const b1ExperiencesStorytellingTotal = B1_EXPERIENCES_STORYTELLING_SECTIONS.length;
            const b1ExperiencesStorytellingProgress = `${(b1ExperiencesStorytellingCompleted / b1ExperiencesStorytellingTotal) * 100}%`;

            const rolesResponsibilitiesComplete = completedModules.includes('Roles & Responsibilities');
            const experienceSkillsComplete = completedModules.includes('Experience & Skills');
            const learningProgressComplete = completedModules.includes('Learning & Progress');
            const deadlinesPrioritiesComplete = completedModules.includes('Deadlines & Priorities');
            const explainingWorkStudyComplete = completedModules.includes('Explaining Work & Study');
            const b1WorkStudyCompleted = [
              rolesResponsibilitiesComplete,
              experienceSkillsComplete,
              learningProgressComplete,
              deadlinesPrioritiesComplete,
              explainingWorkStudyComplete,
            ].filter(Boolean).length;
            const b1WorkStudyTotal = B1_WORK_STUDY_SECTIONS.length;
            const b1WorkStudyProgress = `${(b1WorkStudyCompleted / b1WorkStudyTotal) * 100}%`;

            const planningBookingComplete = completedModules.includes('Planning & Booking');
            const gettingInformationComplete = completedModules.includes('Getting Information');
            const requestsArrangementsComplete = completedModules.includes('Requests & Arrangements');
            const whenPlansChangeComplete = completedModules.includes('When Plans Change');
            const handlingSituationComplete = completedModules.includes('Handling the Situation');
            const b1TravelSituationsCompleted = [
              planningBookingComplete,
              gettingInformationComplete,
              requestsArrangementsComplete,
              whenPlansChangeComplete,
              handlingSituationComplete,
            ].filter(Boolean).length;
            const b1TravelSituationsTotal = B1_TRAVEL_SITUATIONS_SECTIONS.length;
            const b1TravelSituationsProgress = `${(b1TravelSituationsCompleted / b1TravelSituationsTotal) * 100}%`;

            const meetingConnectingComplete = completedModules.includes('Meeting & Connecting');
            const friendshipTrustComplete = completedModules.includes('Friendship & Trust');
            const keepingInTouchComplete = completedModules.includes('Keeping in Touch');
            const misunderstandingsMakingUpComplete = completedModules.includes('Misunderstandings & Making Up');
            const relationshipsRealLifeComplete = completedModules.includes('Relationships in Real Life');
            const b1RelationshipsSocialLifeCompleted = [
              meetingConnectingComplete,
              friendshipTrustComplete,
              keepingInTouchComplete,
              misunderstandingsMakingUpComplete,
              relationshipsRealLifeComplete,
            ].filter(Boolean).length;
            const b1RelationshipsSocialLifeTotal = B1_RELATIONSHIPS_SOCIAL_LIFE_SECTIONS.length;
            const b1RelationshipsSocialLifeProgress = `${(b1RelationshipsSocialLifeCompleted / b1RelationshipsSocialLifeTotal) * 100}%`;

            const dilemmasUncertaintyComplete = completedModules.includes('Dilemmas & Uncertainty');
            const givingAdviceComplete = completedModules.includes('Giving Advice');
            const weighingOptionsComplete = completedModules.includes('Weighing the Options');
            const makingDecisionComplete = completedModules.includes('Making a Decision');
            const lookingBackChoicesComplete = completedModules.includes('Looking Back on Choices');
            const b1ProblemsAdviceDecisionsCompleted = [
              dilemmasUncertaintyComplete,
              givingAdviceComplete,
              weighingOptionsComplete,
              makingDecisionComplete,
              lookingBackChoicesComplete,
            ].filter(Boolean).length;
            const b1ProblemsAdviceDecisionsTotal = B1_PROBLEMS_ADVICE_DECISIONS_SECTIONS.length;
            const b1ProblemsAdviceDecisionsProgress = `${(b1ProblemsAdviceDecisionsCompleted / b1ProblemsAdviceDecisionsTotal) * 100}%`;

            const newsInformationComplete = completedModules.includes('News & Information');
            const filmMusicBooksComplete = completedModules.includes('Film, Music & Books');
            const onlineLifeComplete = completedModules.includes('Online Life');
            const customsEverydaySocietyComplete = completedModules.includes('Customs & Everyday Society');
            const discussingCultureSocietyComplete = completedModules.includes('Discussing Culture & Society');
            const b1MediaCultureSocietyCompleted = [
              newsInformationComplete,
              filmMusicBooksComplete,
              onlineLifeComplete,
              customsEverydaySocietyComplete,
              discussingCultureSocietyComplete,
            ].filter(Boolean).length;
            const b1MediaCultureSocietyTotal = B1_MEDIA_CULTURE_SOCIETY_SECTIONS.length;
            const b1MediaCultureSocietyProgress = `${(b1MediaCultureSocietyCompleted / b1MediaCultureSocietyTotal) * 100}%`;

            const b1CompletedBuiltSections =
              b1OpinionsReasonsCompleted +
              b1ExperiencesStorytellingCompleted +
              b1WorkStudyCompleted +
              b1TravelSituationsCompleted +
              b1RelationshipsSocialLifeCompleted +
              b1ProblemsAdviceDecisionsCompleted +
              b1MediaCultureSocietyCompleted;
            const b1Progress = `${Math.min((b1CompletedBuiltSections / B1_PLANNED_TOTAL) * 100, 100)}%`;
            const b1AllSectionsComplete = B1_ALL_SECTIONS.every(section =>
              completedModules.includes(section)
            );

            const framingPositionComplete = completedModules.includes('Framing a Position');
            const degreesCertaintyComplete = completedModules.includes('Degrees of Certainty');
            const buildingArgumentComplete = completedModules.includes('Building an Argument');
            const concessionCounterargumentComplete = completedModules.includes('Concession & Counterargument');
            const defendingViewpointComplete = completedModules.includes('Defending a Viewpoint');
            const b2NuancedOpinionsCompleted = [
              framingPositionComplete,
              degreesCertaintyComplete,
              buildingArgumentComplete,
              concessionCounterargumentComplete,
              defendingViewpointComplete,
            ].filter(Boolean).length;
            const b2NuancedOpinionsTotal = B2_NUANCED_OPINIONS_ARGUMENTATION_SECTIONS.length;
            const b2NuancedOpinionsProgress = `${(b2NuancedOpinionsCompleted / b2NuancedOpinionsTotal) * 100}%`;

            const narrativeStructureComplete = completedModules.includes('Narrative Structure');
            const reportedSpeechComplete = completedModules.includes('Reported Speech');
            const futureInPastComplete = completedModules.includes('Future in the Past');
            const turningPointsConsequencesComplete = completedModules.includes('Turning Points & Consequences');
            const perspectiveReflectionComplete = completedModules.includes('Perspective & Reflection');
            const b2ComplexNarrativesCompleted = [
              narrativeStructureComplete,
              reportedSpeechComplete,
              futureInPastComplete,
              turningPointsConsequencesComplete,
              perspectiveReflectionComplete,
            ].filter(Boolean).length;
            const b2ComplexNarrativesTotal = B2_COMPLEX_NARRATIVES_EXPERIENCES_SECTIONS.length;
            const b2ComplexNarrativesProgress = `${(b2ComplexNarrativesCompleted / b2ComplexNarrativesTotal) * 100}%`;

            const responsibilitiesCoordinationComplete = completedModules.includes('Responsibilities & Coordination');
            const meetingsCollaborationComplete = completedModules.includes('Meetings & Collaboration');
            const proposalsFeasibilityComplete = completedModules.includes('Proposals & Feasibility');
            const negotiationCompromiseComplete = completedModules.includes('Negotiation & Compromise');
            const feedbackPerformanceComplete = completedModules.includes('Feedback & Performance');
            const b2WorkProjectsCompleted = [
              responsibilitiesCoordinationComplete,
              meetingsCollaborationComplete,
              proposalsFeasibilityComplete,
              negotiationCompromiseComplete,
              feedbackPerformanceComplete,
            ].filter(Boolean).length;
            const b2WorkProjectsTotal = B2_WORK_PROJECTS_PROFESSIONAL_COMMUNICATION_SECTIONS.length;
            const b2WorkProjectsProgress = `${(b2WorkProjectsCompleted / b2WorkProjectsTotal) * 100}%`;

            const socialRolesExpectationsComplete = completedModules.includes('Social Roles & Expectations');
            const toneRegisterComplete = completedModules.includes('Tone & Register');
            const implicationSubtextComplete = completedModules.includes('Implication & Subtext');
            const boundariesConflictComplete = completedModules.includes('Boundaries & Conflict');
            const identityBelongingComplete = completedModules.includes('Identity & Belonging');
            const b2RelationshipsIdentityCompleted = [
              socialRolesExpectationsComplete,
              toneRegisterComplete,
              implicationSubtextComplete,
              boundariesConflictComplete,
              identityBelongingComplete,
            ].filter(Boolean).length;
            const b2RelationshipsIdentityTotal = B2_RELATIONSHIPS_IDENTITY_SOCIAL_NUANCE_SECTIONS.length;
            const b2RelationshipsIdentityProgress = `${(b2RelationshipsIdentityCompleted / b2RelationshipsIdentityTotal) * 100}%`;

            const sourcesReliabilityComplete = completedModules.includes('Sources & Reliability');
            const biasFramingComplete = completedModules.includes('Bias & Framing');
            const evidenceClaimsComplete = completedModules.includes('Evidence & Claims');
            const digitalMisinformationComplete = completedModules.includes('Digital Information & Misinformation');
            const evaluatingPublicDebateComplete = completedModules.includes('Evaluating Public Debate');
            const b2MediaCriticalThinkingCompleted = [
              sourcesReliabilityComplete,
              biasFramingComplete,
              evidenceClaimsComplete,
              digitalMisinformationComplete,
              evaluatingPublicDebateComplete,
            ].filter(Boolean).length;
            const b2MediaCriticalThinkingTotal = B2_MEDIA_INFORMATION_CRITICAL_THINKING_SECTIONS.length;
            const b2MediaCriticalThinkingProgress = `${(b2MediaCriticalThinkingCompleted / b2MediaCriticalThinkingTotal) * 100}%`;

            const socialChangeTrendsComplete = completedModules.includes('Social Change & Trends');
            const environmentSustainabilityComplete = completedModules.includes('Environment & Sustainability');
            const technologyEverydayLifeComplete = completedModules.includes('Technology & Everyday Life');
            const communityPublicLifeComplete = completedModules.includes('Community & Public Life');
            const solutionsTradeoffsComplete = completedModules.includes('Solutions & Trade-offs');
            const b2SocietyChangeCompleted = [
              socialChangeTrendsComplete,
              environmentSustainabilityComplete,
              technologyEverydayLifeComplete,
              communityPublicLifeComplete,
              solutionsTradeoffsComplete,
            ].filter(Boolean).length;
            const b2SocietyChangeTotal = B2_SOCIETY_CHANGE_CONTEMPORARY_ISSUES_SECTIONS.length;
            const b2SocietyChangeProgress = `${(b2SocietyChangeCompleted / b2SocietyChangeTotal) * 100}%`;

            const b2CompletedBuiltSections =
              b2NuancedOpinionsCompleted +
              b2ComplexNarrativesCompleted +
              b2WorkProjectsCompleted +
              b2RelationshipsIdentityCompleted +
              b2MediaCriticalThinkingCompleted +
              b2SocietyChangeCompleted;
            const b2Progress = `${Math.min((b2CompletedBuiltSections / B2_PLANNED_TOTAL) * 100, 100)}%`;
            const b2AllSectionsComplete = B2_ALL_SECTIONS.every(section => completedModules.includes(section));

            // Sequential A1 progression. Only Everyday Essentials is open at
            // the beginning; each completed lesson unlocks the next one.
            const foodUnlocked = firstSectionComplete;
            const peopleUnlocked = foodSectionComplete;
            const homeUnlocked = peopleSectionComplete;
            const townUnlocked = homeSectionComplete;
            const needsUnlocked = townSectionComplete;

            const dailyRoutineUnlocked = needsSectionComplete;
            const timeSchedulesUnlocked = dailyRoutineComplete;
            const workStudyUnlocked = timeSchedulesComplete;
            const freeTimeUnlocked = workStudyComplete;

            const appearanceUnlocked = freeTimeComplete;
            const personalityUnlocked = appearanceComplete;
            const clothesColorsUnlocked = personalityComplete;
            const describingPeopleUnlocked = clothesColorsComplete;

            const transportUnlocked = describingPeopleComplete;
            const directionsUnlocked = transportComplete;
            const ticketsStationsUnlocked = directionsComplete;
            const simpleTravelUnlocked = ticketsStationsComplete;

            const numbersPricesUnlocked = simpleTravelComplete;
            const inAShopUnlocked = numbersPricesComplete;
            const clothesSizesUnlocked = inAShopComplete;
            const everydayServicesUnlocked = clothesSizesComplete;
            const payingHelpUnlocked = everydayServicesComplete;

            const daysDatesUnlocked = payingHelpComplete;
            const weatherUnlocked = daysDatesComplete;
            const makingPlansUnlocked = weatherComplete;
            const invitationsResponsesUnlocked = makingPlansComplete;
            const messagesCommunicationUnlocked = invitationsResponsesComplete;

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
            const a1AllSectionsComplete = a1BuiltCompleted === a1BuiltTotal;

            const isOrderedSectionUnlocked = (category, orderedSections, levelUnlocked) => {
              if (!levelUnlocked) return false;
              const index = orderedSections.indexOf(category);
              if (index < 0) return false;
              if (index === 0) return true;
              return completedModules.includes(orderedSections[index - 1]);
            };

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
              setReadingQuestionIndex(0);
              setReadingSelectedIndex(null);
              setReadingScore(0);
              setReadingShowStory(false);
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

            const CollectionBadgeVisual = ({ badge, earned }) => (
              <View style={styles.collectionBadgeVisualWrap}>
                {badge ? (
                  <Image
                    source={badge}
                    style={[
                      styles.collectionBadgeVisual,
                      !earned && styles.collectionBadgeVisualLocked,
                    ]}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.collectionBadgePlaceholder} />
                )}
              </View>
            );

            const SectionRow = ({
              number,
              title,
              subtitle,
              complete,
              unlocked,
              category,
            }) => {
              const masteryModule = getMasteryModuleEndingAtSection(category);
              const masteryReady = Boolean(
                masteryModule && masteryModule.sections.every(section => completedModules.includes(section))
              );
              const masteryRecord = masteryModule ? masteryChecks?.[masteryModule.id] : null;

              return (
                <View style={styles.sectionRowWithMastery}>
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

                  {masteryReady ? (
                    <TouchableOpacity
                      style={[styles.moduleMasteryButton, masteryRecord && styles.moduleMasteryButtonRetake]}
                      onPress={() => startModuleMastery(masteryModule.id)}
                    >
                      <View style={styles.moduleMasteryButtonTextWrap}>
                        <Text style={[styles.moduleMasteryButtonTitle, masteryRecord && styles.moduleMasteryButtonTitleRetake]}>
                          {masteryRecord ? `MASTERY ${Math.round(masteryRecord.score || 0)}%` : 'CHECK MASTERY'}
                        </Text>
                        <Text style={[styles.moduleMasteryButtonSubtitle, masteryRecord && styles.moduleMasteryButtonSubtitleRetake]}>
                          {masteryRecord
                            ? `Short ${masteryCheckQuestionCount(masteryModule)}-question check · tap to retake`
                            : `${masteryCheckQuestionCount(masteryModule)} questions · two from each lesson`}
                        </Text>
                      </View>
                      <Text style={[styles.moduleMasteryChevron, masteryRecord && styles.moduleMasteryButtonTitleRetake]}>›</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            };

            const A2MilestoneRow = ({ badge, title, complete }) => (
              <View style={styles.a1MilestoneRow}>
                <View style={styles.a1MiniBadge}>
                  <Image
                    source={badge}
                    style={styles.a1MiniBadgeImage}
                    resizeMode="contain"
                  />
                </View>

                <View style={styles.a1MilestoneTextWrap}>
                  <Text style={styles.a1MilestoneTitle}>{title}</Text>
                  <Text style={styles.a1MilestoneSubtitle}>
                    {complete
                      ? 'All five sections complete · badge earned'
                      : 'Complete all five sections to earn this badge'}
                  </Text>
                </View>
              </View>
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
                    onPress={() => toggleCourseLevel('A1', true, a1CompletionAwarded)}
                  >
                    <LevelBadgeWithFinito
                      level="A1"
                      complete={a1CompletionAwarded}
                      backgroundColor="#274B3A"
                      animationKey={finitoAnimationKeys.A1}
                    />

                    <View style={styles.levelInfo}>
                      <Text style={styles.levelTitle}>Beginner</Text>
                      <Text style={styles.levelProgressText}>
                        Italian foundations
                      </Text>
                      {masterySummary.levels.A1?.started ? (
                        <Text style={styles.levelMasteryText}>
                          Mastery {masterySummary.levels.A1.score}% · {masterySummary.levels.A1.checkedCount}/{masterySummary.levels.A1.completedCount} modules checked
                        </Text>
                      ) : null}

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
                        source={LEVEL_COMPLETION_BADGES.A1}
                        style={[
                          styles.levelCompletionBadge,
                          a1CompletionAwarded
                            ? styles.a1MedalEarned
                            : styles.a1MedalUnearned,
                        ]}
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
                            <CollectionBadgeVisual badge={APP_A1_ESSENTIALS_BADGE} earned={essentialsCompleted === essentialsTotal} />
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
                                  : completedModules.length === 0
                                    ? 'Start Journey'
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
                            <CollectionBadgeVisual badge={APP_DAILY_LIFE_BADGE} earned={dailyLifeCompleted === 4} />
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
                            <CollectionBadgeVisual badge={APP_PEOPLE_BADGE} earned={peopleDescriptionsCompleted === 4} />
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
                            <CollectionBadgeVisual badge={APP_GETTING_BADGE} earned={gettingAroundCompleted === 4} />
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
                            <CollectionBadgeVisual badge={APP_SHOPPING_BADGE} earned={shoppingServicesCompleted === 5} />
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
                            <CollectionBadgeVisual badge={APP_PLANS_BADGE} earned={plansCommunicationCompleted === 5} />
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
                          </View>
                        ) : null}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.levelCompletionRow,
                          !a1AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED && styles.a1AssessmentRowLocked,
                          (a1AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !a1CompletionAwarded && styles.a1AssessmentRowReady,
                        ]}
                        activeOpacity={(a1AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !a1CompletionAwarded ? 0.8 : 1}
                        disabled={(!a1AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || a1CompletionAwarded}
                        onPress={() => setCurrentScreen('a1AssessmentIntro')}
                      >
                        <Image
                          source={LEVEL_COMPLETION_BADGES.A1}
                          style={[
                            styles.a1CompletionPreview,
                            a1CompletionAwarded
                              ? styles.a1MedalEarned
                              : styles.a1MedalUnearned,
                          ]}
                          resizeMode="contain"
                        />
                        <View style={styles.a1MilestoneTextWrap}>
                          <Text style={styles.a1MilestoneTitle}>
                            {a1CompletionAwarded ? 'A1 Complete' : 'A1 Final Assessment'}
                          </Text>
                          <Text style={styles.a1MilestoneSubtitle}>
                            {a1CompletionAwarded
                              ? 'Final assessment passed · A1 medal earned'
                              : a1AllSectionsComplete
                                ? 'Unlocked · 30 questions · 80% required'
                                : ASSESSMENT_PREVIEW_UNLOCKED
                                  ? 'Test preview unlocked · 30 questions · 80% required'
                                  : 'Complete all 28 A1 sections to unlock'}
                          </Text>
                        </View>
                        {(a1AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !a1CompletionAwarded ? (
                          <Text style={styles.a1AssessmentRowChevron}>›</Text>
                        ) : null}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {/* A2 LEVEL · PAST & EXPERIENCES */}
                <View style={[styles.levelCard, !a2CourseUnlocked && styles.lockedLevelCard]}>
                  <TouchableOpacity
                    style={styles.levelHeader}
                    activeOpacity={a2CourseUnlocked ? 0.8 : 1}
                    disabled={!a2CourseUnlocked}
                    onPress={() => toggleCourseLevel('A2', a2CourseUnlocked, a2CompletionAwarded)}
                  >
                    <LevelBadgeWithFinito
                      level="A2"
                      complete={a2CompletionAwarded}
                      backgroundColor="#748366"
                      animationKey={finitoAnimationKeys.A2}
                    />

                    <View style={styles.levelInfo}>
                      <Text style={styles.levelTitle}>Elementary</Text>
                      <Text style={styles.levelProgressText}>
                        {a2CourseUnlocked ? 'Talk about the past, plans & everyday situations' : 'Complete A1 to unlock'}
                      </Text>
                      {a2CourseUnlocked && masterySummary.levels.A2?.started ? (
                        <Text style={styles.levelMasteryText}>
                          Mastery {masterySummary.levels.A2.score}% · {masterySummary.levels.A2.checkedCount}/{masterySummary.levels.A2.completedCount} modules checked
                        </Text>
                      ) : null}

                      <View style={styles.a1CourseProgressTrack}>
                        <View
                          style={[
                            styles.a1CourseProgressFill,
                            { width: a2Progress },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.levelRight}>
                      <Image
                        source={LEVEL_COMPLETION_BADGES.A2}
                        style={[
                          styles.levelCompletionBadge,
                          a2CompletionAwarded
                            ? styles.a1MedalEarned
                            : styles.a1MedalUnearned,
                        ]}
                        resizeMode="contain"
                      />
                      {a2CourseUnlocked ? (
                        <Text style={styles.courseExpandChevron}>
                          {expandedLevel === 'A2' ? '⌃' : '⌄'}
                        </Text>
                      ) : (
                        <LockedIcon />
                      )}
                    </View>
                  </TouchableOpacity>

                  {a2CourseUnlocked && expandedLevel === 'A2' ? (
                    <View style={styles.levelCollectionsWrap}>
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'A2 Past & Experiences' ? null : 'A2 Past & Experiences'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Past & Experiences</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {a2PastCompleted} of {a2PastTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View style={[styles.a1CourseProgressFill, { width: a2PastProgress }]} />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_A2_PAST_BADGE} earned={a2PastCompleted === a2PastTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'A2 Past & Experiences' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        {expandedCollection === 'A2 Past & Experiences' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Yesterday & Recent Events" subtitle="Completed past actions with ho + past participle" complete={yesterdayRecentComplete} unlocked={isOrderedSectionUnlocked('Yesterday & Recent Events', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Yesterday & Recent Events" />
                            <SectionRow number="2" title="Going Places" subtitle="Movement verbs with essere + agreement" complete={goingPlacesComplete} unlocked={isOrderedSectionUnlocked('Going Places', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Going Places" />
                            <SectionRow number="3" title="Asking About the Past" subtitle="Questions with hai and sei" complete={askingPastComplete} unlocked={isOrderedSectionUnlocked('Asking About the Past', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Asking About the Past" />
                            <SectionRow number="4" title="Life Experiences" subtitle="Ever, never, already and yet" complete={lifeExperiencesComplete} unlocked={isOrderedSectionUnlocked('Life Experiences', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Life Experiences" />
                            <SectionRow number="5" title="Telling What Happened" subtitle="Sequence and connect completed events" complete={tellingHappenedComplete} unlocked={isOrderedSectionUnlocked('Telling What Happened', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Telling What Happened" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'A2 Opinions & Interaction' ? null : 'A2 Opinions & Interaction'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Opinions & Interactions</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {a2InteractionCompleted} of {a2InteractionTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View style={[styles.a1CourseProgressFill, { width: a2InteractionProgress }]} />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_A2_OPINIONS_BADGE} earned={a2InteractionCompleted === a2InteractionTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'A2 Opinions & Interaction' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        {expandedCollection === 'A2 Opinions & Interaction' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Opinions & Preferences" subtitle="Say what you think and what you prefer" complete={opinionsPreferencesComplete} unlocked={isOrderedSectionUnlocked('Opinions & Preferences', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Opinions & Preferences" />
                            <SectionRow number="2" title="Comparisons" subtitle="Compare people, things and options" complete={comparisonsComplete} unlocked={isOrderedSectionUnlocked('Comparisons', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Comparisons" />
                            <SectionRow number="3" title="Suggestions & Invitations" subtitle="Make suggestions and react naturally" complete={suggestionsInvitationsComplete} unlocked={isOrderedSectionUnlocked('Suggestions & Invitations', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Suggestions & Invitations" />
                            <SectionRow number="4" title="Everyday Problems" subtitle="Explain issues and ask for help" complete={everydayProblemsA2Complete} unlocked={isOrderedSectionUnlocked('Everyday Problems', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Everyday Problems" />
                            <SectionRow number="5" title="Explaining Choices" subtitle="Give reasons and connect ideas" complete={explainingChoicesComplete} unlocked={isOrderedSectionUnlocked('Explaining Choices', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Explaining Choices" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'A2 Future & Arrangements' ? null : 'A2 Future & Arrangements'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Future & Arrangements</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {a2FutureCompleted} of {a2FutureTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View style={[styles.a1CourseProgressFill, { width: a2FutureProgress }]} />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_A2_FUTURE_BADGE} earned={a2FutureCompleted === a2FutureTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'A2 Future & Arrangements' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        {expandedCollection === 'A2 Future & Arrangements' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Intentions & Near Future" subtitle="Plans, intentions and things about to happen" complete={intentionsFutureComplete} unlocked={isOrderedSectionUnlocked('Intentions & Near Future', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Intentions & Near Future" />
                            <SectionRow number="2" title="Future Simple" subtitle="Say what you will do" complete={futureSimpleComplete} unlocked={isOrderedSectionUnlocked('Future Simple', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Future Simple" />
                            <SectionRow number="3" title="Planning Together" subtitle="Ask about future plans and plan as a group" complete={planningTogetherComplete} unlocked={isOrderedSectionUnlocked('Planning Together', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Planning Together" />
                            <SectionRow number="4" title="Appointments & Changes" subtitle="Confirm, cancel and reschedule arrangements" complete={appointmentsChangesComplete} unlocked={isOrderedSectionUnlocked('Appointments & Changes', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Appointments & Changes" />
                            <SectionRow number="5" title="Predictions & Possibilities" subtitle="Weather, travel and simple predictions" complete={predictionsPossibilitiesComplete} unlocked={isOrderedSectionUnlocked('Predictions & Possibilities', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Predictions & Possibilities" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'A2 Past Habits & Background' ? null : 'A2 Past Habits & Background'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Past Habits & Background</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {a2PastHabitsCompleted} of {a2PastHabitsTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View style={[styles.a1CourseProgressFill, { width: a2PastHabitsProgress }]} />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_A2_PAST_HABITS_BADGE} earned={a2PastHabitsCompleted === a2PastHabitsTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'A2 Past Habits & Background' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        {expandedCollection === 'A2 Past Habits & Background' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="When I Was Younger" subtitle="Introduce the imperfetto through past situations and habits" complete={whenYoungerComplete} unlocked={isOrderedSectionUnlocked('When I Was Younger', A2_ALL_SECTIONS, a2CourseUnlocked)} category="When I Was Younger" />
                            <SectionRow number="2" title="Past Routines" subtitle="Regular imperfetto forms for things you used to do" complete={pastRoutinesComplete} unlocked={isOrderedSectionUnlocked('Past Routines', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Past Routines" />
                            <SectionRow number="3" title="What Things Were Like" subtitle="Describe past places, weather and states" complete={thingsWereLikeComplete} unlocked={isOrderedSectionUnlocked('What Things Were Like', A2_ALL_SECTIONS, a2CourseUnlocked)} category="What Things Were Like" />
                            <SectionRow number="4" title="While It Was Happening" subtitle="Background actions and events that interrupt them" complete={whileHappeningComplete} unlocked={isOrderedSectionUnlocked('While It Was Happening', A2_ALL_SECTIONS, a2CourseUnlocked)} category="While It Was Happening" />
                            <SectionRow number="5" title="Background vs Completed Events" subtitle="Choose imperfetto or passato prossimo by meaning" complete={backgroundVsEventsComplete} unlocked={isOrderedSectionUnlocked('Background vs Completed Events', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Background vs Completed Events" />
                          </View>
                        ) : null}
                      </View>


                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'A2 Everyday Problems & Solutions' ? null : 'A2 Everyday Problems & Solutions'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Everyday Problems & Solutions</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {a2ProblemsCompleted} of {a2ProblemsTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View style={[styles.a1CourseProgressFill, { width: a2ProblemsProgress }]} />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_A2_EVERYDAY_PROBLEMS_BADGE} earned={a2ProblemsCompleted === a2ProblemsTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'A2 Everyday Problems & Solutions' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        {expandedCollection === 'A2 Everyday Problems & Solutions' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Hotel & Accommodation" subtitle="Explain problems with a room or stay" complete={hotelAccommodationComplete} unlocked={isOrderedSectionUnlocked('Hotel & Accommodation', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Hotel & Accommodation" />
                            <SectionRow number="2" title="Lost Things & Documents" subtitle="Report what you lost and where you last had it" complete={lostThingsComplete} unlocked={isOrderedSectionUnlocked('Lost Things & Documents', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Lost Things & Documents" />
                            <SectionRow number="3" title="Transport Problems" subtitle="Delays, cancellations and missed connections" complete={transportProblemsComplete} unlocked={isOrderedSectionUnlocked('Transport Problems', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Transport Problems" />
                            <SectionRow number="4" title="Pharmacy & Feeling Unwell" subtitle="Describe common symptoms and ask at a pharmacy" complete={pharmacyUnwellComplete} unlocked={isOrderedSectionUnlocked('Pharmacy & Feeling Unwell', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Pharmacy & Feeling Unwell" />
                            <SectionRow number="5" title="Asking for Help & Solutions" subtitle="Ask politely what can be done" complete={askingHelpSolutionsComplete} unlocked={isOrderedSectionUnlocked('Asking for Help & Solutions', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Asking for Help & Solutions" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'A2 Travel, Stories & Life Events' ? null : 'A2 Travel, Stories & Life Events'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Travel, Stories & Life Events</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {a2TravelStoriesCompleted} of {a2TravelStoriesTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View style={[styles.a1CourseProgressFill, { width: a2TravelStoriesProgress }]} />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_A2_TRAVEL_STORIES_BADGE} earned={a2TravelStoriesCompleted === a2TravelStoriesTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'A2 Travel, Stories & Life Events' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                        {expandedCollection === 'A2 Travel, Stories & Life Events' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Trips & Travel Memories" subtitle="Describe a completed trip in more detail" complete={tripsMemoriesComplete} unlocked={isOrderedSectionUnlocked('Trips & Travel Memories', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Trips & Travel Memories" />
                            <SectionRow number="2" title="Important Life Events" subtitle="Moving, meeting people and other milestones" complete={lifeEventsA2Complete} unlocked={isOrderedSectionUnlocked('Important Life Events', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Important Life Events" />
                            <SectionRow number="3" title="Reactions & Feelings" subtitle="Say how an experience felt" complete={reactionsFeelingsComplete} unlocked={isOrderedSectionUnlocked('Reactions & Feelings', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Reactions & Feelings" />
                            <SectionRow number="4" title="Telling a Story Clearly" subtitle="Make the order of events easy to follow" complete={storyClearlyComplete} unlocked={isOrderedSectionUnlocked('Telling a Story Clearly', A2_ALL_SECTIONS, a2CourseUnlocked)} category="Telling a Story Clearly" />
                            <SectionRow number="5" title="My A2 Story" subtitle="Combine the major skills from the whole A2 course" complete={myA2StoryComplete} unlocked={isOrderedSectionUnlocked('My A2 Story', A2_ALL_SECTIONS, a2CourseUnlocked)} category="My A2 Story" />
                          </View>
                        ) : null}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.levelCompletionRow,
                          !a2AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED && styles.a1AssessmentRowLocked,
                          (a2AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !a2CompletionAwarded && styles.a1AssessmentRowReady,
                        ]}
                        activeOpacity={(a2AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !a2CompletionAwarded ? 0.8 : 1}
                        disabled={(!a2AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || a2CompletionAwarded}
                        onPress={() => setCurrentScreen('a2AssessmentIntro')}
                      >
                        <Image
                          source={LEVEL_COMPLETION_BADGES.A2}
                          style={[
                            styles.a1CompletionPreview,
                            a2CompletionAwarded
                              ? styles.a1MedalEarned
                              : styles.a1MedalUnearned,
                          ]}
                          resizeMode="contain"
                        />
                        <View style={styles.a1MilestoneTextWrap}>
                          <Text style={styles.a1MilestoneTitle}>
                            {a2CompletionAwarded ? 'A2 Complete' : 'A2 Final Assessment'}
                          </Text>
                          <Text style={styles.a1MilestoneSubtitle}>
                            {a2CompletionAwarded
                              ? 'Final assessment passed · A2 medal earned'
                              : a2AllSectionsComplete
                                ? 'Unlocked · 45 questions · 80% required'
                                : ASSESSMENT_PREVIEW_UNLOCKED
                                  ? 'Test preview unlocked · 45 questions · 80% required'
                                  : `Complete all ${A2_ALL_SECTIONS.length} A2 sections to unlock`}
                          </Text>
                        </View>
                        {(a2AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !a2CompletionAwarded ? (
                          <Text style={styles.a1AssessmentRowChevron}>›</Text>
                        ) : null}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {/* B1 LEVEL · COLLECTIONS */}
                <View style={[styles.levelCard, !b1CourseUnlocked && styles.lockedLevelCard]}>
                  <TouchableOpacity
                    style={styles.levelHeader}
                    activeOpacity={b1CourseUnlocked ? 0.8 : 1}
                    disabled={!b1CourseUnlocked}
                    onPress={() => toggleCourseLevel('B1', b1CourseUnlocked, b1CompletionAwarded)}
                  >
                    <LevelBadgeWithFinito
                      level="B1"
                      complete={b1CompletionAwarded}
                      backgroundColor="#596B59"
                      animationKey={finitoAnimationKeys.B1}
                    />

                    <View style={styles.levelInfo}>
                      <Text style={styles.levelTitle}>Intermediate</Text>
                      <Text style={styles.levelProgressText}>
                        {b1CourseUnlocked ? 'Tell stories, explain views & handle connected everyday communication' : 'Complete A2 to unlock'}
                      </Text>
                      {b1CourseUnlocked && masterySummary.levels.B1?.started ? (
                        <Text style={styles.levelMasteryText}>
                          Mastery {masterySummary.levels.B1.score}% · {masterySummary.levels.B1.checkedCount}/{masterySummary.levels.B1.completedCount} modules checked
                        </Text>
                      ) : null}

                      <View style={styles.a1CourseProgressTrack}>
                        <View
                          style={[
                            styles.a1CourseProgressFill,
                            { width: b1Progress },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.levelRight}>
                      <Image
                        source={LEVEL_COMPLETION_BADGES.B1}
                        style={[
                          styles.levelCompletionBadge,
                          b1CompletionAwarded ? styles.a1MedalEarned : styles.a1MedalUnearned,
                        ]}
                        resizeMode="contain"
                      />
                      {b1CourseUnlocked ? (
                        <Text style={styles.courseExpandChevron}>
                          {expandedLevel === 'B1' ? '⌃' : '⌄'}
                        </Text>
                      ) : (
                        <LockedIcon />
                      )}
                    </View>
                  </TouchableOpacity>

                  {b1CourseUnlocked && expandedLevel === 'B1' ? (
                    <View style={styles.levelCollectionsWrap}>
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B1 Opinions, Reasons & Discussion'
                                ? null
                                : 'B1 Opinions, Reasons & Discussion'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Opinions, Reasons & Discussion</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b1OpinionsReasonsCompleted} of {b1OpinionsReasonsTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b1OpinionsReasonsProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B1_OPINIONS_BADGE} earned={b1OpinionsReasonsCompleted === b1OpinionsReasonsTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B1 Opinions, Reasons & Discussion' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B1 Opinions, Reasons & Discussion' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="What I Think" subtitle="Develop opinions and introduce common congiuntivo forms" complete={whatIThinkComplete} unlocked={isOrderedSectionUnlocked('What I Think', B1_ALL_SECTIONS, b1CourseUnlocked)} category="What I Think" />
                            <SectionRow number="2" title="Agreeing & Disagreeing" subtitle="React to another person’s view naturally" complete={agreeingDisagreeingComplete} unlocked={isOrderedSectionUnlocked('Agreeing & Disagreeing', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Agreeing & Disagreeing" />
                            <SectionRow number="3" title="Giving Reasons" subtitle="Explain causes, reasons and consequences" complete={givingReasonsComplete} unlocked={isOrderedSectionUnlocked('Giving Reasons', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Giving Reasons" />
                            <SectionRow number="4" title="Contrasting Ideas" subtitle="Balance two sides and express contrast" complete={contrastingIdeasComplete} unlocked={isOrderedSectionUnlocked('Contrasting Ideas', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Contrasting Ideas" />
                            <SectionRow number="5" title="Discussing a Topic" subtitle="Bring opinions and reasons together in a short discussion" complete={discussingTopicComplete} unlocked={isOrderedSectionUnlocked('Discussing a Topic', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Discussing a Topic" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B1 Experiences & Storytelling'
                                ? null
                                : 'B1 Experiences & Storytelling'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Experiences & Storytelling</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b1ExperiencesStorytellingCompleted} of {b1ExperiencesStorytellingTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b1ExperiencesStorytellingProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B1_STORYTELLING_BADGE} earned={b1ExperiencesStorytellingCompleted === b1ExperiencesStorytellingTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B1 Experiences & Storytelling' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B1 Experiences & Storytelling' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Memorable Experiences" subtitle="Tell a personal experience with more detail and perspective" complete={memorableExperiencesComplete} unlocked={isOrderedSectionUnlocked('Memorable Experiences', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Memorable Experiences" />
                            <SectionRow number="2" title="Setting the Scene" subtitle="Build the background around a past event" complete={settingSceneComplete} unlocked={isOrderedSectionUnlocked('Setting the Scene', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Setting the Scene" />
                            <SectionRow number="3" title="What Had Happened" subtitle="Use the trapassato prossimo for earlier past events" complete={whatHadHappenedComplete} unlocked={isOrderedSectionUnlocked('What Had Happened', B1_ALL_SECTIONS, b1CourseUnlocked)} category="What Had Happened" />
                            <SectionRow number="4" title="Unexpected Turns" subtitle="Signal changes, realizations and surprises in a story" complete={unexpectedTurnsComplete} unlocked={isOrderedSectionUnlocked('Unexpected Turns', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Unexpected Turns" />
                            <SectionRow number="5" title="Telling the Whole Story" subtitle="Combine background, earlier events and consequences" complete={tellingWholeStoryComplete} unlocked={isOrderedSectionUnlocked('Telling the Whole Story', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Telling the Whole Story" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B1 Work & Study'
                                ? null
                                : 'B1 Work & Study'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Work & Study</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b1WorkStudyCompleted} of {b1WorkStudyTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b1WorkStudyProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B1_WORK_STUDY_BADGE} earned={b1WorkStudyCompleted === b1WorkStudyTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B1 Work & Study' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B1 Work & Study' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Roles & Responsibilities" subtitle="Describe what you do and the responsibilities you handle" complete={rolesResponsibilitiesComplete} unlocked={isOrderedSectionUnlocked('Roles & Responsibilities', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Roles & Responsibilities" />
                            <SectionRow number="2" title="Experience & Skills" subtitle="Talk about experience, duration and practical abilities" complete={experienceSkillsComplete} unlocked={isOrderedSectionUnlocked('Experience & Skills', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Experience & Skills" />
                            <SectionRow number="3" title="Learning & Progress" subtitle="Explain progress, difficulties and learning strategies" complete={learningProgressComplete} unlocked={isOrderedSectionUnlocked('Learning & Progress', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Learning & Progress" />
                            <SectionRow number="4" title="Deadlines & Priorities" subtitle="Organize tasks and explain what needs to happen first" complete={deadlinesPrioritiesComplete} unlocked={isOrderedSectionUnlocked('Deadlines & Priorities', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Deadlines & Priorities" />
                            <SectionRow number="5" title="Explaining Work & Study" subtitle="Connect details naturally with relative clauses" complete={explainingWorkStudyComplete} unlocked={isOrderedSectionUnlocked('Explaining Work & Study', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Explaining Work & Study" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B1 Travel & Situations'
                                ? null
                                : 'B1 Travel & Situations'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Travel & Situations</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b1TravelSituationsCompleted} of {b1TravelSituationsTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b1TravelSituationsProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B1_TRAVEL_SITUATIONS_BADGE} earned={b1TravelSituationsCompleted === b1TravelSituationsTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B1 Travel & Situations' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B1 Travel & Situations' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Planning & Booking" subtitle="Make bookings and state travel preferences precisely" complete={planningBookingComplete} unlocked={isOrderedSectionUnlocked('Planning & Booking', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Planning & Booking" />
                            <SectionRow number="2" title="Getting Information" subtitle="Ask staff natural indirect questions about a journey" complete={gettingInformationComplete} unlocked={isOrderedSectionUnlocked('Getting Information', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Getting Information" />
                            <SectionRow number="3" title="Requests & Arrangements" subtitle="Use polite conditional forms for practical requests" complete={requestsArrangementsComplete} unlocked={isOrderedSectionUnlocked('Requests & Arrangements', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Requests & Arrangements" />
                            <SectionRow number="4" title="When Plans Change" subtitle="Explain disruptions, conditions and alternative plans" complete={whenPlansChangeComplete} unlocked={isOrderedSectionUnlocked('When Plans Change', B1_ALL_SECTIONS, b1CourseUnlocked)} category="When Plans Change" />
                            <SectionRow number="5" title="Handling the Situation" subtitle="Report information, clarify options and resolve a problem" complete={handlingSituationComplete} unlocked={isOrderedSectionUnlocked('Handling the Situation', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Handling the Situation" />
                          </View>
                        ) : null}
                      </View>


                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B1 Relationships & Social Life'
                                ? null
                                : 'B1 Relationships & Social Life'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Relationships & Social Life</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b1RelationshipsSocialLifeCompleted} of {b1RelationshipsSocialLifeTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b1RelationshipsSocialLifeProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B1_RELATIONSHIPS_BADGE} earned={b1RelationshipsSocialLifeCompleted === b1RelationshipsSocialLifeTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B1 Relationships & Social Life' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B1 Relationships & Social Life' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Meeting & Connecting" subtitle="Describe how people meet, connect and find common ground" complete={meetingConnectingComplete} unlocked={isOrderedSectionUnlocked('Meeting & Connecting', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Meeting & Connecting" />
                            <SectionRow number="2" title="Friendship & Trust" subtitle="Talk about trust, support and strong friendships" complete={friendshipTrustComplete} unlocked={isOrderedSectionUnlocked('Friendship & Trust', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Friendship & Trust" />
                            <SectionRow number="3" title="Keeping in Touch" subtitle="Explain how people stay connected over time" complete={keepingInTouchComplete} unlocked={isOrderedSectionUnlocked('Keeping in Touch', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Keeping in Touch" />
                            <SectionRow number="4" title="Misunderstandings & Making Up" subtitle="Handle conflict, apologies and reconciliation" complete={misunderstandingsMakingUpComplete} unlocked={isOrderedSectionUnlocked('Misunderstandings & Making Up', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Misunderstandings & Making Up" />
                            <SectionRow number="5" title="Relationships in Real Life" subtitle="Bring relationship language together in connected descriptions" complete={relationshipsRealLifeComplete} unlocked={isOrderedSectionUnlocked('Relationships in Real Life', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Relationships in Real Life" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B1 Problems, Advice & Decisions'
                                ? null
                                : 'B1 Problems, Advice & Decisions'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Problems, Advice & Decisions</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b1ProblemsAdviceDecisionsCompleted} of {b1ProblemsAdviceDecisionsTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b1ProblemsAdviceDecisionsProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B1_PROBLEMS_BADGE} earned={b1ProblemsAdviceDecisionsCompleted === b1ProblemsAdviceDecisionsTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B1 Problems, Advice & Decisions' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B1 Problems, Advice & Decisions' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Dilemmas & Uncertainty" subtitle="Explain why a choice is difficult and what makes you unsure" complete={dilemmasUncertaintyComplete} unlocked={isOrderedSectionUnlocked('Dilemmas & Uncertainty', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Dilemmas & Uncertainty" />
                            <SectionRow number="2" title="Giving Advice" subtitle="Give softer advice with conditional forms and se fossi in te" complete={givingAdviceComplete} unlocked={isOrderedSectionUnlocked('Giving Advice', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Giving Advice" />
                            <SectionRow number="3" title="Weighing the Options" subtitle="Compare criteria, risks and short- or long-term effects" complete={weighingOptionsComplete} unlocked={isOrderedSectionUnlocked('Weighing the Options', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Weighing the Options" />
                            <SectionRow number="4" title="Making a Decision" subtitle="Explain what you chose, rejected or reconsidered" complete={makingDecisionComplete} unlocked={isOrderedSectionUnlocked('Making a Decision', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Making a Decision" />
                            <SectionRow number="5" title="Looking Back on Choices" subtitle="Reflect on past decisions, regrets and what you learned" complete={lookingBackChoicesComplete} unlocked={isOrderedSectionUnlocked('Looking Back on Choices', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Looking Back on Choices" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B1 Media, Culture & Everyday Society'
                                ? null
                                : 'B1 Media, Culture & Everyday Society'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Media, Culture & Everyday Society</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b1MediaCultureSocietyCompleted} of {b1MediaCultureSocietyTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b1MediaCultureSocietyProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B1_MEDIA_BADGE} earned={b1MediaCultureSocietyCompleted === b1MediaCultureSocietyTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B1 Media, Culture & Everyday Society' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B1 Media, Culture & Everyday Society' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="News & Information" subtitle="Report information, identify sources and check reliability" complete={newsInformationComplete} unlocked={isOrderedSectionUnlocked('News & Information', B1_ALL_SECTIONS, b1CourseUnlocked)} category="News & Information" />
                            <SectionRow number="2" title="Film, Music & Books" subtitle="Describe and evaluate cultural works with developed opinions" complete={filmMusicBooksComplete} unlocked={isOrderedSectionUnlocked('Film, Music & Books', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Film, Music & Books" />
                            <SectionRow number="3" title="Online Life" subtitle="Discuss digital habits, content, privacy and algorithms" complete={onlineLifeComplete} unlocked={isOrderedSectionUnlocked('Online Life', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Online Life" />
                            <SectionRow number="4" title="Customs & Everyday Society" subtitle="Describe traditions and general behaviour with impersonal si" complete={customsEverydaySocietyComplete} unlocked={isOrderedSectionUnlocked('Customs & Everyday Society', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Customs & Everyday Society" />
                            <SectionRow number="5" title="Discussing Culture & Society" subtitle="Bring opinions, examples, causes and contrasts into a social discussion" complete={discussingCultureSocietyComplete} unlocked={isOrderedSectionUnlocked('Discussing Culture & Society', B1_ALL_SECTIONS, b1CourseUnlocked)} category="Discussing Culture & Society" />
                          </View>
                        ) : null}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.levelCompletionRow,
                          !b1AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED && styles.a1AssessmentRowLocked,
                          (b1AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !b1CompletionAwarded && styles.a1AssessmentRowReady,
                        ]}
                        activeOpacity={(b1AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !b1CompletionAwarded ? 0.8 : 1}
                        disabled={(!b1AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || b1CompletionAwarded}
                        onPress={() => setCurrentScreen('b1AssessmentIntro')}
                      >
                        <Image
                          source={LEVEL_COMPLETION_BADGES.B1}
                          style={[
                            styles.a1CompletionPreview,
                            b1CompletionAwarded
                              ? styles.a1MedalEarned
                              : styles.a1MedalUnearned,
                          ]}
                          resizeMode="contain"
                        />
                        <View style={styles.a1MilestoneTextWrap}>
                          <Text style={styles.a1MilestoneTitle}>
                            {b1CompletionAwarded ? 'B1 Complete' : 'B1 Final Assessment'}
                          </Text>
                          <Text style={styles.a1MilestoneSubtitle}>
                            {b1CompletionAwarded
                              ? 'Final assessment passed · B1 medal earned'
                              : b1AllSectionsComplete
                                ? 'Unlocked · 50 questions · 80% required'
                                : ASSESSMENT_PREVIEW_UNLOCKED
                                  ? 'Test preview unlocked · 50 questions · 80% required'
                                  : `Complete all ${B1_ALL_SECTIONS.length} B1 sections to unlock`}
                          </Text>
                        </View>
                        {(b1AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !b1CompletionAwarded ? (
                          <Text style={styles.a1AssessmentRowChevron}>›</Text>
                        ) : null}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {/* B2 LEVEL */}
                <View style={[styles.levelCard, !b2CourseUnlocked && styles.lockedLevelCard]}>
                  <TouchableOpacity
                    style={styles.levelHeader}
                    activeOpacity={b2CourseUnlocked ? 0.8 : 1}
                    disabled={!b2CourseUnlocked}
                    onPress={() => toggleCourseLevel('B2', b2CourseUnlocked, b2CompletionAwarded)}
                  >
                    <LevelBadgeWithFinito
                      level="B2"
                      complete={b2CompletionAwarded}
                      backgroundColor="#3A7C75"
                      animationKey={finitoAnimationKeys.B2}
                    />

                    <View style={styles.levelInfo}>
                      <Text style={styles.levelTitle}>Upper Intermediate</Text>
                      <Text style={styles.levelProgressText}>
                        {b2CourseUnlocked ? 'Argue, narrate & discuss complex ideas with precision' : 'Complete B1 to unlock'}
                      </Text>
                      {b2CourseUnlocked && masterySummary.levels.B2?.started ? (
                        <Text style={styles.levelMasteryText}>
                          Mastery {masterySummary.levels.B2.score}% · {masterySummary.levels.B2.checkedCount}/{masterySummary.levels.B2.completedCount} modules checked
                        </Text>
                      ) : null}

                      <View style={styles.a1CourseProgressTrack}>
                        <View
                          style={[
                            styles.a1CourseProgressFill,
                            { width: b2Progress },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.levelRight}>
                      <Image
                        source={LEVEL_COMPLETION_BADGES.B2}
                        style={[
                          styles.levelCompletionBadge,
                          b2CompletionAwarded ? styles.a1MedalEarned : styles.a1MedalUnearned,
                        ]}
                        resizeMode="contain"
                      />
                      {b2CourseUnlocked ? (
                        <Text style={styles.courseExpandChevron}>
                          {expandedLevel === 'B2' ? '⌃' : '⌄'}
                        </Text>
                      ) : (
                        <LockedIcon />
                      )}
                    </View>
                  </TouchableOpacity>

                  {b2CourseUnlocked && expandedLevel === 'B2' ? (
                    <View style={styles.levelCollectionsWrap}>
                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B2 Nuanced Opinions & Argumentation'
                                ? null
                                : 'B2 Nuanced Opinions & Argumentation'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Nuanced Opinions & Argumentation</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b2NuancedOpinionsCompleted} of {b2NuancedOpinionsTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b2NuancedOpinionsProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B2_NUANCED_BADGE} earned={b2NuancedOpinionsCompleted === b2NuancedOpinionsTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B2 Nuanced Opinions & Argumentation' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B2 Nuanced Opinions & Argumentation' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Framing a Position" subtitle="State a thesis, perspective and assumptions precisely" complete={framingPositionComplete} unlocked={isOrderedSectionUnlocked('Framing a Position', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Framing a Position" />
                            <SectionRow number="2" title="Degrees of Certainty" subtitle="Qualify claims with probability, doubt and cautious inference" complete={degreesCertaintyComplete} unlocked={isOrderedSectionUnlocked('Degrees of Certainty', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Degrees of Certainty" />
                            <SectionRow number="3" title="Building an Argument" subtitle="Connect reasons, evidence and conclusions into a clear argument" complete={buildingArgumentComplete} unlocked={isOrderedSectionUnlocked('Building an Argument', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Building an Argument" />
                            <SectionRow number="4" title="Concession & Counterargument" subtitle="Acknowledge opposing points and answer them directly" complete={concessionCounterargumentComplete} unlocked={isOrderedSectionUnlocked('Concession & Counterargument', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Concession & Counterargument" />
                            <SectionRow number="5" title="Defending a Viewpoint" subtitle="Clarify, reformulate and defend a position under challenge" complete={defendingViewpointComplete} unlocked={isOrderedSectionUnlocked('Defending a Viewpoint', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Defending a Viewpoint" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B2 Complex Narratives & Experiences'
                                ? null
                                : 'B2 Complex Narratives & Experiences'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Complex Narratives & Experiences</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b2ComplexNarrativesCompleted} of {b2ComplexNarrativesTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b2ComplexNarrativesProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B2_COMPLEX_BADGE} earned={b2ComplexNarrativesCompleted === b2ComplexNarrativesTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B2 Complex Narratives & Experiences' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B2 Complex Narratives & Experiences' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Narrative Structure" subtitle="Control background, chronology and how events unfold" complete={narrativeStructureComplete} unlocked={isOrderedSectionUnlocked('Narrative Structure', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Narrative Structure" />
                            <SectionRow number="2" title="Reported Speech" subtitle="Report statements, claims and questions naturally" complete={reportedSpeechComplete} unlocked={isOrderedSectionUnlocked('Reported Speech', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Reported Speech" />
                            <SectionRow number="3" title="Future in the Past" subtitle="Describe what was still going to happen from a past viewpoint" complete={futureInPastComplete} unlocked={isOrderedSectionUnlocked('Future in the Past', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Future in the Past" />
                            <SectionRow number="4" title="Turning Points & Consequences" subtitle="Explain what changed and the consequences that followed" complete={turningPointsConsequencesComplete} unlocked={isOrderedSectionUnlocked('Turning Points & Consequences', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Turning Points & Consequences" />
                            <SectionRow number="5" title="Perspective & Reflection" subtitle="Reassess an experience from a later point of view" complete={perspectiveReflectionComplete} unlocked={isOrderedSectionUnlocked('Perspective & Reflection', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Perspective & Reflection" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B2 Work, Projects & Professional Communication'
                                ? null
                                : 'B2 Work, Projects & Professional Communication'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Work, Projects & Professional Communication</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b2WorkProjectsCompleted} of {b2WorkProjectsTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b2WorkProjectsProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B2_WORK_PROJECTS_BADGE} earned={b2WorkProjectsCompleted === b2WorkProjectsTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B2 Work, Projects & Professional Communication' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B2 Work, Projects & Professional Communication' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Responsibilities & Coordination" subtitle="Define responsibilities, reporting lines, delegation and workload" complete={responsibilitiesCoordinationComplete} unlocked={isOrderedSectionUnlocked('Responsibilities & Coordination', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Responsibilities & Coordination" />
                            <SectionRow number="2" title="Meetings & Collaboration" subtitle="Take the floor, give updates and build consensus in meetings" complete={meetingsCollaborationComplete} unlocked={isOrderedSectionUnlocked('Meetings & Collaboration', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Meetings & Collaboration" />
                            <SectionRow number="3" title="Proposals & Feasibility" subtitle="Present recommendations, requirements, constraints and conditions" complete={proposalsFeasibilityComplete} unlocked={isOrderedSectionUnlocked('Proposals & Feasibility', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Proposals & Feasibility" />
                            <SectionRow number="4" title="Negotiation & Compromise" subtitle="Negotiate terms, concessions and conditional agreements" complete={negotiationCompromiseComplete} unlocked={isOrderedSectionUnlocked('Negotiation & Compromise', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Negotiation & Compromise" />
                            <SectionRow number="5" title="Feedback & Performance" subtitle="Give balanced feedback and address professional problems" complete={feedbackPerformanceComplete} unlocked={isOrderedSectionUnlocked('Feedback & Performance', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Feedback & Performance" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B2 Relationships, Identity & Social Nuance'
                                ? null
                                : 'B2 Relationships, Identity & Social Nuance'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Relationships, Identity & Social Nuance</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b2RelationshipsIdentityCompleted} of {b2RelationshipsIdentityTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b2RelationshipsIdentityProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B2_RELATIONSHIPS_BADGE} earned={b2RelationshipsIdentityCompleted === b2RelationshipsIdentityTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B2 Relationships, Identity & Social Nuance' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B2 Relationships, Identity & Social Nuance' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Social Roles & Expectations" subtitle="Explain conventions, reciprocity and unspoken social expectations" complete={socialRolesExpectationsComplete} unlocked={isOrderedSectionUnlocked('Social Roles & Expectations', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Social Roles & Expectations" />
                            <SectionRow number="2" title="Tone & Register" subtitle="Adapt formality, directness and politeness to the relationship" complete={toneRegisterComplete} unlocked={isOrderedSectionUnlocked('Tone & Register', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Tone & Register" />
                            <SectionRow number="3" title="Implication & Subtext" subtitle="Interpret allusions, ambiguity and meaning between the lines" complete={implicationSubtextComplete} unlocked={isOrderedSectionUnlocked('Implication & Subtext', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Implication & Subtext" />
                            <SectionRow number="4" title="Boundaries & Conflict" subtitle="Set limits assertively and handle disagreement with tact" complete={boundariesConflictComplete} unlocked={isOrderedSectionUnlocked('Boundaries & Conflict', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Boundaries & Conflict" />
                            <SectionRow number="5" title="Identity & Belonging" subtitle="Discuss integration, cultural adaptation and complex identity" complete={identityBelongingComplete} unlocked={isOrderedSectionUnlocked('Identity & Belonging', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Identity & Belonging" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B2 Media, Information & Critical Thinking'
                                ? null
                                : 'B2 Media, Information & Critical Thinking'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Media, Information & Critical Thinking</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b2MediaCriticalThinkingCompleted} of {b2MediaCriticalThinkingTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b2MediaCriticalThinkingProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B2_MEDIA_BADGE} earned={b2MediaCriticalThinkingCompleted === b2MediaCriticalThinkingTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B2 Media, Information & Critical Thinking' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B2 Media, Information & Critical Thinking' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Sources & Reliability" subtitle="Judge authority, traceability and independent corroboration" complete={sourcesReliabilityComplete} unlocked={isOrderedSectionUnlocked('Sources & Reliability', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Sources & Reliability" />
                            <SectionRow number="2" title="Bias & Framing" subtitle="Notice selection, emphasis, omission and editorial framing" complete={biasFramingComplete} unlocked={isOrderedSectionUnlocked('Bias & Framing', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Bias & Framing" />
                            <SectionRow number="3" title="Evidence & Claims" subtitle="Separate evidence from inference and correlation from causality" complete={evidenceClaimsComplete} unlocked={isOrderedSectionUnlocked('Evidence & Claims', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Evidence & Claims" />
                            <SectionRow number="4" title="Digital Information & Misinformation" subtitle="Check authenticity, context and how false content spreads" complete={digitalMisinformationComplete} unlocked={isOrderedSectionUnlocked('Digital Information & Misinformation', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Digital Information & Misinformation" />
                            <SectionRow number="5" title="Evaluating Public Debate" subtitle="Assess premises, reasoning, rhetoric and competing evidence" complete={evaluatingPublicDebateComplete} unlocked={isOrderedSectionUnlocked('Evaluating Public Debate', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Evaluating Public Debate" />
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.collectionCard}>
                        <TouchableOpacity
                          style={styles.collectionHeader}
                          activeOpacity={0.8}
                          onPress={() =>
                            setExpandedCollection(prev =>
                              prev === 'B2 Society, Change & Contemporary Issues'
                                ? null
                                : 'B2 Society, Change & Contemporary Issues'
                            )
                          }
                        >
                          <View style={styles.collectionHeaderText}>
                            <Text style={styles.a1CourseTitle}>Society, Change & Contemporary Issues</Text>
                            <Text style={styles.a1CourseProgressText}>
                              {b2SocietyChangeCompleted} of {b2SocietyChangeTotal} sections completed
                            </Text>
                            <View style={styles.a1CourseProgressTrack}>
                              <View
                                style={[
                                  styles.a1CourseProgressFill,
                                  { width: b2SocietyChangeProgress },
                                ]}
                              />
                            </View>
                          </View>
                          <View style={styles.courseHeaderRight}>
                            <CollectionBadgeVisual badge={APP_B2_SOCIETY_BADGE} earned={b2SocietyChangeCompleted === b2SocietyChangeTotal} />
                            <Text style={styles.courseExpandChevron}>
                              {expandedCollection === 'B2 Society, Change & Contemporary Issues' ? '⌃' : '⌄'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        {expandedCollection === 'B2 Society, Change & Contemporary Issues' ? (
                          <View style={styles.a1SectionList}>
                            <SectionRow number="1" title="Social Change & Trends" subtitle="Describe demographic shifts, changing customs and emerging social patterns" complete={socialChangeTrendsComplete} unlocked={isOrderedSectionUnlocked('Social Change & Trends', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Social Change & Trends" />
                            <SectionRow number="2" title="Environment & Sustainability" subtitle="Discuss resources, emissions, waste, biodiversity and sustainable measures" complete={environmentSustainabilityComplete} unlocked={isOrderedSectionUnlocked('Environment & Sustainability', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Environment & Sustainability" />
                            <SectionRow number="3" title="Technology & Everyday Life" subtitle="Evaluate automation, privacy, access and technological dependence" complete={technologyEverydayLifeComplete} unlocked={isOrderedSectionUnlocked('Technology & Everyday Life', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Technology & Everyday Life" />
                            <SectionRow number="4" title="Community & Public Life" subtitle="Discuss public services, local participation, infrastructure and access" complete={communityPublicLifeComplete} unlocked={isOrderedSectionUnlocked('Community & Public Life', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Community & Public Life" />
                            <SectionRow number="5" title="Solutions & Trade-offs" subtitle="Weigh opportunity costs, long-term effects and competing priorities" complete={solutionsTradeoffsComplete} unlocked={isOrderedSectionUnlocked('Solutions & Trade-offs', B2_ALL_SECTIONS, b2CourseUnlocked)} category="Solutions & Trade-offs" />
                          </View>
                        ) : null}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.levelCompletionRow,
                          !b2AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED && styles.a1AssessmentRowLocked,
                          (b2AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !b2CompletionAwarded && styles.a1AssessmentRowReady,
                        ]}
                        activeOpacity={(b2AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !b2CompletionAwarded ? 0.8 : 1}
                        disabled={(!b2AllSectionsComplete && !ASSESSMENT_PREVIEW_UNLOCKED) || b2CompletionAwarded}
                        onPress={() => setCurrentScreen('b2AssessmentIntro')}
                      >
                        <Image
                          source={LEVEL_COMPLETION_BADGES.B2}
                          style={[
                            styles.a1CompletionPreview,
                            b2CompletionAwarded
                              ? styles.a1MedalEarned
                              : styles.a1MedalUnearned,
                          ]}
                          resizeMode="contain"
                        />
                        <View style={styles.a1MilestoneTextWrap}>
                          <Text style={styles.a1MilestoneTitle}>
                            {b2CompletionAwarded ? 'B2 Complete' : 'B2 Final Assessment'}
                          </Text>
                          <Text style={styles.a1MilestoneSubtitle}>
                            {b2CompletionAwarded
                              ? 'Final assessment passed · B2 medal earned'
                              : b2AllSectionsComplete
                                ? 'Unlocked · 50 questions · 80% required'
                                : ASSESSMENT_PREVIEW_UNLOCKED
                                  ? 'Test preview unlocked · 50 questions · 80% required'
                                  : `Complete all ${B2_ALL_SECTIONS.length} B2 sections to unlock`}
                          </Text>
                        </View>
                        {(b2AllSectionsComplete || ASSESSMENT_PREVIEW_UNLOCKED) && !b2CompletionAwarded ? (
                          <Text style={styles.a1AssessmentRowChevron}>›</Text>
                        ) : null}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {/* FUTURE LEVELS */}
                {[
                  ['C1', 'Advanced'],
                ].map(([level, label]) => (
                  <View key={level} style={[styles.levelCard, styles.futureLevelCard]}>
                    <View style={styles.levelHeader}>
                      <LevelBadgeWithFinito level={level} complete={false} />

                      <View style={styles.levelInfo}>
                        <Text style={styles.futureLevelTitle}>{label}</Text>
                        <Text style={styles.a1SectionSubtitle}>Coming later</Text>
                      </View>

                      <View style={styles.levelRight}>
                        <Image
                          source={LEVEL_COMPLETION_BADGES[level]}
                          style={[styles.levelCompletionBadge, styles.a1MedalUnearned]}
                          resizeMode="contain"
                        />
                        <LockedIcon />
                      </View>
                    </View>
                  </View>
                ))}
              </>
            );
          })()}

          <PracticeHomeCards
            enabled={practiceA1Unlocked}
            unlockMessage="Complete Everyday Essentials to unlock A1 practice."
            onSelect={mode => {
              setPracticeMode(mode);
              setCurrentScreen('practice');
            }}
          />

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
  stampContainer: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampImage: {
    width: 56,
    height: 56,
    opacity: 0.82,
  },
  dailyReviewQuickAction: {
    width: '100%',
    minHeight: 58,
    borderWidth: 1,
    borderColor: '#C9D3C5',
    borderRadius: 15,
    backgroundColor: '#EEF1E9',
    marginTop: 2,
    marginBottom: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dailyReviewQuickActionLocked: {
    backgroundColor: '#F6F2EA',
    borderColor: '#DED5C8',
    opacity: 0.65,
  },
  dailyReviewQuickText: {
    flex: 1,
    paddingRight: 10,
  },
  dailyReviewQuickLabel: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.05,
    color: '#274B3A',
    fontFamily: 'Lato_700Bold',
    marginBottom: 2,
  },
  dailyReviewQuickSubtitle: {
    fontSize: 11,
    lineHeight: 15,
    color: '#697367',
    fontFamily: 'Lato_400Regular',
  },
  dailyReviewQuickChevron: {
    fontSize: 28,
    lineHeight: 31,
    color: '#274B3A',
    fontFamily: 'Lato_400Regular',
  },
  dailyReviewQuickTextLocked: {
    color: '#8B847A',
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
  // --- A1 FINAL ASSESSMENT ---
  a1AssessmentIntroScreen: {
    flexGrow: 1,
    width: '100%',
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 42,
    alignItems: 'center',
  },
  a1AssessmentEyebrow: {
    marginTop: 34,
    marginBottom: 8,
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  a1AssessmentIntroTitle: {
    fontSize: 31,
    lineHeight: 38,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
    marginBottom: 12,
  },
  assessmentIntroHeading: {
    marginTop: 24,
    marginBottom: 16,
    fontSize: 30,
    lineHeight: 37,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  a2AssessmentMedalTeaser: {
    width: 164,
    height: 222,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
    marginBottom: 18,
  },
  a2AssessmentMedalImage: {
    width: 148,
    height: 218,
  },
  a1AssessmentIntroText: {
    maxWidth: 330,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Lato_400Regular',
    color: '#766F66',
    textAlign: 'center',
    marginBottom: 24,
  },
  assessmentBriefScreen: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 24,
    paddingTop: 64,
    paddingBottom: 42,
    alignItems: 'center',
  },
  assessmentBriefCard: {
    width: '100%',
    marginTop: 72,
    marginBottom: 28,
    paddingHorizontal: 24,
    paddingVertical: 28,
    backgroundColor: '#F8F5F0',
    borderWidth: 1,
    borderColor: '#E1D9CE',
    borderRadius: 18,
  },
  assessmentBriefKicker: {
    marginBottom: 10,
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.3,
    textAlign: 'center',
  },
  assessmentBriefTitle: {
    marginBottom: 14,
    fontSize: 25,
    lineHeight: 31,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  assessmentBriefText: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'Lato_400Regular',
    color: '#5D574F',
    textAlign: 'center',
  },
  a1AssessmentRulesCard: {
    width: '100%',
    backgroundColor: '#F8F5F0',
    borderWidth: 1,
    borderColor: '#E1D9CE',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  a1AssessmentRuleRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
  },
  a1AssessmentRuleNumber: {
    width: 64,
    fontSize: 24,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#274B3A',
  },
  a1AssessmentRuleText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Lato_400Regular',
    color: '#5D574F',
  },
  a1AssessmentRuleDivider: {
    height: 1,
    backgroundColor: '#E5DDD2',
  },
  a1AssessmentNotice: {
    marginTop: 18,
    fontSize: 11,
    lineHeight: 17,
    fontFamily: 'Lato_400Regular',
    color: '#8B8379',
    textAlign: 'center',
  },
  a1AssessmentNoticeInCard: {
    paddingTop: 14,
    paddingBottom: 12,
    fontSize: 11,
    lineHeight: 17,
    fontFamily: 'Lato_400Regular',
    color: '#8B8379',
    textAlign: 'center',
  },
  a1AssessmentSecondaryButton: {
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  a1AssessmentSecondaryText: {
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.7,
    color: '#7C8F73',
  },
  a1AssessmentScreen: {
    flexGrow: 1,
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 58,
    paddingBottom: 42,
    alignItems: 'center',
  },
  a1AssessmentHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  a1AssessmentHeaderLabel: {
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.3,
  },
  a1AssessmentHeaderProgress: {
    marginTop: 3,
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    color: '#2B2B2B',
  },
  a1AssessmentExit: {
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#9A9187',
    letterSpacing: 1,
  },
  a1AssessmentProgressTrack: {
    width: '100%',
    height: 5,
    backgroundColor: '#DDD6CC',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 28,
  },
  a1AssessmentProgressFill: {
    height: '100%',
    backgroundColor: '#274B3A',
    borderRadius: 3,
  },
  a1AssessmentTypeLabel: {
    alignSelf: 'flex-start',
    marginBottom: 8,
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#C04B35',
    letterSpacing: 1.4,
  },
  a1AssessmentPromptCard: {
    width: '100%',
    backgroundColor: '#F8F5F0',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5DDD2',
    paddingHorizontal: 22,
    paddingVertical: 28,
    marginBottom: 18,
    alignItems: 'center',
  },
  a1AssessmentInstruction: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'Lato_700Bold',
    color: '#8C857B',
    letterSpacing: 0.4,
    textAlign: 'center',
    marginBottom: 14,
  },
  a1AssessmentMainPrompt: {
    fontSize: 31,
    lineHeight: 39,
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  a1AssessmentEnglishPrompt: {
    fontSize: 24,
    lineHeight: 32,
    fontFamily: 'PlayfairDisplay_400Regular',
    color: '#2B2B2B',
    textAlign: 'center',
    marginBottom: 8,
  },
  a1AssessmentChoices: {
    width: '100%',
    gap: 11,
  },
  a1AssessmentChoice: {
    width: '100%',
    minHeight: 58,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DED6CB',
    backgroundColor: '#F8F5F0',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  a1AssessmentChoiceText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Lato_400Regular',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  a1AssessmentTextInput: {
    width: '100%',
    minHeight: 58,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D7CEC1',
    backgroundColor: '#F8F5F0',
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    fontFamily: 'Lato_400Regular',
    color: '#2B2B2B',
  },
  a1AssessmentListenButton: {
    minWidth: 176,
    minHeight: 62,
    borderRadius: 31,
    borderWidth: 1,
    borderColor: '#D7CEC1',
    backgroundColor: '#F4EFE6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  a1AssessmentSpeakerIcon: {
    width: 32,
    height: 32,
    marginRight: 9,
  },
  a1AssessmentListenText: {
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.8,
    color: '#274B3A',
  },
  a1AssessmentNoFeedback: {
    marginTop: 24,
    fontSize: 10,
    lineHeight: 15,
    fontFamily: 'Lato_400Regular',
    color: '#9B9287',
    textAlign: 'center',
  },
  a1AssessmentButtonDisabled: {
    opacity: 0.35,
  },
  a1AssessmentResultScreen: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 26,
    paddingTop: 100,
    paddingBottom: 42,
    alignItems: 'center',
  },
  a1AssessmentFailMark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F1E4DE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  a1AssessmentFailMarkText: {
    fontSize: 38,
    lineHeight: 42,
    fontFamily: 'Lato_400Regular',
    color: '#C04B35',
  },
  a1AssessmentResultTitle: {
    fontSize: 30,
    lineHeight: 37,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
    marginBottom: 12,
  },
  a1AssessmentResultScore: {
    fontSize: 22,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#C04B35',
    marginBottom: 14,
  },
  a1AssessmentResultText: {
    maxWidth: 320,
    fontSize: 13,
    lineHeight: 20,
    fontFamily: 'Lato_400Regular',
    color: '#756E65',
    textAlign: 'center',
    marginBottom: 22,
  },
  a1AssessmentPassRequirement: {
    width: '100%',
    backgroundColor: '#F8F5F0',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1D9CE',
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  a1AssessmentPassRequirementLabel: {
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    color: '#8C857B',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  a1AssessmentPassRequirementValue: {
    fontSize: 18,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#274B3A',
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
  grammarLongPressCoach: {
    width: '100%',
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D8CFBF',
    backgroundColor: '#F8F4EC',
    paddingVertical: 10,
    paddingHorizontal: 13,
  },
  grammarLongPressCoachLabel: {
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 1.1,
    color: '#7C8F73',
    marginBottom: 3,
  },
  grammarLongPressCoachText: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Lato_400Regular',
    color: '#625C54',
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
    height: 50,
    backgroundColor: '#274B3A',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  practiceBelowActionArea: {
    width: '100%',
    minHeight: 8,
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
    justifyContent: 'space-evenly',
    alignItems: 'center',
    backgroundColor: '#F4EFE6',
    borderTopWidth: 1,
    borderTopColor: '#DCD2C5',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  accentKeyboardFallback: {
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

  a2GrammarIntro: {
    width: '100%',
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#EEF1E9',
    borderWidth: 1,
    borderColor: '#CFD7C6',
  },
  a2GrammarIntroLabel: {
    fontSize: 9,
    lineHeight: 11,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 1,
    color: '#66745D',
    marginBottom: 5,
  },
  a2GrammarIntroPattern: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#274B3A',
    marginBottom: 4,
  },
  a2GrammarIntroText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Lato_400Regular',
    color: '#50594A',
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
  sectionCompleteHomeButton: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#CFC7BC',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    backgroundColor: 'transparent',
  },
  sectionCompleteHomeButtonText: {
    fontSize: 12,
    fontFamily: 'Lato_700Bold',
    letterSpacing: 0.8,
    color: '#6F756C',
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
  levelBadgeWrap: {
    width: 66,
    height: 42,
    marginRight: 12,
    position: 'relative',
    justifyContent: 'center',
  },
  levelBadge: {
    width: 54,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#274B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  finitoStampWrap: {
    position: 'absolute',
    left: -10,
    top: -4,
    width: 74,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finitoStampImage: {
    width: '100%',
    height: '100%',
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
  levelMasteryText: {
    marginTop: -4,
    marginBottom: 7,
    fontSize: 10,
    lineHeight: 14,
    fontFamily: 'Lato_700Bold',
    color: '#6D7B66',
  },
  sectionMasteryText: {
    marginTop: 3,
    fontSize: 10,
    lineHeight: 14,
    fontFamily: 'Lato_700Bold',
    color: '#70806A',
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
  collectionBadgeVisualWrap: {
    width: 72,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collectionBadgeVisual: {
    width: 68,
    height: 92,
  },
  collectionBadgeVisualLocked: {
    opacity: 0.38,
  },
  collectionBadgePlaceholder: {
    width: 62,
    height: 84,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D8D1C7',
    backgroundColor: '#E7E1D8',
    opacity: 0.7,
  },
  collectionArtwork: {
    width: 88,
    height: 88,
  },
  a2LandscapeCollectionArtwork: {
    width: 112,
    height: 78,
    marginLeft: 4,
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
  a1MedalUnearned: {
    opacity: 0.22,
  },
  a1MedalEarned: {
    opacity: 1,
  },
  a1AssessmentRowLocked: {
    opacity: 0.72,
  },
  a1AssessmentRowReady: {
    borderColor: '#AAB9A5',
    backgroundColor: '#EEF1E9',
  },
  a1AssessmentRowChevron: {
    marginLeft: 8,
    fontSize: 24,
    fontFamily: 'Lato_400Regular',
    color: '#274B3A',
  },
  lockedLevelCard: {
    opacity: 0.58,
    backgroundColor: '#F5F1EB',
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
  sectionRowWithMastery: {
    width: '100%',
  },
  moduleMasteryButton: {
    marginHorizontal: 10,
    marginTop: 8,
    marginBottom: 10,
    minHeight: 58,
    borderRadius: 14,
    backgroundColor: '#274B3A',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  moduleMasteryButtonRetake: {
    backgroundColor: '#EEF1E9',
    borderWidth: 1,
    borderColor: '#AAB9A5',
  },
  moduleMasteryButtonTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  moduleMasteryButtonTitle: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1,
    fontFamily: 'Lato_700Bold',
    color: '#FFFFFF',
  },
  moduleMasteryButtonTitleRetake: {
    color: '#274B3A',
  },
  moduleMasteryButtonSubtitle: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'Lato_400Regular',
    color: '#E1E8DE',
  },
  moduleMasteryButtonSubtitleRetake: {
    color: '#758072',
  },
  moduleMasteryChevron: {
    fontSize: 25,
    lineHeight: 28,
    fontFamily: 'Lato_400Regular',
    color: '#FFFFFF',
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
  assessmentIntroBackButton: {
    alignSelf: 'flex-start',
    marginBottom: -6,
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
  streakLaurelRevealWrap: {
    position: 'absolute',
    width: 54,
    height: 54,
    left: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  streakLaurelImage: {
    position: 'absolute',
    width: 54,
    height: 54,
    bottom: 0,
    left: 0,
  },
  streakNumberAnimatedWrap: {
    position: 'absolute',
    width: 54,
    height: 54,
    top: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakNumber: {
    marginTop: -1,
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
  recognitionWordTouch: {
    minHeight: 70,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  recognitionWord: {
    fontSize: 38,
    lineHeight: 56,
    fontFamily: 'PlayfairDisplay_400Regular_Italic',
    color: '#2B2B2B',
    textAlign: 'center',
    paddingHorizontal: 4,
    paddingBottom: 4,
    overflow: 'visible',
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
  authSkipText: { fontSize: 12, fontFamily: 'Lato_700Bold', color: '#7C8F73' },

  dailyGoalPopupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(43, 43, 43, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  dailyGoalPopupImage: {
    width: '100%',
    maxWidth: 390,
    height: 330,
  },
  dailyGoalCheck: {
    fontSize: 19,
    fontFamily: 'Lato_700Bold',
    color: '#A9B99C',
  },


  // --- MY PROGRESS / MEDAL COLLECTION ---
  progressScreen: {
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 48,
  },
  progressTopBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    marginBottom: 4,
  },
  progressBackButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  progressBackGlyph: {
    fontSize: 36,
    lineHeight: 38,
    fontFamily: 'Lato_400Regular',
    color: '#274B3A',
  },
  progressTopBarLabel: {
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    color: '#7A746B',
    letterSpacing: 1.4,
  },
  progressTopBarSpacer: {
    width: 44,
    height: 44,
  },
  progressSimpleHeading: {
    width: '100%',
    marginTop: 0,
    marginBottom: 12,
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#274B3A',
  },
  progressEyebrow: {
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.3,
    marginBottom: 7,
  },
  progressTitle: {
    fontSize: 31,
    lineHeight: 38,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
  },
  progressIntro: {
    marginTop: 8,
    marginBottom: 24,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Lato_400Regular',
    color: '#777067',
    maxWidth: 360,
  },
  progressLevelCard: {
    width: '100%',
    backgroundColor: '#FBF8F2',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DED5C8',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 18,
    marginBottom: 16,
  },
  progressLevelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  progressLevelPill: {
    width: 48,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  progressLevelPillText: {
    fontSize: 16,
    fontFamily: 'Lato_700Bold',
    color: '#F4EFE6',
  },
  progressLevelHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  progressLevelTitle: {
    fontSize: 19,
    lineHeight: 24,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
  },
  progressLevelCount: {
    marginTop: 1,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Lato_400Regular',
    color: '#847D73',
  },
  progressFinalMedalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F0E8',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 17,
  },
  progressFinalMedalSlot: {
    width: 64,
    height: 96,
    borderRadius: 9,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C9C0B5',
    backgroundColor: '#F0EBE3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  progressFinalMedalSlotEarned: {
    borderWidth: 0,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
  },
  progressFinalMedalEmptyInner: {
    width: 46,
    height: 70,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#DED5CA',
  },
  progressFinalMedalImage: {
    width: 64,
    height: 96,
  },
  progressFinalMedalTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  progressFinalMedalTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Lato_700Bold',
    color: '#34312D',
  },
  progressFinalMedalSubtitle: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Lato_400Regular',
    color: '#8A8278',
  },
  progressBadgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  progressBadgeItem: {
    width: '33.3333%',
    paddingHorizontal: 5,
    marginBottom: 17,
    alignItems: 'center',
  },
  progressBadgeSlot: {
    width: 64,
    height: 96,
    borderRadius: 9,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C9C0B5',
    backgroundColor: '#F0EBE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBadgeSlotEarned: {
    borderWidth: 0,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
  },
  progressBadgeEmptyInner: {
    width: 46,
    height: 70,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#DED5CA',
  },
  progressBadgeImage: {
    width: 64,
    height: 96,
  },
  progressBadgeTitle: {
    width: '100%',
    minHeight: 34,
    marginTop: 7,
    paddingHorizontal: 1,
    fontSize: 10,
    lineHeight: 13,
    fontFamily: 'Lato_700Bold',
    color: '#5E584F',
    textAlign: 'center',
  },
  progressSectionLabel: {
    marginTop: 4,
    marginBottom: 10,
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.3,
  },
  streakCollectionCard: {
    width: '100%',
    backgroundColor: '#FBF8F2',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DED5C8',
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 4,
    marginBottom: 18,
  },
  streakCollectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  streakCollectionEyebrow: {
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
    letterSpacing: 1.2,
  },
  streakCollectionTitle: {
    marginTop: 3,
    fontSize: 20,
    lineHeight: 25,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
  },
  streakCollectionCountBubble: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#CFC5B7',
    backgroundColor: '#F2ECE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakCollectionCount: {
    fontSize: 15,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
  },
  streakCollectionIntro: {
    marginTop: 9,
    marginBottom: 16,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Lato_400Regular',
    color: '#7A7369',
    maxWidth: 340,
  },
  streakCoinGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  streakCoinItem: {
    width: '33.3333%',
    paddingHorizontal: 5,
    marginBottom: 15,
    alignItems: 'center',
  },
  streakCoinSlot: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C9C0B5',
    backgroundColor: '#F0EBE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakCoinSlotEarned: {
    borderWidth: 0,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
  },
  streakCoinSlotSpecial: {
    borderColor: '#C9B06B',
  },
  streakCoinEmptyInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#DDD3C7',
  },
  streakCoinImage: {
    width: 78,
    height: 78,
  },
  streakCoinLabel: {
    marginTop: 6,
    minHeight: 14,
    fontSize: 9,
    lineHeight: 12,
    fontFamily: 'Lato_700Bold',
    color: '#5F594F',
    textAlign: 'center',
    letterSpacing: 0.2,
  },

  // --- STREAK COIN DETAIL ---
  coinDetailScreen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 42,
    alignItems: 'center',
  },
  coinInteractionStage: {
    width: 320,
    height: 320,
    marginTop: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinCanvasWrap: {
    width: 320,
    height: 320,
  },
  coinCanvas: {
    width: 320,
    height: 320,
  },
  coinBody: {
    width: 276,
    height: 276,
    borderRadius: 138,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2B2B2B',
    shadowOpacity: 0.16,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 4 },
  },
  coinFaceLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinFaceImage: {
    width: 276,
    height: 276,
  },
  coinSideLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinSideImage: {
    width: 276,
    height: 276,
  },
  coinDragHint: {
    marginTop: 12,
    fontSize: 11,
    fontFamily: 'Lato_400Regular',
    color: '#8A8278',
  },

  // --- SHORT READING / COMPREHENSION ---
  readingScreen: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 44,
  },
  readingHeaderSpacer: {
    width: 42,
  },
  readingEyebrow: {
    marginTop: 26,
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  readingTitle: {
    marginTop: 8,
    fontSize: 31,
    lineHeight: 38,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  readingIntro: {
    marginTop: 10,
    marginBottom: 18,
    paddingHorizontal: 12,
    fontSize: 13,
    lineHeight: 20,
    fontFamily: 'Lato_400Regular',
    color: '#766F66',
    textAlign: 'center',
  },
  readingStoryCard: {
    width: '100%',
    backgroundColor: '#FBF8F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DED5C8',
    paddingHorizontal: 21,
    paddingVertical: 23,
    marginBottom: 22,
  },
  readingStoryText: {
    fontSize: 18,
    lineHeight: 29,
    fontFamily: 'Lato_400Regular',
    color: '#2F332F',
  },
  readingStoryToggle: {
    marginTop: 14,
    marginBottom: 14,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#D8D0C5',
    backgroundColor: '#F3EEE6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readingStoryToggleText: {
    fontSize: 10,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
    letterSpacing: 1.2,
  },
  readingStoryToggleChevron: {
    fontSize: 18,
    lineHeight: 18,
    fontFamily: 'Lato_400Regular',
    color: '#7C8F73',
  },
  readingReferenceCard: {
    width: '100%',
    marginBottom: 18,
    paddingHorizontal: 17,
    paddingVertical: 17,
    borderRadius: 15,
    backgroundColor: '#FBF8F2',
    borderWidth: 1,
    borderColor: '#DED5C8',
  },
  readingReferenceTitle: {
    marginBottom: 8,
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
  },
  readingReferenceText: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: 'Lato_400Regular',
    color: '#44423E',
  },
  readingQuestionCard: {
    width: '100%',
    marginTop: 10,
    marginBottom: 15,
    paddingHorizontal: 18,
    paddingVertical: 20,
    borderRadius: 17,
    backgroundColor: '#FBF8F2',
    borderWidth: 1,
    borderColor: '#DED5C8',
  },
  readingQuestionLabel: {
    marginBottom: 7,
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    color: '#7C8F73',
    letterSpacing: 1.35,
  },
  readingQuestionText: {
    fontSize: 22,
    lineHeight: 29,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
  },
  readingChoices: {
    width: '100%',
    marginBottom: 14,
  },
  readingChoice: {
    width: '100%',
    minHeight: 58,
    marginBottom: 9,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D9D1C6',
    backgroundColor: '#F7F3EC',
    flexDirection: 'row',
    alignItems: 'center',
  },
  readingChoiceCorrect: {
    borderColor: '#78906F',
    backgroundColor: '#EDF2E9',
  },
  readingChoiceIncorrect: {
    borderColor: '#B77A70',
    backgroundColor: '#F5E9E6',
  },
  readingChoiceMarker: {
    width: 30,
    height: 30,
    marginRight: 11,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#CFC6BA',
    backgroundColor: '#EEE8DF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  readingChoiceMarkerCorrect: {
    borderColor: '#78906F',
    backgroundColor: '#DDE8D7',
  },
  readingChoiceMarkerIncorrect: {
    borderColor: '#B77A70',
    backgroundColor: '#ECD6D1',
  },
  readingChoiceMarkerText: {
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    color: '#5E584F',
  },
  readingChoiceText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Lato_700Bold',
    color: '#3C3934',
  },
  readingFeedbackCard: {
    width: '100%',
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 14,
    borderWidth: 1,
  },
  readingFeedbackCardCorrect: {
    borderColor: '#A8B9A0',
    backgroundColor: '#F0F4ED',
  },
  readingFeedbackCardIncorrect: {
    borderColor: '#D0A29A',
    backgroundColor: '#F7EFED',
  },
  readingFeedbackLabel: {
    marginBottom: 5,
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    color: '#5E7257',
    letterSpacing: 1.2,
  },
  readingFeedbackText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Lato_400Regular',
    color: '#575149',
  },
  readingButtonDisabled: {
    opacity: 0.38,
  },
  readingResultScreen: {
    flexGrow: 1,
    paddingHorizontal: 25,
    paddingTop: 90,
    paddingBottom: 50,
    alignItems: 'center',
  },
  readingResultMark: {
    width: 66,
    height: 66,
    borderRadius: 33,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#B9C6B2',
    backgroundColor: '#EEF2EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  readingResultMarkText: {
    fontSize: 29,
    lineHeight: 32,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
  },
  readingResultTitle: {
    marginTop: 8,
    fontSize: 30,
    lineHeight: 37,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: '#2B2B2B',
    textAlign: 'center',
  },
  readingResultScore: {
    marginTop: 12,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
    textAlign: 'center',
  },
  readingResultText: {
    maxWidth: 340,
    marginTop: 12,
    marginBottom: 25,
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'Lato_400Regular',
    color: '#6D665E',
    textAlign: 'center',
  },
  readingSecondaryButton: {
    width: '100%',
    minHeight: 48,
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFC8BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  readingSecondaryButtonText: {
    fontSize: 11,
    fontFamily: 'Lato_700Bold',
    color: '#274B3A',
    letterSpacing: 1,
  },

  welcomeProgressCue: {
    position: 'absolute',
    right: 15,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(39,75,58,0.70)',
  },
  welcomeProgressCueText: {
    fontSize: 9,
    fontFamily: 'Lato_700Bold',
    color: '#F4EFE6',
    letterSpacing: 0.8,
  },
  welcomeProgressCueChevron: {
    marginLeft: 4,
    marginTop: -1,
    fontSize: 16,
    lineHeight: 16,
    fontFamily: 'Lato_400Regular',
    color: '#F4EFE6',
  },

});