import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../constants/theme';
import type { GuessEntry } from '../types/game';

interface GuessFeedProps {
  guesses: readonly GuessEntry[];
  playerName: (playerId: string) => string;
  selfId: string | null;
  /** Nombre de propositions affichées (les plus récentes d'abord). */
  limit?: number;
}

/** Fil des propositions tapées, visible de tous : l'orateur s'en sert pour ajuster ses indices. */
export function GuessFeed({ guesses, playerName, selfId, limit = 12 }: GuessFeedProps): ReactElement {
  const recent = [...guesses].reverse().slice(0, limit);
  if (recent.length === 0) {
    return <Text style={styles.empty}>Aucune proposition tapée pour l'instant.</Text>;
  }
  return (
    <View style={styles.list} testID="guess-feed">
      {recent.map((guess) => (
        <View key={`${guess.playerId}-${guess.at}`} style={[styles.row, guess.correct && styles.rowCorrect]}>
          <Text style={styles.name} numberOfLines={1}>
            {guess.playerId === selfId ? 'Toi' : playerName(guess.playerId)}
          </Text>
          <Text style={[styles.word, guess.correct && styles.wordCorrect]} numberOfLines={1}>
            {guess.word}
          </Text>
          <Text style={styles.mark}>{guess.correct ? '✅' : '✗'}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  empty: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.panelRaised,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  rowCorrect: { backgroundColor: colors.greenShade },
  name: { fontFamily: fonts.bodyBlack, fontSize: 13, color: colors.textMuted, width: 72 },
  word: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  wordCorrect: { color: colors.white },
  mark: { fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.danger },
});
