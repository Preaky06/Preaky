import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, fonts, panelBackground, radius, spacing, stroke } from '../constants/theme';
import { formatDuration } from '../logic/gameRules';
import { DisplayText } from './typography';

interface RoundTimerProps {
  remainingMs: number;
  totalMs: number;
  /** Joueurs encore en jeu (pas grillés) sur le total. */
  activePlayers: number;
  totalPlayers: number;
}

/** Chrono du mode « Mot à placer » : temps restant et joueurs encore en jeu. */
export function RoundTimer({ remainingMs, totalMs, activePlayers, totalPlayers }: RoundTimerProps): ReactElement {
  const progress = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0;
  const urgent = Math.ceil(remainingMs / 1000) <= GAME_RULES.tickWarningSeconds;
  const accent = urgent ? colors.danger : progress < 0.35 ? colors.orange : colors.primary;

  return (
    <View style={styles.container} accessibilityRole="timer" testID="round-timer">
      <View style={styles.headerRow}>
        <DisplayText size={26} color={accent} outline testID="round-timer-remaining">
          {`⏱ ${formatDuration(Math.ceil(remainingMs / 1000) * 1000)}`}
        </DisplayText>
        <Text style={styles.players} accessibilityLabel={`${activePlayers} joueurs pas encore grillés sur ${totalPlayers}`}>
          {activePlayers}/{totalPlayers} pas grillé{activePlayers > 1 ? 's' : ''}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: accent }]}>
          <View style={styles.fillHighlight} />
        </View>
      </View>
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
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  players: { fontFamily: fonts.bodyBlack, fontSize: 14, color: colors.textMuted },
  track: {
    height: 20,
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
});
