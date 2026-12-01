import type { ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { avatarColor, colors, fonts, radius, spacing, stroke } from '../constants/theme';
import type { Player } from '../types/game';
import { Badge } from './ui';

interface PlayerListProps {
  players: Player[];
  selfId: string | null;
  /** Quand fourni (hôte hors manche), un bouton permet de retirer un joueur. */
  onRemove?: (playerId: string) => void;
  /** Informations additionnelles par joueur (ex. grillé ou non, erreurs restantes). */
  details?: Record<string, string>;
}

export function Avatar({ id, nickname, connected = true }: { id: string; nickname: string; connected?: boolean }): ReactElement {
  return (
    <View style={[styles.avatar, { backgroundColor: avatarColor(id) }]}>
      <Text style={styles.avatarLetter}>{(nickname.trim().charAt(0) || '?').toUpperCase()}</Text>
      <View
        style={[styles.status, { backgroundColor: connected ? colors.green : colors.danger }]}
        accessibilityLabel={connected ? 'connecté' : 'déconnecté'}
      />
    </View>
  );
}

export function PlayerList({ players, selfId, onRemove, details }: PlayerListProps): ReactElement {
  return (
    <View style={styles.list}>
      {players.map((player) => {
        const isSelf = player.id === selfId;
        return (
          <View key={player.id} style={[styles.row, isSelf && styles.rowSelf]} testID={`player-${player.nickname}`}>
            <Avatar id={player.id} nickname={player.nickname} connected={player.connected} />
            <View style={styles.info}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {player.nickname}
                  {isSelf ? ' (toi)' : ''}
                </Text>
                {player.isHost ? <Badge label="HÔTE" color={colors.gold} /> : null}
                {player.isBot ? <Badge label="SIMULÉ" color={colors.cream} /> : null}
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
                <Text style={styles.removeText}>✕</Text>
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
    backgroundColor: colors.panelRaised,
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderColor: colors.ink,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  rowSelf: { backgroundColor: '#322C82' },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: stroke.border,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { fontFamily: fonts.display, fontSize: 20, paddingTop: 4, color: colors.textDark },
  status: {
    position: 'absolute',
    right: -4,
    bottom: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: colors.ink,
  },
  info: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  name: { fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.text, flexShrink: 1 },
  detail: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  offline: { fontFamily: fonts.bodyBlack, fontSize: 12, color: colors.danger },
  remove: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: colors.ink,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePressed: { backgroundColor: colors.creamShade },
  removeText: { fontFamily: fonts.bodyBlack, fontSize: 14, color: colors.textDark },
});
