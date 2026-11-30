import type { ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import type { Player } from '../types/game';
import { Badge } from './ui';

interface PlayerListProps {
  players: Player[];
  selfId: string | null;
  /** Quand fourni (hôte hors manche), un bouton permet de retirer un joueur. */
  onRemove?: (playerId: string) => void;
  /** Informations additionnelles par joueur (ex. mots actifs, mots percés). */
  details?: Record<string, string>;
}

export function PlayerList({ players, selfId, onRemove, details }: PlayerListProps): ReactElement {
  return (
    <View style={styles.list}>
      {players.map((player) => {
        const isSelf = player.id === selfId;
        return (
          <View key={player.id} style={styles.row} testID={`player-${player.nickname}`}>
            <View
              style={[styles.dot, { backgroundColor: player.connected ? colors.success : colors.danger }]}
              accessibilityLabel={player.connected ? 'connecté' : 'déconnecté'}
            />
            <View style={styles.info}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {player.nickname}
                  {isSelf ? ' (toi)' : ''}
                </Text>
                {player.isHost ? <Badge label="HÔTE" color={colors.vip} /> : null}
                {player.isBot ? <Badge label="SIMULÉ" color={colors.info} /> : null}
              </View>
              {details?.[player.id] ? <Text style={styles.detail}>{details[player.id]}</Text> : null}
              {!player.connected ? <Text style={styles.offline}>Déconnecté…</Text> : null}
            </View>
            {onRemove && !isSelf ? (
              <Pressable
                onPress={() => onRemove(player.id)}
                accessibilityRole="button"
                accessibilityLabel={`Retirer ${player.nickname}`}
                hitSlop={8}
                style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
              >
                <Text style={styles.removeText}>Retirer</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  info: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  name: { color: colors.text, fontSize: fontSize.body, fontWeight: '700', flexShrink: 1 },
  detail: { color: colors.textMuted, fontSize: fontSize.tiny },
  offline: { color: colors.danger, fontSize: fontSize.tiny, fontWeight: '700' },
  remove: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  removePressed: { backgroundColor: colors.border },
  removeText: { color: colors.textMuted, fontSize: fontSize.tiny, fontWeight: '700' },
});
