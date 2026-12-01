import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, fonts, panelBackground, radius, spacing, stroke } from '../constants/theme';
import { formatDuration } from '../logic/gameRules';
import { DisplayText } from './typography';

interface EscalationTimerBarProps {
  elapsedMs: number;
  /** Temps avant le prochain mot interdit ; null quand le maximum est atteint. */
  msUntilNextWord: number | null;
  intervalMs: number;
  activeWords: number;
  maxWords: number;
  /** Temps restant de mort subite (affiché quand msUntilNextWord est null). */
  suddenDeathRemainingMs: number;
}

export function EscalationTimerBar({
  elapsedMs,
  msUntilNextWord,
  intervalMs,
  activeWords,
  maxWords,
  suddenDeathRemainingMs,
}: EscalationTimerBarProps): ReactElement {
  const suddenDeath = msUntilNextWord === null;
  const remainingMs = suddenDeath ? suddenDeathRemainingMs : msUntilNextWord;
  const totalMs = suddenDeath ? GAME_RULES.suddenDeathSec * 1000 : intervalMs;
  const progress = Math.min(1, Math.max(0, 1 - remainingMs / totalMs));
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const urgent = secondsLeft <= GAME_RULES.tickWarningSeconds;
  const accent = suddenDeath ? colors.danger : urgent ? colors.orange : colors.cream;

  return (
    <View style={styles.container} accessibilityRole="timer" accessibilityLiveRegion="polite">
      <View style={styles.headerRow}>
        <Text style={styles.elapsed}>⏱ {formatDuration(elapsedMs)}</Text>
        <View style={styles.slots} accessibilityLabel={`${activeWords} mots actifs sur ${maxWords}`}>
          {Array.from({ length: maxWords }, (_, i) => (
            <View key={i} style={[styles.slot, i < activeWords && styles.slotActive]} />
          ))}
          <Text style={styles.count}>
            {activeWords}/{maxWords}
          </Text>
        </View>
      </View>
      <View testID="escalation-countdown">
        <DisplayText size={19} color={accent} outline>
          {suddenDeath ? `Mort subite : ${formatDuration(remainingMs)}` : `Prochain mot dans ${secondsLeft} s`}
        </DisplayText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: accent }]}>
          <View style={styles.fillHighlight} />
        </View>
      </View>
      {suddenDeath ? (
        <Text style={styles.hint}>Plus aucun mot ne s'ajoute. Tenez bon : égalité à la fin du chrono.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: panelBackground,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    padding: spacing.md,
    gap: spacing.sm,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  elapsed: { fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.textMuted },
  slots: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  slot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.panelRaised,
    borderWidth: 2.5,
    borderColor: colors.ink,
  },
  slotActive: { backgroundColor: colors.danger },
  count: { fontFamily: fonts.display, fontSize: 15, paddingTop: 3, color: colors.text, marginLeft: 4 },
  track: {
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.bgDeep,
    borderWidth: stroke.border,
    borderColor: colors.ink,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRightWidth: 2.5, borderColor: colors.ink },
  fillHighlight: {
    position: 'absolute',
    top: 3,
    left: 6,
    right: 6,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
});
