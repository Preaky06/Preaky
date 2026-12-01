import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { GameHeader } from '../components/GameHeader';
import { Mascot } from '../components/Mascot';
import { NoticeToast } from '../components/NoticeToast';
import { PlayerList } from '../components/PlayerList';
import { QrScannerSheet } from '../components/QrScannerSheet';
import { DisplayText, textStyles } from '../components/typography';
import { AppButton, Banner, Card, ConfirmDialog, LoadingView, SectionTitle, Screen, TextField, uiStyles } from '../components/ui';
import { MODE_LABELS, VARIANT_LABELS } from '../constants/game';
import { colors, difficultyMeta, spacing } from '../constants/theme';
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
  const [scannerVisible, setScannerVisible] = useState(false);
  const autoJoinedCode = useRef<string | null>(null);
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

  const joinWith = async (value: string) => {
    setCode(value);
    setJoinError(null);
    setJoining(true);
    room.resetIfInactive();
    const result = await room.joinRoom(value);
    setJoining(false);
    if (!result.ok) setJoinError(result.error);
  };
  const join = () => joinWith(code);

  // Invitation par QR code ou lien : on rejoint directement, une seule fois par code reçu.
  const latestJoinWith = useRef(joinWith);
  useEffect(() => {
    latestJoinWith.current = joinWith;
  });
  const autoJoinCode = route.params?.autoJoin ? route.params.initialCode : undefined;
  const roomIsActive = room.isActive;
  useEffect(() => {
    if (!autoJoinCode || autoJoinedCode.current === autoJoinCode || roomIsActive) return;
    autoJoinedCode.current = autoJoinCode;
    void latestJoinWith.current(autoJoinCode);
  }, [autoJoinCode, roomIsActive]);

  const leave = () =>
    guard.confirmExit(
      () => room.leaveRoom(),
      () => navigation.popToTop(),
    );

  const header = <GameHeader title={connected ? 'Salon' : 'Rejoindre'} onBack={() => navigation.goBack()} />;

  if (room.isActive && room.isHost) {
    return (
      <Screen header={header}>
        <Banner tone="info" message={`Tu es l'hôte du salon ${room.code ?? ''}. Ferme-le avant d'en rejoindre un autre.`} />
        <AppButton label="Retourner à mon salon" onPress={() => navigation.replace('HostLobby')} />
      </Screen>
    );
  }

  if (room.status === 'closed' && isGuest) {
    return (
      <Screen header={header}>
        <View style={styles.center}>
          <Mascot size={140} mood="sad" />
        </View>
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
      return <LoadingView label={`Connexion à ${code.trim().toUpperCase()}…`} />;
    }
    return (
      <Screen
        header={header}
        footer={
          <AppButton
            label="Rejoindre"
            size="lg"
            onPress={() => void join()}
            disabled={code.trim().length < 3}
            testID="join-submit"
          />
        }
      >
        <View style={styles.center}>
          <Mascot size={140} mood="suspicious" />
          <Text style={[textStyles.muted, styles.centerText]}>
            Scanne le QR code du salon de l'hôte ou tape son code. Rejoindre est toujours gratuit, et ton mot secret
            n'apparaît que sur ton écran.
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
          hint="Format : MR- suivi de 3 caractères (le préfixe MR- est facultatif)."
          testID="join-code-input"
        />
        {Platform.OS !== 'web' ? (
          <>
            <AppButton
              label="Scanner le QR code"
              icon="📷"
              variant="secondary"
              onPress={() => setScannerVisible(true)}
              testID="join-scan"
            />
            <QrScannerSheet
              visible={scannerVisible}
              onClose={() => setScannerVisible(false)}
              onCode={(scanned) => {
                setScannerVisible(false);
                void joinWith(scanned);
              }}
            />
          </>
        ) : null}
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
        header={header}
        footer={<AppButton label="Quitter le salon" variant="ghost" onPress={guard.requestExit} testID="join-leave" />}
      >
        <Card tone="paper" style={styles.ticket}>
          <View style={styles.ticketRow}>
            <View style={uiStyles.flex}>
              <Text style={textStyles.darkMuted}>SALON</Text>
              <DisplayText size={46} color={colors.textDark} testID="joined-room-code">
                {room.code ?? ''}
              </DisplayText>
            </View>
            <Mascot size={74} mood="happy" />
          </View>
          <Text style={textStyles.dark}>⏳ En attente du lancement par {host?.nickname ?? "l'hôte"}…</Text>
        </Card>

        {!room.hostOnline ? (
          <Banner tone="warning" message="L'hôte semble déconnecté. Le salon se fermera s'il ne revient pas rapidement." />
        ) : null}
        {room.status === 'reconnecting' ? <Banner tone="warning" message="Connexion instable : reconnexion en cours…" /> : null}

        <Card>
          <SectionTitle title="Joueurs" subtitle={`${room.players.length} dans le salon`} />
          <PlayerList players={room.players} selfId={room.selfId} />
        </Card>

        {settings ? (
          <Card>
            <SectionTitle title="Réglages de l'hôte" />
            <Text style={textStyles.bodyStrong} testID="join-settings-variant">
              Variante : {VARIANT_LABELS[settings.variant].title}
            </Text>
            <Text style={textStyles.bodyStrong}>Joueurs : {MODE_LABELS[settings.mode].title}</Text>
            {settings.variant === 'mot_a_placer' ? (
              <Text style={textStyles.bodyStrong}>
                Objectif : placer ton mot{' '}
                {settings.placerGoal.kind === 'max' ? 'le plus de fois possible' : `${settings.placerGoal.times} fois`} en{' '}
                {settings.placerDurationSec / 60} min
              </Text>
            ) : (
              <Text style={textStyles.bodyStrong}>Escalade : un nouveau mot toutes les {settings.escalationIntervalSec} s</Text>
            )}
            <Text style={textStyles.bodyStrong}>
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
              <Text key={standing.playerId} style={textStyles.bodyStrong}>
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
  center: { alignItems: 'center', gap: spacing.md },
  centerText: { textAlign: 'center' },
  ticket: { transform: [{ rotate: '1.5deg' }], marginTop: spacing.sm },
  ticketRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
