import { useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RulesContent } from '../components/RulesContent';
import { AppButton, Banner, Card, ConfirmDialog, SectionTitle, Screen, Sheet, TextField, uiStyles } from '../components/ui';
import { NICKNAME_MAX_LENGTH } from '../constants/game';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { useAppStore } from '../hooks/useAppStore';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { hasCrossTabChannel } from '../services/realtime';
import type { RootStackScreenProps } from '../types/navigation';

function StatTile({ label, value }: { label: string; value: number }): ReactElement {
  return (
    <View style={styles.statTile}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function HomeScreen({ navigation }: RootStackScreenProps<'Home'>): ReactElement {
  const app = useAppStore();
  const room = useLesInterditsRoom();
  const [rulesVisible, setRulesVisible] = useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [nicknameDraft, setNicknameDraft] = useState(app.profile?.nickname ?? '');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [confirmResetStats, setConfirmResetStats] = useState(false);

  const { stats, entitlements, sessionStandings } = app;
  const inRoom = room.isActive && room.code !== null;

  const saveNickname = async () => {
    const result = await app.saveNickname(nicknameDraft);
    if (!result.ok) {
      setNicknameError(result.error);
      return;
    }
    setEditVisible(false);
  };

  const backToRoom = () => {
    if (room.role === 'host') navigation.navigate('HostLobby');
    else navigation.navigate('JoinLobby');
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.header}>
        <View style={uiStyles.flex}>
          <Text style={styles.kicker}>LES INTERDITS</Text>
          <Text style={styles.greeting} numberOfLines={1}>
            Salut {app.profile?.nickname ?? 'toi'} 👋
          </Text>
        </View>
        <AppButton
          label="Pseudo"
          icon="✏️"
          size="sm"
          variant="ghost"
          onPress={() => {
            setNicknameDraft(app.profile?.nickname ?? '');
            setNicknameError(null);
            setEditVisible(true);
          }}
          testID="home-edit-nickname"
        />
      </View>

      {room.transportKind === 'supabase' ? (
        <Banner tone="success" message="En ligne : multijoueur entre téléphones via Supabase Realtime." />
      ) : (
        <Banner
          tone="warning"
          message={
            hasCrossTabChannel()
              ? 'Mode local (Supabase non configuré) : joue contre des joueurs simulés, ou ouvre un 2e onglet pour rejoindre ton salon.'
              : 'Mode local (Supabase non configuré) : salon sur cet appareil avec des joueurs simulés. Configure Supabase pour jouer entre téléphones.'
          }
          testID="home-local-mode"
        />
      )}

      {inRoom ? (
        <Banner
          tone="info"
          message={`Tu es dans le salon ${room.code}.`}
          actionLabel="Y retourner"
          onAction={backToRoom}
        />
      ) : null}

      <View style={styles.mainActions}>
        <AppButton
          label="Créer un salon"
          icon="🎙️"
          size="lg"
          onPress={() => navigation.navigate('HostLobby')}
          disabled={inRoom}
          testID="home-create-room"
        />
        <AppButton
          label="Rejoindre un salon"
          icon="🔑"
          size="lg"
          variant="secondary"
          onPress={() => navigation.navigate('JoinLobby')}
          disabled={inRoom}
          testID="home-join-room"
        />
      </View>

      <View style={styles.grid}>
        <AppButton
          label="Sujets"
          icon="📚"
          variant="secondary"
          style={uiStyles.flex}
          onPress={() => navigation.navigate('TopicsLibrary', { mode: 'browse' })}
          testID="home-topics"
        />
        <AppButton
          label="Boutique"
          icon="🛍️"
          variant="secondary"
          style={uiStyles.flex}
          onPress={() => navigation.navigate('Store')}
          testID="home-store"
        />
        <AppButton label="Règles" icon="📜" variant="secondary" style={uiStyles.flex} onPress={() => setRulesVisible(true)} />
      </View>

      {entitlements.isVip ? (
        <Card tone="vip">
          <Text style={styles.vipTitle}>👑 Pass Hôte VIP actif</Text>
          <Text style={uiStyles.muted}>
            Tous les packs et le Générateur de Sujets Personnalisés sont débloqués jusqu'au{' '}
            {new Date(entitlements.vipExpiresAt ?? Date.now()).toLocaleDateString('fr-FR')}.
          </Text>
        </Card>
      ) : (
        <Card tone="vip">
          <Text style={styles.vipTitle}>👑 Pass Hôte VIP</Text>
          <Text style={uiStyles.muted}>
            Tous les packs (actuels et futurs) + le Générateur de Sujets Personnalisés. Tes amis jouent gratuitement.
          </Text>
          <AppButton label="Découvrir" variant="vip" size="sm" onPress={() => navigation.navigate('Store')} />
        </Card>
      )}

      <Card>
        <SectionTitle
          title="Mes statistiques"
          right={
            stats.roundsPlayed > 0 ? (
              <AppButton label="Remettre à zéro" size="sm" variant="ghost" onPress={() => setConfirmResetStats(true)} />
            ) : undefined
          }
        />
        <View style={styles.statsRow}>
          <StatTile label="Manches" value={stats.roundsPlayed} />
          <StatTile label="Survies" value={stats.roundsSurvived} />
          <StatTile label="Défaites" value={stats.roundsLost} />
        </View>
        <View style={styles.statsRow}>
          <StatTile label="Mots percés" value={stats.wordsFound} />
          <StatTile label="Points" value={stats.totalPoints} />
          <StatTile label="Meilleure série" value={stats.bestStreak} />
        </View>
      </Card>

      {sessionStandings.length > 0 ? (
        <Card>
          <SectionTitle title="Classement de la session" subtitle={`${app.sessionResults.length} manche(s) jouée(s)`} />
          {sessionStandings.map((standing, index) => (
            <View key={standing.playerId} style={styles.standingRow}>
              <Text style={styles.standingRank}>{index + 1}.</Text>
              <Text style={styles.standingName} numberOfLines={1}>
                {standing.nickname}
              </Text>
              <Text style={styles.standingPoints}>{standing.points} pts</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {app.hydrationError ? <Banner tone="danger" message={app.hydrationError} /> : null}

      <Sheet visible={rulesVisible} title="Règles du jeu" onClose={() => setRulesVisible(false)}>
        <RulesContent />
      </Sheet>

      <Sheet visible={editVisible} title="Modifier mon pseudo" onClose={() => setEditVisible(false)}>
        <TextField
          label="Pseudo"
          value={nicknameDraft}
          onChangeText={(value) => {
            setNicknameDraft(value);
            setNicknameError(null);
          }}
          maxLength={NICKNAME_MAX_LENGTH}
          autoCapitalize="words"
          autoCorrect={false}
          error={nicknameError}
          hint={inRoom ? 'Le nouveau pseudo sera utilisé dans ton prochain salon.' : undefined}
        />
        <AppButton label="Enregistrer" onPress={() => void saveNickname()} />
      </Sheet>

      <ConfirmDialog
        visible={confirmResetStats}
        title="Remettre les statistiques à zéro ?"
        message="Tes compteurs de manches, survies et points seront effacés de cet appareil."
        confirmLabel="Effacer"
        tone="danger"
        onCancel={() => setConfirmResetStats(false)}
        onConfirm={() => {
          setConfirmResetStats(false);
          void app.resetStats();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.md },
  kicker: { color: colors.primary, fontSize: fontSize.tiny, fontWeight: '900', letterSpacing: 2 },
  greeting: { color: colors.text, fontSize: fontSize.title, fontWeight: '900' },
  mainActions: { gap: spacing.md },
  grid: { flexDirection: 'row', gap: spacing.sm },
  vipTitle: { color: colors.vip, fontSize: fontSize.subtitle, fontWeight: '900' },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statTile: {
    flex: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  statValue: { color: colors.text, fontSize: fontSize.title, fontWeight: '900' },
  statLabel: { color: colors.textMuted, fontSize: fontSize.tiny, fontWeight: '700', textAlign: 'center' },
  standingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  standingRank: { color: colors.textMuted, fontWeight: '800', width: 24 },
  standingName: { color: colors.text, fontSize: fontSize.body, fontWeight: '700', flex: 1 },
  standingPoints: { color: colors.vip, fontWeight: '900' },
});
