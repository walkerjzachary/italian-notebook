const ARTICLES = new Set(['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una']);
const AUXILIARIES = new Set([
  'ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno',
  'sono', 'sei', 'è', 'siamo', 'siete',
  'ero', 'eri', 'era', 'eravamo', 'eravate', 'erano',
  'sarò', 'sarai', 'sarà', 'saremo', 'sarete', 'saranno',
  'avrò', 'avrai', 'avrà', 'avremo', 'avrete', 'avranno',
]);
const PREPOSITIONS = new Set([
  'a', 'di', 'da', 'in', 'con', 'su', 'per', 'tra', 'fra',
  'al', 'allo', 'alla', 'ai', 'agli', 'alle',
  'del', 'dello', 'della', 'dei', 'degli', 'delle',
  'nel', 'nello', 'nella', 'nei', 'negli', 'nelle',
  'sul', 'sullo', 'sulla', 'sui', 'sugli', 'sulle',
]);
const PRONOUNS = new Set([
  'mi', 'ti', 'si', 'ci', 'vi', 'lo', 'la', 'li', 'le', 'gli', 'ne',
  'me', 'te', 'lui', 'lei', 'noi', 'voi', 'loro',
]);
const CONNECTORS = new Set([
  'e', 'ma', 'perché', 'quindi', 'poi', 'prima', 'mentre', 'quando',
  'se', 'anche', 'però', 'allora', 'siccome', 'benché', 'sebbene',
]);
const NEGATION = new Set(['non', 'mai', 'nessuno', 'niente']);

const LABELS = {
  accent: 'Accent',
  apostrophe: 'Apostrophe',
  article: 'Article / gender',
  missing_article: 'Article / gender',
  auxiliary: 'Auxiliary verb',
  missing_auxiliary: 'Auxiliary verb',
  preposition: 'Preposition',
  missing_preposition: 'Preposition',
  pronoun: 'Pronoun',
  missing_pronoun: 'Pronoun',
  connector: 'Connector',
  missing_connector: 'Connector',
  negation: 'Negation',
  agreement: 'Agreement',
  verb_form: 'Verb form / tense',
  word_order: 'Word order',
  missing_word: 'Missing word',
  extra_word: 'Extra word',
  spelling: 'Spelling',
  vocabulary: 'Vocabulary',
  meaning: 'Vocabulary meaning',
  grammar: 'Grammar',
  writing: 'Writing',
  build: 'Sentence building',
  listening: 'Listening meaning',
  'listening-meaning': 'Listening meaning',
  'listening-word-order': 'Listening word order',
  dictation: 'Dictation',
  'conversation-choice': 'Conversation choice',
  'conversation-production': 'Conversation production',
  'speaking-production': 'Spoken production',
  'shadowing-pronunciation': 'Pronunciation / rhythm',
  'shadowing-recognition': 'Shadowing accuracy',
  general: 'General',
};

export const normalizeItalianAnswer = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?]/g, '')
    .replace(/\s+/g, ' ');

const stripAccents = value =>
  String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const tokenize = value => normalizeItalianAnswer(value).split(/\s+/).filter(Boolean);

const tokenDiff = (userTokens, targetTokens) => {
  const rows = userTokens.length + 1;
  const cols = targetTokens.length + 1;
  const dp = Array.from({ length: rows }, () => Array(cols).fill(0));

  for (let i = 0; i < rows; i += 1) dp[i][0] = i;
  for (let j = 0; j < cols; j += 1) dp[0][j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const replaceCost = userTokens[i - 1] === targetTokens[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + replaceCost
      );
    }
  }

  const edits = [];
  let i = userTokens.length;
  let j = targetTokens.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && userTokens[i - 1] === targetTokens[j - 1]) {
      i -= 1;
      j -= 1;
      continue;
    }

    const substitution = i > 0 && j > 0 ? dp[i - 1][j - 1] : Infinity;
    const deletion = i > 0 ? dp[i - 1][j] : Infinity;
    const insertion = j > 0 ? dp[i][j - 1] : Infinity;
    const best = Math.min(substitution, deletion, insertion);

    if (best === substitution) {
      edits.push({
        type: 'replace',
        user: userTokens[i - 1],
        target: targetTokens[j - 1],
        userIndex: i - 1,
        targetIndex: j - 1,
      });
      i -= 1;
      j -= 1;
    } else if (best === deletion) {
      edits.push({
        type: 'extra',
        user: userTokens[i - 1],
        target: null,
        userIndex: i - 1,
        targetIndex: j,
      });
      i -= 1;
    } else {
      edits.push({
        type: 'missing',
        user: null,
        target: targetTokens[j - 1],
        userIndex: i,
        targetIndex: j - 1,
      });
      j -= 1;
    }
  }

  return edits.reverse();
};

const sameTokenCounts = (a, b) => {
  if (a.length !== b.length) return false;
  const counts = new Map();
  a.forEach(token => counts.set(token, (counts.get(token) || 0) + 1));
  for (const token of b) {
    const count = counts.get(token) || 0;
    if (!count) return false;
    if (count === 1) counts.delete(token);
    else counts.set(token, count - 1);
  }
  return counts.size === 0;
};

const levenshtein = (a, b) => {
  const left = String(a || '');
  const right = String(b || '');
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const temp = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        previous + (left[i - 1] === right[j - 1] ? 0 : 1)
      );
      previous = temp;
    }
  }
  return row[right.length];
};

const sharedStemLength = (a, b) => {
  const left = String(a || '');
  const right = String(b || '');
  let count = 0;
  while (count < left.length && count < right.length && left[count] === right[count]) count += 1;
  return count;
};

const looksLikeAgreement = (received, expected) => {
  if (!received || !expected) return false;
  const endings = /(?:o|a|i|e)$/;
  if (!endings.test(received) || !endings.test(expected)) return false;
  return sharedStemLength(received, expected) >= Math.max(3, Math.min(received.length, expected.length) - 2);
};

const looksLikeVerbForm = (received, expected) => {
  if (!received || !expected) return false;
  const verbEnding = /(?:o|i|a|iamo|ate|ano|uto|ito|ato|ata|ati|ate|avo|avi|ava|avamo|avate|avano|evo|evi|eva|evamo|evate|evano|ivo|ivi|iva|ivamo|ivate|ivano|erò|erai|erà|eremo|erete|eranno|irò|irai|irà|iremo|irete|iranno|rei|resti|rebbe|remmo|reste|rebbero)$/;
  if (!verbEnding.test(received) || !verbEnding.test(expected)) return false;
  return sharedStemLength(received, expected) >= 3;
};

const locationText = (targetTokens, targetIndex) => {
  const previous = targetTokens[targetIndex - 1] || null;
  const next = targetTokens[targetIndex + 1] || null;
  if (previous && next) return `between “${previous}” and “${next}”`;
  if (previous) return `after “${previous}”`;
  if (next) return `before “${next}”`;
  return 'in this sentence';
};

export const mistakeTypeLabel = type => LABELS[type] || 'General';

export const mistakeGroupForType = (type, activity = '') => {
  if (activity === 'words' || type === 'vocabulary') return 'words';
  if (['listen', 'listenBuild', 'dictation'].includes(activity) || String(type).startsWith('listening') || type === 'dictation') return 'listening';
  if (activity === 'dialogue' || String(type).startsWith('conversation')) return 'conversation';
  if (['speaking', 'shadowing'].includes(activity) || String(type).startsWith('speaking') || String(type).startsWith('shadowing')) return 'speaking';
  return 'grammar';
};

export const analyzeItalianMistake = (userText = '', targetText = '') => {
  const user = normalizeItalianAnswer(userText);
  const target = normalizeItalianAnswer(targetText);
  if (!user || !target || user === target) return null;

  const userTokens = tokenize(user);
  const targetTokens = tokenize(target);
  const edits = tokenDiff(userTokens, targetTokens);

  if (sameTokenCounts(userTokens, targetTokens)) {
    const mismatchIndex = userTokens.findIndex((token, index) => token !== targetTokens[index]);
    return {
      type: 'word_order',
      label: mistakeTypeLabel('word_order'),
      editCount: edits.length,
      expected: targetTokens[mismatchIndex] || null,
      received: userTokens[mismatchIndex] || null,
      targetIndex: mismatchIndex,
      location: locationText(targetTokens, mismatchIndex),
    };
  }

  const edit = edits[0];
  if (!edit) return { type: 'general', label: mistakeTypeLabel('general'), editCount: 0 };

  if (edit.type === 'missing') {
    const expected = edit.target;
    let type = 'missing_word';
    if (ARTICLES.has(expected)) type = 'missing_article';
    else if (AUXILIARIES.has(expected)) type = 'missing_auxiliary';
    else if (PREPOSITIONS.has(expected)) type = 'missing_preposition';
    else if (PRONOUNS.has(expected)) type = 'missing_pronoun';
    else if (CONNECTORS.has(expected)) type = 'missing_connector';
    else if (NEGATION.has(expected)) type = 'negation';

    return {
      type,
      label: mistakeTypeLabel(type),
      editCount: edits.length,
      expected,
      received: null,
      targetIndex: edit.targetIndex,
      location: locationText(targetTokens, edit.targetIndex),
    };
  }

  if (edit.type === 'extra') {
    return {
      type: 'extra_word',
      label: mistakeTypeLabel('extra_word'),
      editCount: edits.length,
      expected: null,
      received: edit.user,
      targetIndex: edit.targetIndex,
      location: locationText(targetTokens, Math.max(0, edit.targetIndex)),
    };
  }

  const received = edit.user;
  const expected = edit.target;
  let type = 'vocabulary';

  if (stripAccents(received) === stripAccents(expected) && received !== expected) type = 'accent';
  else if (received.replace(/'/g, '') === expected.replace(/'/g, '') && received !== expected) type = 'apostrophe';
  else if (ARTICLES.has(received) || ARTICLES.has(expected)) type = 'article';
  else if (AUXILIARIES.has(received) || AUXILIARIES.has(expected)) type = 'auxiliary';
  else if (PREPOSITIONS.has(received) || PREPOSITIONS.has(expected)) type = 'preposition';
  else if (PRONOUNS.has(received) || PRONOUNS.has(expected)) type = 'pronoun';
  else if (CONNECTORS.has(received) || CONNECTORS.has(expected)) type = 'connector';
  else if (NEGATION.has(received) || NEGATION.has(expected)) type = 'negation';
  else if (looksLikeAgreement(received, expected)) type = 'agreement';
  else if (looksLikeVerbForm(received, expected)) type = 'verb_form';
  else if (levenshtein(received, expected) <= 2) type = 'spelling';

  return {
    type,
    label: mistakeTypeLabel(type),
    editCount: edits.length,
    expected,
    received,
    targetIndex: edit.targetIndex,
    location: locationText(targetTokens, edit.targetIndex),
  };
};

export const getProgressiveMistakeHint = (analysis, attempt = 1) => {
  if (!analysis) return 'Compare your answer with the pattern you learned and change one part at a time.';
  const { type, expected, received, location } = analysis;

  const first = {
    word_order: 'You have the right words, but their order needs changing. Keep every word and move only what is misplaced.',
    missing_article: `The noun phrase ${location} needs an article.`,
    article: `The article ${location} does not agree with the noun here.`,
    missing_auxiliary: `The verb phrase ${location} is missing its helper verb.`,
    auxiliary: `Check the helper verb ${location}.`,
    missing_preposition: `A preposition is missing ${location}.`,
    preposition: `Check the preposition ${location}.`,
    missing_pronoun: `A short pronoun is missing ${location}.`,
    pronoun: `Check the pronoun ${location}.`,
    missing_connector: `The two parts need a linking word ${location}.`,
    connector: `Check the linking word ${location}.`,
    negation: 'Check how the negative expression is built. In Italian, non normally sits directly before the verb or helper verb.',
    agreement: `The word “${received}” has the right basic meaning, but its ending does not agree with the person or noun.`,
    verb_form: `“${received}” is the verb to fix. Check the tense and person required by the sentence.`,
    accent: `“${received}” has the right letters, but the accent needs attention.`,
    apostrophe: `Check the apostrophe in “${received}”.`,
    extra_word: `There is one unnecessary word ${location}.`,
    missing_word: `One word is missing ${location}.`,
    spelling: `The word “${received}” is very close. Check its spelling.`,
    vocabulary: `The word “${received}” is where your sentence first differs from the target.`,
  };

  if (attempt <= 1) return first[type] || `Focus on the ${analysis.label.toLowerCase()} ${location}.`;

  if (attempt === 2) {
    if (type === 'word_order') {
      return expected
        ? `Keep the same words. In the target order, “${expected}” belongs ${location}.`
        : 'Keep the same words, but rebuild the sequence from the beginning.';
    }
    if (type === 'agreement') return `Match the ending to the subject or noun. Here the form should end like “${expected}”.`;
    if (type === 'verb_form') return `Use the verb form “${expected}” ${location}; the rest of the sentence can stay as it is.`;
    if (type === 'accent') return `Write “${expected}” with the correct accent.`;
    if (type === 'apostrophe') return `Here the correct written form is “${expected}”.`;
    if (type === 'extra_word') return `Remove “${received}” ${location}.`;
    if (expected) return `The part ${location} should use “${expected}”${received ? ` rather than “${received}”` : ''}.`;
  }

  if (expected && received) return `Exact repair: change “${received}” to “${expected}” ${location}.`;
  if (expected) return `Exact repair: add “${expected}” ${location}.`;
  if (received) return `Exact repair: remove “${received}” ${location}.`;
  return 'Rebuild the sentence using the learned target pattern, one phrase at a time.';
};
