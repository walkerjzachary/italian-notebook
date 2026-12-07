import React, { useMemo, useState } from 'react';
import { BackButton, PinnedScrollView } from './ScreenChrome';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MASTERY_LEVELS } from './masteryEngine';
import { masteryCheckQuestionCount } from './masteryModules';

export function MasteryFlow({ masterySummary, unlockedLevels = [], onExit, onStartModule }) {
  const availableLevels = useMemo(
    () => MASTERY_LEVELS.filter(level => unlockedLevels.includes(level) || masterySummary?.levels?.[level]?.completedCount > 0),
    [unlockedLevels, masterySummary]
  );

  const firstAvailable = availableLevels.find(level => masterySummary?.levels?.[level]?.completedCount > 0) || availableLevels[0] || 'A1';
  const [selectedLevel, setSelectedLevel] = useState(firstAvailable);
  const levelSummary = masterySummary?.levels?.[selectedLevel] || null;
  const completedModules = levelSummary?.completedModules || [];

  return (
    <View style={styles.outer}>
      <View style={styles.container}>
        <PinnedScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <BackButton style={styles.backButton} onPress={onExit}>
              <Text style={styles.backText}>‹</Text>
            </BackButton>
            <Text style={styles.eyebrow}>MY PROGRESS</Text>
            <View style={styles.headerSpacer} />
          </View>

          <Text style={styles.title}>Mastery</Text>
          <Text style={styles.intro}>
            Mastery is now checked with short module checkpoints. You do not need to repeat entire lessons to prove you remember them.
          </Text>

          <View style={styles.overallCard}>
            <View style={styles.overallTextWrap}>
              <Text style={styles.overallLabel}>CHECKED MODULES</Text>
              <Text style={styles.overallStatus}>
                {masterySummary?.checkedCount || 0} of {masterySummary?.completedCount || 0}
              </Text>
            </View>
            <View style={styles.overallScoreWrap}>
              <Text style={styles.overallScore}>{masterySummary?.checkedCount ? `${masterySummary.score}%` : '—'}</Text>
              <Text style={styles.overallScoreLabel}>{masterySummary?.label || 'Not checked'}</Text>
            </View>
          </View>

          <View style={styles.levelTabs}>
            {availableLevels.map(level => {
              const active = level === selectedLevel;
              const summary = masterySummary?.levels?.[level];
              return (
                <TouchableOpacity key={level} style={[styles.levelTab, active && styles.levelTabActive]} onPress={() => setSelectedLevel(level)}>
                  <Text style={[styles.levelTabText, active && styles.levelTabTextActive]}>{level}</Text>
                  <Text style={[styles.levelTabScore, active && styles.levelTabScoreActive]}>
                    {summary?.checkedCount ? `${summary.score}%` : '—'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {completedModules.length ? (
            <>
              <View style={styles.levelSummaryCard}>
                <Text style={styles.levelSummaryTitle}>{selectedLevel} mastery</Text>
                <Text style={styles.levelSummaryText}>
                  {levelSummary.checkedCount} of {levelSummary.completedCount} completed modules checked
                  {levelSummary.checkedCount ? ` · ${levelSummary.score}% average` : ''}
                </Text>
              </View>

              <Text style={styles.sectionTitle}>COMPLETED MODULES</Text>
              <View style={styles.modulesWrap}>
                {completedModules.map(module => (
                  <View key={module.id} style={styles.moduleCard}>
                    <View style={styles.moduleTopRow}>
                      <View style={styles.moduleTextWrap}>
                        <Text style={styles.moduleTitle}>{module.title}</Text>
                        <Text style={styles.moduleMeta}>
                          {module.sections.length} lessons · {masteryCheckQuestionCount(module)} question check
                        </Text>
                      </View>
                      <View style={styles.moduleScoreWrap}>
                        <Text style={styles.moduleScore}>{module.checked ? `${module.score}%` : '—'}</Text>
                        <Text style={styles.moduleStatus}>{module.label}</Text>
                      </View>
                    </View>

                    {module.checked ? (
                      <Text style={styles.attemptText}>
                        {module.attempts} {module.attempts === 1 ? 'attempt' : 'attempts'}
                        {module.bestScore !== null ? ` · best ${module.bestScore}%` : ''}
                      </Text>
                    ) : (
                      <Text style={styles.readyText}>Ready for a short mastery check.</Text>
                    )}

                    <TouchableOpacity style={[styles.moduleButton, module.checked && styles.moduleButtonSecondary]} onPress={() => onStartModule?.(module.id)}>
                      <Text style={[styles.moduleButtonText, module.checked && styles.moduleButtonTextSecondary]}>
                        {module.checked ? 'CHECK AGAIN' : 'CHECK MASTERY'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No completed modules yet</Text>
              <Text style={styles.emptyText}>
                Finish a full module first. A short mastery check will then become available automatically.
              </Text>
            </View>
          )}

          <View style={styles.explainerCard}>
            <Text style={styles.explainerTitle}>HOW IT WORKS</Text>
            <Text style={styles.explainerText}>
              Each completed module gets one compact checkpoint with two questions from every lesson. The mix includes vocabulary plus Build, Write, or Listening. Your mastery percentage comes from that checkpoint, not from replaying the whole lesson.
            </Text>
          </View>
        </PinnedScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: '#E8E2D5', alignItems: 'center' },
  container: { flex: 1, width: '100%', maxWidth: 440, backgroundColor: '#F4EFE6' },
  content: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 44 },
  header: { height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 38, height: 38, alignItems: 'flex-start', justifyContent: 'center' },
  backText: { fontSize: 34, lineHeight: 36, color: '#2B2B2B', fontFamily: 'Lato_400Regular' },
  eyebrow: { fontSize: 10, letterSpacing: 1.4, color: '#7A746B', fontFamily: 'Lato_700Bold' },
  headerSpacer: { width: 38 },
  title: { marginTop: 14, fontSize: 30, lineHeight: 37, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  intro: { marginTop: 8, fontSize: 14, lineHeight: 21, color: '#69635B', fontFamily: 'Lato_400Regular' },
  overallCard: { marginTop: 18, borderRadius: 18, borderWidth: 1, borderColor: '#C9D3C5', backgroundColor: '#EEF1E9', paddingHorizontal: 17, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overallTextWrap: { flex: 1 },
  overallLabel: { fontSize: 9, letterSpacing: 1.2, color: '#697867', fontFamily: 'Lato_700Bold' },
  overallStatus: { marginTop: 4, fontSize: 18, color: '#274B3A', fontFamily: 'PlayfairDisplay_600SemiBold' },
  overallScoreWrap: { alignItems: 'flex-end' },
  overallScore: { fontSize: 29, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  overallScoreLabel: { marginTop: 1, fontSize: 10, color: '#6D796B', fontFamily: 'Lato_700Bold' },
  levelTabs: { marginTop: 14, flexDirection: 'row', gap: 8 },
  levelTab: { flex: 1, minHeight: 58, borderRadius: 14, borderWidth: 1, borderColor: '#DAD1C4', backgroundColor: '#F8F5F0', alignItems: 'center', justifyContent: 'center' },
  levelTabActive: { borderColor: '#AAB9A5', backgroundColor: '#EEF1E9' },
  levelTabText: { fontSize: 13, color: '#6F685F', fontFamily: 'Lato_700Bold' },
  levelTabTextActive: { color: '#274B3A' },
  levelTabScore: { marginTop: 2, fontSize: 11, color: '#8A8278', fontFamily: 'Lato_400Regular' },
  levelTabScoreActive: { color: '#5F765F' },
  levelSummaryCard: { marginTop: 16, borderRadius: 16, borderWidth: 1, borderColor: '#DDD4C8', backgroundColor: '#F8F5F0', padding: 14 },
  levelSummaryTitle: { fontSize: 17, color: '#3A4B39', fontFamily: 'PlayfairDisplay_600SemiBold' },
  levelSummaryText: { marginTop: 4, fontSize: 12, lineHeight: 18, color: '#7B736A', fontFamily: 'Lato_400Regular' },
  sectionTitle: { marginTop: 22, marginBottom: 9, fontSize: 10, letterSpacing: 1.2, color: '#777066', fontFamily: 'Lato_700Bold' },
  modulesWrap: { gap: 10 },
  moduleCard: { borderRadius: 18, borderWidth: 1, borderColor: '#DDD4C8', backgroundColor: '#F9F6F0', padding: 15 },
  moduleTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  moduleTextWrap: { flex: 1, paddingRight: 10 },
  moduleTitle: { fontSize: 16, lineHeight: 21, color: '#353934', fontFamily: 'PlayfairDisplay_600SemiBold' },
  moduleMeta: { marginTop: 4, fontSize: 11, lineHeight: 16, color: '#81796F', fontFamily: 'Lato_400Regular' },
  moduleScoreWrap: { alignItems: 'flex-end', minWidth: 74 },
  moduleScore: { fontSize: 22, color: '#274B3A', fontFamily: 'PlayfairDisplay_700Bold' },
  moduleStatus: { marginTop: 1, fontSize: 9, color: '#727C70', fontFamily: 'Lato_700Bold' },
  readyText: { marginTop: 10, fontSize: 12, color: '#70695F', fontFamily: 'Lato_400Regular' },
  attemptText: { marginTop: 10, fontSize: 11, color: '#827A70', fontFamily: 'Lato_400Regular' },
  moduleButton: { marginTop: 12, minHeight: 46, borderRadius: 13, backgroundColor: '#274B3A', alignItems: 'center', justifyContent: 'center' },
  moduleButtonSecondary: { backgroundColor: '#F9F6F0', borderWidth: 1, borderColor: '#AAB9A5' },
  moduleButtonText: { fontSize: 11, letterSpacing: 1, color: '#FFFFFF', fontFamily: 'Lato_700Bold' },
  moduleButtonTextSecondary: { color: '#274B3A' },
  emptyCard: { marginTop: 18, borderRadius: 18, borderWidth: 1, borderColor: '#DDD4C8', backgroundColor: '#F8F5F0', padding: 17 },
  emptyTitle: { fontSize: 17, color: '#45413C', fontFamily: 'PlayfairDisplay_600SemiBold' },
  emptyText: { marginTop: 6, fontSize: 13, lineHeight: 20, color: '#756E65', fontFamily: 'Lato_400Regular' },
  explainerCard: { marginTop: 18, borderRadius: 16, backgroundColor: '#EEE9DF', padding: 15 },
  explainerTitle: { fontSize: 9, letterSpacing: 1.2, color: '#756D63', fontFamily: 'Lato_700Bold' },
  explainerText: { marginTop: 6, fontSize: 13, lineHeight: 20, color: '#6A645C', fontFamily: 'Lato_400Regular' },
});
