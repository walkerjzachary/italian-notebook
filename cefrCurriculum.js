// CEFR-aligned skill spine for The Italian Notebook.
// The CEFR is outcome-based; these targets keep the course focused on what
// learners should be able to DO with the Italian taught at each level.

export const CEFR_LEVEL_GUIDE = {
  A1: {
    label: 'Beginner',
    outcome: 'Handle very basic personal information, concrete everyday needs and short supported exchanges.',
    priorities: ['slow clear listening', 'basic spoken production', 'simple interaction', 'short written messages'],
  },
  A2: {
    label: 'Elementary',
    outcome: 'Manage routine everyday exchanges and describe familiar people, places, routines, past events and plans simply.',
    priorities: ['everyday listening', 'routine interaction', 'short connected descriptions', 'controlled reformulation'],
  },
  B1: {
    label: 'Intermediate',
    outcome: 'Understand clear standard input, handle most travel situations, sustain familiar conversation and produce connected language with reasons.',
    priorities: ['standard-speed listening', 'unprepared speaking', 'narrative', 'repair and clarification', 'connected writing'],
  },
  B2: {
    label: 'Upper Intermediate',
    outcome: 'Understand complex input, interact with relative spontaneity and produce clear detailed language that develops and supports a viewpoint.',
    priorities: ['complex listening', 'spontaneous interaction', 'argumentation', 'register and nuance', 'reformulation'],
  },
};

const hashText = value =>
  String(value || '').split('').reduce((total, char) => total + char.charCodeAt(0), 0);

// Keep lessons efficient: every lesson gets listening plus ONE rotating
// productive micro-task. This broadens the skill mix without making each
// lesson dramatically longer.
export const getLessonSkillModes = (level, category) => {
  if (!CEFR_LEVEL_GUIDE[level]) return ['listening'];

  const productiveModes = level === 'A1' ? ['speaking', 'speaking', 'transform'] : ['speaking', 'transform'];
  const productiveMode = productiveModes[hashText(category) % productiveModes.length];
  return ['listening', productiveMode];
};
