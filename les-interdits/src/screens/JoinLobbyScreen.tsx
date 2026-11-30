import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NoticeToast } from '../components/NoticeToast';
import { PlayerList } from '../components/PlayerList';
import { AppButton, Banner, Card, ConfirmDialog, LoadingView, SectionTitle, Screen, TextField, uiStyles } from '../components/ui';
import { MODE_LABELS } from '../constants/game';
import { colors, difficultyMeta, fontSize, spacing } from '../constants/theme';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { ROOM_CODE_PREFIX } from '../logic/gameRules';
import type { RootStackScreenProps } from '../types/navigation';

export function JoinLobbyScreen({ navigation, route }: RootStackScreenProps<'JoinLobby'>): ReactElement {
  const room = useLesInterditsRoom();
  const isFocused = useIsFocused();
  const [code, setCode] = useState(route.params?.initialCode ?? '');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const isGuest = room.role === 'guest';
  const connected = isGuest && (room.status === 'connected' || room.status === 'reconnecting');
  const guard = useRoomExitGuard(connected);

  const phase = room.room?.phase ?? null;
  const lastResultId = room.lastResult?.roundId ?? null;
  useEffect(() => {
    if (!isFocused || !connected) return;
    if (phase === 'playing') navigation.navigate('DuelGame');
    else if (phase === 'round_over' && lastResultId) navigation.navigate('RoundResult', { roundId: lastResultId });
  }, [isFocused, connected, phase, lastResultId, navigation]);

  const join = async () => {
    setJoinError(null);
    setJoining(true);
    room.resetIfInactive();
    const result = await room.joinRoom(code);
    setJoining(false);
    if (!result.ok) setJoinError(result.error);
  };

  const leave = () =>
    guard.confirmExit(
      () => room.leaveRoom(),
      () => navigation.popToTop(),
    );

  if (room.isActive && room.isHost) {
    return (
      <Screen>
        <Banner tone="info" message={`Tu es l'hôte du salon ${room.code ?? ''}. Ferme-le avant d'en rejoindre un autre.`} />
        <AppButton label="Retourner à mon salon" onPress={() => navigation.replace('HostLobby')} />
      </Screen>
    );
  }

  if (room.status === 'closed' && isGuest) {
    return (
      <Screen>
        <Banner tone="danger" message={room.closedReason ?? 'Le salon a été fermé.'} testID="join-closed" />
        <AppButton
          label="Rejoindre un autre salon"
          onPress={() => {
            room.resetIfInactive();
            setCode('');
          }}
        />
        <AppButton label="Retour à l'accueil" variant="ghost" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }

  if (!connected) {
    if (joining || (isGuest && room.status === 'connecting')) {
      return <LoadingView label={`Connexion au salon ${code.trim().toUpperCase()}…`} />;
    }
    return (
      <Screen
        footer={
          <AppButton
            label="Rejoindre"
            icon="🔑"
            size="lg"
            onPress={() => void join()}
            disabled={code.trim().length < 3}
            testID="join-submit"
          />
        }
      >
        <View style={styles.hero}>
          <Text style={styles.title}>Rejoindre un salon</Text>
          <Text style={uiStyles.muted}>
            Demande le code à l'hôte. Rejoindre est toujours gratuit : tu verras uniquement tes propres mots interdits.
          </Text>
        </View>
        <TextField
          label="Code du salon"
          value={code}
          onChangeText={(value) => {
            setCode(value.toUpperCase());
            setJoinError(null);
          }}
          placeholder={`${ROOM_CODE_PREFIX}7KQ`}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
          returnKeyType="go"
          onSubmitEditing={() => void join()}
          error={joinError ?? (isGuest && room.status === 'error' ? room.error : null)}
          hint="Format : LI- suivi de 3 caractères (le préfixe LI- est facultatif)."
          testID="join-code-input"
        />
        {room.transportKind === 'local' ? (
          <Banner
            tone="warning"
            message="Mode local : sans Supabase, seul un salon ouvert dans un autre onglet de ce navigateur est joignable."
          />
        ) : null}
      </Screen>
    );
  }

  const settings = room.room?.settings;
  const host = room.players.find((player) => player.isHost);
  const topicChoice = settings?.topicChoice;

  return (
    <View style={uiStyles.flex}>
      <Screen
        footer={<AppButton label="Quitter le salon" variant="ghost" onPress={guard.requestExit} testID="join-leave" />}
      >
        <Card tone="primary">
          <Text style={styles.codeLabel}>SALON</Text>
          <Text style={styles.code} testID="joined-room-code">
            {room.code}
          </Text>
          <Text style={styles.waiting}>⏳ En attente du lancement par {host?.nickname ?? "l'hôte"}…</Text>
        </Card>

        {!room.hostOnline ? (
          <Banner tone="warning" message="L'hôte semble déconnecté. Le salon se fermera s'il ne revient pas rapidement." />
        ) : null}
        {room.status === 'reconnecting' ? (
          <Banner tone="warning" message="Connexion instable : reconnexion en cours…" />
        ) : null}

        <Card>
          <SectionTitle title="Joueurs" subtitle={`${room.players.length} dans le salon`} />
          <PlayerList players={room.players} selfId={room.selfId} />
        </Card>

        {settings ? (
          <Card>
            <SectionTitle title="Réglages de l'hôte" />
            <Text style={uiStyles.body}>Mode : {MODE_LABELS[settings.mode].title}</Text>
            <Text style={uiStyles.body}>Escalade : un nouveau mot toutes les {settings.escalationIntervalSec} s</Text>
            <Text style={uiStyles.body}>
              Sujet :{' '}
              {topicChoice && topicChoice.kind !== 'random'
                ? `${topicChoice.title} (${difficultyMeta[topicChoice.difficulty].label})`
                : 'surprise (aléatoire)'}
            </Text>
          </Card>
        ) : null}

        {room.room && room.room.standings.length > 0 ? (
          <Card>
            <SectionTitle title="Classement du salon" />
            {room.room.standings.map((standing, index) => (
              <Text key={standing.playerId} style={uiStyles.body}>
                {index + 1}. {standing.nickname} — {standing.points} pts
              </Text>
            ))}
          </Card>
        ) : null}
      </Screen>

      {isFocused ? <NoticeToast notices={room.notices} onDismiss={room.dismissNotice} /> : null}

      <ConfirmDialog
        visible={guard.confirmVisible}
        title="Quitter le salon ?"
        message="Tu pourras le rejoindre à nouveau avec le même code tant que l'hôte le garde ouvert."
        confirmLabel="Quitter"
        tone="danger"
        onCancel={guard.cancelExit}
        onConfirm={() => void leave()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.title, fontWeight: '900' },
  codeLabel: { color: colors.textMuted, fontSize: fontSize.tiny, fontWeight: '900', letterSpacing: 2 },
  code: { color: colors.text, fontSize: 40, fontWeight: '900', letterSpacing: 5, textAlign: 'center' },
  waiting: { color: colors.textMuted, fontSize: fontSize.body, textAlign: 'center' },
});
