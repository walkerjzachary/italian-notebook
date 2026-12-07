import AsyncStorage from '@react-native-async-storage/async-storage';

export const PRACTICE_REVIEW_STORAGE_KEY = '@the_italian_notebook/practice_review_v1';
export const MAX_ADAPTIVE_SESSION_ITEMS = 20;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MISSED_REVIEW_DELAY_MS = 4 * HOUR_MS;
const SUCCESS_REVIEW_INTERVALS_MS = [
  DAY_MS,
  3 * DAY_MS,
  7 * DAY_MS,
  14 * DAY_MS,
  30 * DAY_MS,
];

const normalizeReviewText = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?]/g, '')
    .replace(/\s+/g, ' ');

export const reviewKeyForItem = (activity, item) => {
  if ((activity === 'transform' || activity === 'dialogue') && item?.id) {
    return [
      activity,
      item?.level || '',
      normalizeReviewText(item?.category || ''),
      normalizeReviewText(item.id),
    ].join('|');
  }

  return [
    activity,
    item?.level || '',
    normalizeReviewText(item?.category || ''),
    normalizeReviewText(item?.italian || ''),
    normalizeReviewText(item?.english || ''),
  ].join('|');
};

const snapshotReviewItem = item => {
  if (!item || typeof item !== 'object') return null;
  return {
    id: item.id || undefined,
    level: item.level || undefined,
    category: item.category || undefined,
    italian: item.italian || undefined,
    english: item.english || undefined,
    source: item.source || undefined,
    instruction: item.instruction || undefined,
    answer: item.answer || undefined,
    answerEnglish: item.answerEnglish || undefined,
    answers: Array.isArray(item.answers) ? item.answers.slice(0, 4) : undefined,
    options: Array.isArray(item.options) ? item.options.slice(0, 6) : undefined,
    turns: Array.isArray(item.turns) ? item.turns.slice(-3) : undefined,
    cue: item.cue || undefined,
    mode: item.mode || undefined,
  };
};

export const loadReviewHistory = async () => {
  try {
    const stored = await AsyncStorage.getItem(PRACTICE_REVIEW_STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.warn('Unable to restore adaptive review history:', error);
    return {};
  }
};

export const persistReviewHistory = async history => {
  try {
    await AsyncStorage.setItem(
      PRACTICE_REVIEW_STORAGE_KEY,
      JSON.stringify(history && typeof history === 'object' ? history : {})
    );
  } catch (error) {
    console.warn('Unable to save adaptive review history:', error);
  }
};

export const applyReviewResult = (history, activity, item, result, metadata = {}) => {
  if (!item || !activity) return history || {};

  const safeHistory = history && typeof history === 'object' ? history : {};
  const key = reviewKeyForItem(activity, item);
  const now = Date.now();
  const previous = safeHistory[key] || {};
  let nextRecord;

  if (result === 'incorrect') {
    const errorType = metadata.errorType || 'general';
    nextRecord = {
      ...previous,
      firstSeenAt: previous.firstSeenAt || now,
      stage: 0,
      lastResult: 'incorrect',
      lastReviewedAt: now,
      nextReviewAt: now + MISSED_REVIEW_DELAY_MS,
      correctCount: Number(previous.correctCount || 0),
      incorrectCount: Number(previous.incorrectCount || 0) + 1,
      correctStreak: 0,
      lastSource: metadata.source || previous.lastSource || 'practice',
      lastErrorType: errorType,
      errorCounts: {
        ...(previous.errorCounts || {}),
        [errorType]: Number(previous.errorCounts?.[errorType] || 0) + 1,
      },
      activity,
      itemSnapshot: snapshotReviewItem(item) || previous.itemSnapshot || null,
      lastUserAnswer: metadata.userAnswer || previous.lastUserAnswer || null,
      lastTargetAnswer: metadata.targetAnswer || previous.lastTargetAnswer || null,
      lastHint: metadata.hint || previous.lastHint || null,
    };
  } else {
    const hadPreviousRecord = Boolean(safeHistory[key]);
    const previousStage = Math.max(0, Number(previous.stage || 0));
    const previousNextReviewAt = Number(previous.nextReviewAt || 0);
    const isLessonResult = metadata.source === 'lesson';
    const dueForProgression =
      hadPreviousRecord &&
      !isLessonResult &&
      (previousNextReviewAt <= 0 || previousNextReviewAt <= now);

    // Stage 1 is the first successful exposure. Later stages only advance when
    // the scheduled interval has actually elapsed. Extra early practice still
    // counts as practice, but it cannot manufacture long-term mastery by
    // repeatedly tapping through the same item in one sitting. Replaying a course
    // lesson also does not advance retention intervals; mastery comes from later
    // retrieval in review/practice.
    let nextStage = previousStage;
    let nextReviewAt = previousNextReviewAt;

    if (!hadPreviousRecord) {
      nextStage = 1;
      nextReviewAt = now + SUCCESS_REVIEW_INTERVALS_MS[0];
    } else if (dueForProgression) {
      nextStage = Math.min(previousStage + 1, SUCCESS_REVIEW_INTERVALS_MS.length);
      const interval = SUCCESS_REVIEW_INTERVALS_MS[Math.max(0, nextStage - 1)];
      nextReviewAt = now + interval;
    } else if (!Number.isFinite(nextReviewAt) || nextReviewAt <= 0) {
      const safeStage = Math.max(1, previousStage);
      nextReviewAt = now + SUCCESS_REVIEW_INTERVALS_MS[Math.max(0, safeStage - 1)];
    }

    const previousDelayedCorrectCount = Number.isFinite(previous.delayedCorrectCount)
      ? Math.max(0, Number(previous.delayedCorrectCount))
      : Math.max(0, previousStage - 1);
    const delayedCorrectCount =
      dueForProgression
        ? previousDelayedCorrectCount + 1
        : previousDelayedCorrectCount;

    nextRecord = {
      ...previous,
      firstSeenAt: previous.firstSeenAt || now,
      stage: nextStage,
      lastResult: 'correct',
      lastReviewedAt: now,
      nextReviewAt,
      correctCount: Number(previous.correctCount || 0) + 1,
      incorrectCount: Number(previous.incorrectCount || 0),
      correctStreak: Number(previous.correctStreak || 0) + 1,
      delayedCorrectCount,
      lastDelayedCorrectAt: dueForProgression ? now : previous.lastDelayedCorrectAt || null,
      lastSource: metadata.source || previous.lastSource || 'practice',
      activity,
      itemSnapshot: snapshotReviewItem(item) || previous.itemSnapshot || null,
      lastTargetAnswer: metadata.targetAnswer || previous.lastTargetAnswer || null,
    };
  }

  return {
    ...safeHistory,
    [key]: nextRecord,
  };
};

export const selectAdaptiveItems = (
  pool,
  activity,
  history,
  limit = MAX_ADAPTIVE_SESSION_ITEMS
) => {
  const now = Date.now();
  const safeHistory = history && typeof history === 'object' ? history : {};
  const annotated = pool.map(item => {
    const key = reviewKeyForItem(activity, item);
    return { item, record: safeHistory[key] || null };
  });

  const due = annotated
    .filter(entry => entry.record && Number(entry.record.nextReviewAt || 0) <= now)
    .sort((a, b) => {
      const aMiss = a.record?.lastResult === 'incorrect' ? 0 : 1;
      const bMiss = b.record?.lastResult === 'incorrect' ? 0 : 1;
      if (aMiss !== bMiss) return aMiss - bMiss;
      return Number(a.record?.nextReviewAt || 0) - Number(b.record?.nextReviewAt || 0);
    });

  const unseen = annotated.filter(entry => !entry.record);
  for (let i = unseen.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [unseen[i], unseen[j]] = [unseen[j], unseen[i]];
  }

  const upcoming = annotated
    .filter(entry => entry.record && Number(entry.record.nextReviewAt || 0) > now)
    .sort((a, b) => {
      const aMiss = a.record?.lastResult === 'incorrect' ? 0 : 1;
      const bMiss = b.record?.lastResult === 'incorrect' ? 0 : 1;
      if (aMiss !== bMiss) return aMiss - bMiss;
      return Number(a.record?.nextReviewAt || 0) - Number(b.record?.nextReviewAt || 0);
    });

  // Respect the schedule when anything is genuinely due or still unseen.
  // If the learner deliberately opens Practice with nothing due, allow an
  // optional maintenance session using the nearest upcoming material.
  const scheduledNow = [...due, ...unseen];
  const source = scheduledNow.length > 0 ? scheduledNow : upcoming;

  return source
    .slice(0, Math.min(limit, source.length))
    .map(entry => entry.item);
};

export const getReviewCounts = (pool, activity, history) => {
  const now = Date.now();
  const safeHistory = history && typeof history === 'object' ? history : {};
  let due = 0;
  let newCount = 0;

  pool.forEach(item => {
    const record = safeHistory[reviewKeyForItem(activity, item)];
    if (!record) {
      newCount += 1;
    } else if (Number(record.nextReviewAt || 0) <= now) {
      due += 1;
    }
  });

  return { total: pool.length, due, newCount };
};

export const selectMistakeReviewItems = (pools, history, limit = 18) => {
  const safeHistory = history && typeof history === 'object' ? history : {};
  const activities = ['words', 'build', 'write', 'transform', 'listen', 'listenBuild', 'dictation', 'speaking', 'shadowing'];
  const now = Date.now();
  const rankedByActivity = {};

  activities.forEach(activity => {
    rankedByActivity[activity] = (pools?.[activity] || [])
      .map(item => ({ item, record: safeHistory[reviewKeyForItem(activity, item)] || null }))
      .filter(entry => Number(entry.record?.incorrectCount || 0) > 0)
      .sort((a, b) => {
        const aNeeds = a.record?.lastResult === 'incorrect' ? 1 : 0;
        const bNeeds = b.record?.lastResult === 'incorrect' ? 1 : 0;
        if (aNeeds !== bNeeds) return bNeeds - aNeeds;
        const aDue = Number(a.record?.nextReviewAt || 0) <= now ? 1 : 0;
        const bDue = Number(b.record?.nextReviewAt || 0) <= now ? 1 : 0;
        if (aDue !== bDue) return bDue - aDue;
        const aErrors = Number(a.record?.incorrectCount || 0);
        const bErrors = Number(b.record?.incorrectCount || 0);
        if (aErrors !== bErrors) return bErrors - aErrors;
        return Number(b.record?.lastReviewedAt || 0) - Number(a.record?.lastReviewedAt || 0);
      });
  });

  const selected = [];
  let cursor = 0;
  while (selected.length < Math.max(1, Number(limit || 18))) {
    let addedThisPass = false;
    for (const activity of activities) {
      const entry = rankedByActivity[activity]?.[cursor];
      if (!entry) continue;
      selected.push({ activity, item: entry.item });
      addedThisPass = true;
      if (selected.length >= Math.max(1, Number(limit || 18))) break;
    }
    if (!addedThisPass) break;
    cursor += 1;
  }

  for (let i = selected.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }

  return selected.map((entry, index) => ({
    ...entry,
    direction:
      entry.activity === 'words'
        ? index % 2 === 0
          ? 'it-en'
          : 'en-it'
        : null,
  }));
};

export const MAX_DAILY_REVIEW_ITEMS = 18;

const adaptiveEntriesForDailyReview = (pool, activity, history) => {
  const now = Date.now();
  const safeHistory = history && typeof history === 'object' ? history : {};
  const annotated = pool.map(item => {
    const key = reviewKeyForItem(activity, item);
    return { item, record: safeHistory[key] || null };
  });

  const due = annotated
    .filter(entry => entry.record && Number(entry.record.nextReviewAt || 0) <= now)
    .sort((a, b) => {
      const aMiss = a.record?.lastResult === 'incorrect' ? 0 : 1;
      const bMiss = b.record?.lastResult === 'incorrect' ? 0 : 1;
      if (aMiss !== bMiss) return aMiss - bMiss;

      const aErrors = Number(a.record?.incorrectCount || 0);
      const bErrors = Number(b.record?.incorrectCount || 0);
      if (aErrors !== bErrors) return bErrors - aErrors;

      return Number(a.record?.nextReviewAt || 0) - Number(b.record?.nextReviewAt || 0);
    });

  const unseen = annotated.filter(entry => !entry.record);
  for (let i = unseen.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [unseen[i], unseen[j]] = [unseen[j], unseen[i]];
  }

  const upcoming = annotated
    .filter(entry => entry.record && Number(entry.record.nextReviewAt || 0) > now)
    .sort((a, b) => {
      const aMiss = a.record?.lastResult === 'incorrect' ? 0 : 1;
      const bMiss = b.record?.lastResult === 'incorrect' ? 0 : 1;
      if (aMiss !== bMiss) return aMiss - bMiss;

      const aErrors = Number(a.record?.incorrectCount || 0);
      const bErrors = Number(b.record?.incorrectCount || 0);
      if (aErrors !== bErrors) return bErrors - aErrors;

      return Number(a.record?.nextReviewAt || 0) - Number(b.record?.nextReviewAt || 0);
    });

  // Daily Review should always feel like a complete session. Truly due items
  // come first, unseen learned material comes next, and only then do we pull
  // the nearest upcoming items for maintenance.
  return [...due, ...unseen, ...upcoming];
};

const dailySentenceKey = item =>
  [
    item?.level || '',
    normalizeReviewText(item?.category || ''),
    normalizeReviewText(item?.italian || ''),
    normalizeReviewText(item?.english || ''),
  ].join('|');

const interleaveDailyReviewItems = groups => {
  const queues = {
    words: [...(groups.words || [])],
    build: [...(groups.build || [])],
    write: [...(groups.write || [])],
    transform: [...(groups.transform || [])],
    listen: [...(groups.listen || [])],
    listenBuild: [...(groups.listenBuild || [])],
    dictation: [...(groups.dictation || [])],
    speaking: [...(groups.speaking || [])],
    shadowing: [...(groups.shadowing || [])],
  };
  const mixed = [];
  let lastActivity = null;

  while (
    queues.words.length ||
    queues.build.length ||
    queues.write.length ||
    queues.transform.length ||
    queues.listen.length ||
    queues.listenBuild.length ||
    queues.dictation.length ||
    queues.speaking.length ||
    queues.shadowing.length
  ) {
    const available = ['words', 'build', 'write', 'transform', 'listen', 'listenBuild', 'dictation', 'speaking', 'shadowing'].filter(
      activity => queues[activity].length
    );
    if (!available.length) break;

    // Rotate the starting activity from one pass to the next so the session
    // does not settle into a predictable Words -> Build -> Write pattern.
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

    available.forEach(activity => {
      const item = queues[activity].shift();
      if (!item) return;
      mixed.push({ activity, item });
      lastActivity = activity;
    });
  }

  return mixed;
};

export const selectDailyMixedReviewItems = (
  pools,
  history,
  limit = MAX_DAILY_REVIEW_ITEMS
) => {
  const safeLimit = Math.max(1, Number(limit || MAX_DAILY_REVIEW_ITEMS));
  const activities = ['words', 'build', 'write', 'transform', 'listen', 'listenBuild', 'dictation', 'speaking', 'shadowing'];
  const desiredCounts = {
    words: 3,
    build: 3,
    write: 2,
    transform: 2,
    listen: 2,
    listenBuild: 2,
    dictation: 2,
    speaking: 1,
    shadowing: 1,
  };

  const ranked = {
    words: adaptiveEntriesForDailyReview(pools?.words || [], 'words', history),
    build: adaptiveEntriesForDailyReview(pools?.build || [], 'build', history),
    write: adaptiveEntriesForDailyReview(pools?.write || [], 'write', history),
    transform: adaptiveEntriesForDailyReview(
      pools?.transform || [],
      'transform',
      history
    ),
    listen: adaptiveEntriesForDailyReview(pools?.listen || [], 'listen', history),
    listenBuild: adaptiveEntriesForDailyReview(
      pools?.listenBuild || [],
      'listenBuild',
      history
    ),
    dictation: adaptiveEntriesForDailyReview(
      pools?.dictation || [],
      'dictation',
      history
    ),
    speaking: adaptiveEntriesForDailyReview(
      pools?.speaking || [],
      'speaking',
      history
    ),
    shadowing: adaptiveEntriesForDailyReview(
      pools?.shadowing || [],
      'shadowing',
      history
    ),
  };

  const selected = {
    words: [],
    build: [],
    write: [],
    transform: [],
    listen: [],
    listenBuild: [],
    dictation: [],
    speaking: [],
    shadowing: [],
  };
  const usedSentenceKeys = new Set();

  // Dialogues are currently tabled. Daily Review stays at 18 items with a
  // balanced mix of vocabulary, production, grammar, listening, and speaking.
  // A full session aims for 3 Words, 3 Build, 2 Write, 2 Transform,
  // 2 Listen & Choose, 2 Listen & Build, 2 Dictation, 1 Say It, and 1 Shadow item.
  activities.forEach(activity => {
    const target = Math.min(desiredCounts[activity] || 0, safeLimit);

    for (const entry of ranked[activity]) {
      if (selected[activity].length >= target) break;

      if (
        activity === 'build' ||
        activity === 'write' ||
        activity === 'listen' ||
        activity === 'listenBuild' ||
        activity === 'dictation' ||
        activity === 'speaking' ||
        activity === 'shadowing'
      ) {
        const sentenceKey = dailySentenceKey(entry.item);
        if (usedSentenceKeys.has(sentenceKey)) continue;
        usedSentenceKeys.add(sentenceKey);
      }

      selected[activity].push(entry.item);
    }
  });

  let selectedCount = activities.reduce(
    (sum, activity) => sum + selected[activity].length,
    0
  );

  if (selectedCount < safeLimit) {
    const extras = [];
    activities.forEach(activity => {
      const alreadySelected = new Set(
        selected[activity].map(item => reviewKeyForItem(activity, item))
      );
      ranked[activity].forEach(entry => {
        if (!alreadySelected.has(reviewKeyForItem(activity, entry.item))) {
          extras.push({ activity, item: entry.item });
        }
      });
    });

    for (const candidate of extras) {
      if (selectedCount >= safeLimit) break;

      if (
        candidate.activity === 'build' ||
        candidate.activity === 'write' ||
        candidate.activity === 'listen' ||
        candidate.activity === 'listenBuild' ||
        candidate.activity === 'dictation' ||
        candidate.activity === 'speaking' ||
        candidate.activity === 'shadowing'
      ) {
        const sentenceKey = dailySentenceKey(candidate.item);
        if (usedSentenceKeys.has(sentenceKey)) continue;
        usedSentenceKeys.add(sentenceKey);
      }

      selected[candidate.activity].push(candidate.item);
      selectedCount += 1;
    }
  }

  if (selectedCount < safeLimit) {
    const existingActivityKeys = new Set();
    activities.forEach(activity => {
      selected[activity].forEach(item =>
        existingActivityKeys.add(reviewKeyForItem(activity, item))
      );
    });

    for (const activity of activities) {
      for (const entry of ranked[activity]) {
        if (selectedCount >= safeLimit) break;
        const activityKey = reviewKeyForItem(activity, entry.item);
        if (existingActivityKeys.has(activityKey)) continue;
        selected[activity].push(entry.item);
        existingActivityKeys.add(activityKey);
        selectedCount += 1;
      }
      if (selectedCount >= safeLimit) break;
    }
  }

  const mixed = interleaveDailyReviewItems(selected).slice(0, safeLimit);

  return mixed.map((entry, index) => ({
    ...entry,
    direction:
      entry.activity === 'words'
        ? index % 2 === 0
          ? 'it-en'
          : 'en-it'
        : null,
  }));
};
