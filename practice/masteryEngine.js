import { MASTERY_MODULES, masteryLabelForScore, isMasteryModuleComplete } from './masteryModules';

export const MASTERY_LEVELS = ['A1', 'A2', 'B1', 'B2'];

const average = values => {
  if (!values.length) return 0;
  return Math.round(values.reduce((sum, value) => sum + Number(value || 0), 0) / values.length);
};

export const calculateMasterySummary = ({ completedModules = [], masteryChecks = {} } = {}) => {
  const completed = new Set(completedModules);
  const modules = MASTERY_MODULES.map(module => {
    const complete = module.sections.every(section => completed.has(section));
    const record = masteryChecks?.[module.id] || null;
    const checked = complete && Number.isFinite(record?.score);
    const score = checked ? Math.max(0, Math.min(100, Math.round(record.score))) : 0;

    return {
      ...module,
      complete,
      checked,
      score,
      label: checked ? masteryLabelForScore(score) : complete ? 'Ready to check' : 'Not ready',
      attempts: Number(record?.attempts || 0),
      bestScore: Number.isFinite(record?.bestScore) ? Math.round(record.bestScore) : null,
      lastTakenAt: record?.lastTakenAt || null,
      lessonResults: record?.lessonResults || {},
      correct: Number(record?.correct || 0),
      total: Number(record?.total || 0),
    };
  });

  const levels = {};
  MASTERY_LEVELS.forEach(level => {
    const levelModules = modules.filter(module => module.level === level);
    const completedLevelModules = levelModules.filter(module => module.complete);
    const checkedLevelModules = completedLevelModules.filter(module => module.checked);
    const score = average(checkedLevelModules.map(module => module.score));

    levels[level] = {
      level,
      modules: levelModules,
      completedModules: completedLevelModules,
      checkedModules: checkedLevelModules,
      completedCount: completedLevelModules.length,
      checkedCount: checkedLevelModules.length,
      totalCount: levelModules.length,
      score,
      label: checkedLevelModules.length ? masteryLabelForScore(score) : 'Not checked',
      started: checkedLevelModules.length > 0,
    };
  });

  const completedMasteryModules = modules.filter(module => module.complete);
  const checkedMasteryModules = completedMasteryModules.filter(module => module.checked);
  const overallScore = average(checkedMasteryModules.map(module => module.score));

  return {
    score: overallScore,
    label: checkedMasteryModules.length ? masteryLabelForScore(overallScore) : 'Not checked',
    modules,
    levels,
    completedCount: completedMasteryModules.length,
    checkedCount: checkedMasteryModules.length,
  };
};
