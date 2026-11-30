import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { formatDuration } from '../logic/gameRules';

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
  const accent = suddenDeath ? colors.danger : urgent ? colors.warning : colors.primary;

  return (
    <View style={styles.container} accessibilityRole="timer" accessibilityLiveRegion="polite">
      <View style={styles.headerRow}>
        <Text style={styles.elapsed}>⏱ {formatDuration(elapsedMs)}</Text>
        <View style={styles.dots} accessibilityLabel={`${activeWords} mots actifs sur ${maxWords}`}>
          {Array.from({ length: maxWords }, (_, i) => (
            <View key={i} style={[styles.dot, i < activeWords && { backgroundColor: colors.primary }]} />
          ))}
          <Text style={styles.count}>
            {activeWords}/{maxWords} mots
          </Text>
        </View>
      </View>
      <Text style={[styles.countdown, { color: accent }]} testID="escalation-countdown">
        {suddenDeath
          ? `☠️ Mort subite : ${formatDuration(remainingMs)}`
          : `Prochain mot interdit dans ${secondsLeft} s`}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: accent }]} />
      </View>
      {suddenDeath ? (
        <Text style={styles.hint}>Plus aucun mot ne s'ajoutera. Tenez bon : égalité à la fin du chrono.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  elapsed: { color: colors.textMuted, fontSize: fontSize.small, fontWeight: '700' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border },
  count: { color: colors.text, fontSize: fontSize.small, fontWeight: '800', marginLeft: spacing.xs },
  countdown: { fontSize: fontSize.body, fontWeight: '900' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  hint: { color: colors.textMuted, fontSize: fontSize.tiny },
});
