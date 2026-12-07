import { words } from '../words';
import { sentences } from '../sentences';

export const MASTERY_MODULES = [
  {
    id: 'A1::Essentials',
    level: 'A1',
    title: 'Essentials',
    sections: ['Everyday Essentials', 'Food & Drink', 'People & Family', 'At Home', 'Around Town', 'Simple Needs & Problems'],
  },
  {
    id: 'A1::Daily Life',
    level: 'A1',
    title: 'Daily Life',
    sections: ['Daily Routine', 'Time & Schedules', 'Work & Study', 'Free Time'],
  },
  {
    id: 'A1::People & Descriptions',
    level: 'A1',
    title: 'People & Descriptions',
    sections: ['Appearance', 'Personality', 'Clothes & Colors', 'Describing People'],
  },
  {
    id: 'A1::Getting Around',
    level: 'A1',
    title: 'Getting Around',
    sections: ['Transport', 'Directions', 'Tickets & Stations', 'Simple Travel'],
  },
  {
    id: 'A1::Shopping & Services',
    level: 'A1',
    title: 'Shopping & Services',
    sections: ['Numbers & Prices', 'In a Shop', 'Clothes & Sizes', 'Everyday Services', 'Paying & Asking for Help'],
  },
  {
    id: 'A1::Plans & Simple Communication',
    level: 'A1',
    title: 'Plans & Simple Communication',
    sections: ['Days & Dates', 'Weather', 'Making Plans', 'Invitations & Responses', 'Messages & Simple Communication'],
  },

  {
    id: 'A2::Past & Experiences',
    level: 'A2',
    title: 'Past & Experiences',
    sections: ['Yesterday & Recent Events', 'Going Places', 'Asking About the Past', 'Life Experiences', 'Telling What Happened'],
  },
  {
    id: 'A2::Opinions & Interactions',
    level: 'A2',
    title: 'Opinions & Interactions',
    sections: ['Opinions & Preferences', 'Comparisons', 'Suggestions & Invitations', 'Everyday Problems', 'Explaining Choices'],
  },
  {
    id: 'A2::Future & Arrangements',
    level: 'A2',
    title: 'Future & Arrangements',
    sections: ['Intentions & Near Future', 'Future Simple', 'Planning Together', 'Appointments & Changes', 'Predictions & Possibilities'],
  },
  {
    id: 'A2::Past Habits & Background',
    level: 'A2',
    title: 'Past Habits & Background',
    sections: ['When I Was Younger', 'Past Routines', 'What Things Were Like', 'While It Was Happening', 'Background vs Completed Events'],
  },
  {
    id: 'A2::Everyday Problems & Solutions',
    level: 'A2',
    title: 'Everyday Problems & Solutions',
    sections: ['Hotel & Accommodation', 'Lost Things & Documents', 'Transport Problems', 'Pharmacy & Feeling Unwell', 'Asking for Help & Solutions'],
  },
  {
    id: 'A2::Travel, Stories & Life Events',
    level: 'A2',
    title: 'Travel, Stories & Life Events',
    sections: ['Trips & Travel Memories', 'Important Life Events', 'Reactions & Feelings', 'Telling a Story Clearly', 'My A2 Story'],
  },

  {
    id: 'B1::Opinions, Reasons & Discussion',
    level: 'B1',
    title: 'Opinions, Reasons & Discussion',
    sections: ['What I Think', 'Agreeing & Disagreeing', 'Giving Reasons', 'Contrasting Ideas', 'Discussing a Topic'],
  },
  {
    id: 'B1::Experiences & Storytelling',
    level: 'B1',
    title: 'Experiences & Storytelling',
    sections: ['Memorable Experiences', 'Setting the Scene', 'What Had Happened', 'Unexpected Turns', 'Telling the Whole Story'],
  },
  {
    id: 'B1::Work & Study',
    level: 'B1',
    title: 'Work & Study',
    sections: ['Roles & Responsibilities', 'Experience & Skills', 'Learning & Progress', 'Deadlines & Priorities', 'Explaining Work & Study'],
  },
  {
    id: 'B1::Travel & Situations',
    level: 'B1',
    title: 'Travel & Situations',
    sections: ['Planning & Booking', 'Getting Information', 'Requests & Arrangements', 'When Plans Change', 'Handling the Situation'],
  },
  {
    id: 'B1::Relationships & Social Life',
    level: 'B1',
    title: 'Relationships & Social Life',
    sections: ['Meeting & Connecting', 'Friendship & Trust', 'Keeping in Touch', 'Misunderstandings & Making Up', 'Relationships in Real Life'],
  },
  {
    id: 'B1::Problems, Advice & Decisions',
    level: 'B1',
    title: 'Problems, Advice & Decisions',
    sections: ['Dilemmas & Uncertainty', 'Giving Advice', 'Weighing the Options', 'Making a Decision', 'Looking Back on Choices'],
  },
  {
    id: 'B1::Media, Culture & Everyday Society',
    level: 'B1',
    title: 'Media, Culture & Everyday Society',
    sections: ['News & Information', 'Film, Music & Books', 'Online Life', 'Customs & Everyday Society', 'Discussing Culture & Society'],
  },

  {
    id: 'B2::Nuanced Opinions & Argumentation',
    level: 'B2',
    title: 'Nuanced Opinions & Argumentation',
    sections: ['Framing a Position', 'Degrees of Certainty', 'Building an Argument', 'Concession & Counterargument', 'Defending a Viewpoint'],
  },
  {
    id: 'B2::Complex Narratives & Experiences',
    level: 'B2',
    title: 'Complex Narratives & Experiences',
    sections: ['Narrative Structure', 'Reported Speech', 'Future in the Past', 'Turning Points & Consequences', 'Perspective & Reflection'],
  },
  {
    id: 'B2::Work, Projects & Professional Communication',
    level: 'B2',
    title: 'Work, Projects & Professional Communication',
    sections: ['Responsibilities & Coordination', 'Meetings & Collaboration', 'Proposals & Feasibility', 'Negotiation & Compromise', 'Feedback & Performance'],
  },
  {
    id: 'B2::Relationships, Identity & Social Nuance',
    level: 'B2',
    title: 'Relationships, Identity & Social Nuance',
    sections: ['Social Roles & Expectations', 'Tone & Register', 'Implication & Subtext', 'Boundaries & Conflict', 'Identity & Belonging'],
  },
  {
    id: 'B2::Media, Information & Critical Thinking',
    level: 'B2',
    title: 'Media, Information & Critical Thinking',
    sections: ['Sources & Reliability', 'Bias & Framing', 'Evidence & Claims', 'Digital Information & Misinformation', 'Evaluating Public Debate'],
  },
  {
    id: 'B2::Society, Change & Contemporary Issues',
    level: 'B2',
    title: 'Society, Change & Contemporary Issues',
    sections: ['Social Change & Trends', 'Environment & Sustainability', 'Technology & Everyday Life', 'Community & Public Life', 'Solutions & Trade-offs'],
  },
];

const MODULE_BY_ID = Object.fromEntries(MASTERY_MODULES.map(module => [module.id, module]));
const MODULE_ENDING_BY_SECTION = Object.fromEntries(
  MASTERY_MODULES.map(module => [module.sections[module.sections.length - 1], module])
);

const normalize = value =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[’‘‛`´]/g, "'")
    .replace(/[.,/#!$%^&*;:{}=\-_~()?]/g, '')
    .replace(/\s+/g, ' ');

const uniqueBy = (items, keyFn) => {
  const seen = new Set();
  return items.filter(item => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const rotate = (array, amount) => {
  if (!array.length) return [];
  const offset = ((amount % array.length) + array.length) % array.length;
  return [...array.slice(offset), ...array.slice(0, offset)];
};

const materializeName = (value, learnerName) =>
  String(value || '').replace(/\{name\}/g, learnerName?.trim() || 'Marco');

const cloneSentence = (item, learnerName) => ({
  ...item,
  english: materializeName(item?.english, learnerName),
  italian: materializeName(item?.italian, learnerName),
});

const wordsForModule = module =>
  uniqueBy(
    words.filter(item => item.level === module.level && module.sections.includes(item.category)),
    item => `${item.category}|${normalize(item.italian)}|${normalize(item.english)}`
  );

const wordsForSection = (module, section) =>
  uniqueBy(
    words.filter(item => item.level === module.level && item.category === section),
    item => `${normalize(item.italian)}|${normalize(item.english)}`
  );

const sentencesForSection = (module, section, learnerName) =>
  uniqueBy(
    sentences
      .filter(item => item.level === module.level && item.category === section)
      .map(item => cloneSentence(item, learnerName)),
    item => `${normalize(item.italian)}|${normalize(item.english)}`
  );

const buildWordOptions = (item, moduleWordPool, salt) => {
  const distractors = uniqueBy(
    moduleWordPool.filter(
      candidate =>
        normalize(candidate.italian) !== normalize(item.italian) &&
        normalize(candidate.english) !== normalize(item.english)
    ),
    candidate => normalize(candidate.english)
  )
    .map(candidate => candidate.english)
    .filter(Boolean);

  const selected = rotate(distractors, salt).slice(0, 3);
  const options = [item.english, ...selected];
  return rotate(options, salt % Math.max(1, options.length));
};

export const getMasteryModuleById = id => MODULE_BY_ID[id] || null;

export const getMasteryModuleEndingAtSection = section => MODULE_ENDING_BY_SECTION[section] || null;

export const isMasteryModuleComplete = (module, completedModules = []) => {
  if (!module) return false;
  const completed = new Set(completedModules);
  return module.sections.every(section => completed.has(section));
};

export const masteryCheckQuestionCount = module => (module?.sections?.length || 0) * 2;

export const masteryLabelForScore = score => {
  const safe = Math.max(0, Math.min(100, Math.round(Number(score || 0))));
  if (safe >= 80) return 'Mastered';
  if (safe >= 65) return 'Nearly there';
  return 'Needs review';
};

export const buildMasteryCheckDeck = ({ moduleId, attemptNumber = 1, learnerName = '' } = {}) => {
  const module = getMasteryModuleById(moduleId);
  if (!module) return [];

  const moduleWordPool = wordsForModule(module);
  const deck = [];
  const appliedActivities = ['build', 'write', 'listen'];

  module.sections.forEach((section, sectionIndex) => {
    const sectionWords = wordsForSection(module, section);
    const sectionSentences = sentencesForSection(module, section, learnerName);

    if (sectionWords.length) {
      const wordIndex = (attemptNumber - 1 + sectionIndex * 2) % sectionWords.length;
      const item = sectionWords[wordIndex];
      deck.push({
        id: `${module.id}|${section}|words|${attemptNumber}`,
        activity: 'words',
        section,
        item,
        options: buildWordOptions(item, moduleWordPool, attemptNumber + sectionIndex),
      });
    }

    if (sectionSentences.length) {
      const sentenceIndex = (attemptNumber * 2 + sectionIndex * 3) % sectionSentences.length;
      const item = sectionSentences[sentenceIndex];
      const activity = appliedActivities[sectionIndex % appliedActivities.length];
      deck.push({
        id: `${module.id}|${section}|${activity}|${attemptNumber}`,
        activity,
        section,
        item,
      });
    }
  });

  return deck;
};
