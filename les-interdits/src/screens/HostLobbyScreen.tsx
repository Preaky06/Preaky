import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { GameHeader } from '../components/GameHeader';
import { Mascot } from '../components/Mascot';
import { NoticeToast } from '../components/NoticeToast';
import { PlayerList } from '../components/PlayerList';
import { RoomQrCode } from '../components/RoomQrCode';
import { DisplayText, textStyles } from '../components/typography';
import {
  AppButton,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  LoadingView,
  RoundButton,
  SectionTitle,
  Screen,
  Sheet,
  uiStyles,
} from '../components/ui';
import { GAME_RULES, MODE_LABELS } from '../constants/game';
import { colors, difficultyMeta, radius, spacing, stroke } from '../constants/theme';
import { getTopicById } from '../data/topics';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { buildJoinLink } from '../services/joinLink';
import type { GameMode, TopicChoice } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

const MODES: readonly GameMode[] = ['duel_1v1', 'group_rotation'];


function describeChoice(choice: TopicChoice | null): { title: string; detail: string } {
  if (!choice || choice.kind === 'random') {
    return { title: '🎲 Aléatoire', detail: 'Tiré parmi tes packs débloqués à chaque manche.' };
  }
  const topic = choice.kind === 'fixed' ? getTopicById(choice.topicId) : choice.topic;
  if (!topic) return { title: 'Sujet introuvable', detail: 'Choisis un autre sujet.' };
  return {
    title: `${choice.kind === 'custom' ? '👑 ' : ''}${topic.title}`,
    detail: `${difficultyMeta[topic.difficulty].label} · ${topic.description}`,
  };
}

export function HostLobbyScreen({ navigation }: RootStackScreenProps<'HostLobby'>): ReactElement {
  const room = useLesInterditsRoom();
  const isFocused = useIsFocused();
  const [startError, setStartError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [qrVisible, setQrVisible] = useState(false);
  /** Dernier nombre fixe choisi, retrouvé en quittant « Le plus possible ». */
  const [lastQuota, setLastQuota] = useState<number>(GAME_RULES.minPlacements);
  const createRequested = useRef(false);
  const guard = useRoomExitGuard(room.isActive && room.isHost);

  const { createRoom, resetIfInactive } = room;
  useEffect(() => {
    if (createRequested.current) return;
    createRequested.current = true;
    if (room.isActive) return;
    resetIfInactive();
    void createRoom();
  }, [createRoom, resetIfInactive, room.isActive]);

  const phase = room.room?.phase ?? null;
  useEffect(() => {
    if (isFocused && room.isHost && phase === 'playing') navigation.navigate('DuelGame');
  }, [isFocused, room.isHost, phase, navigation]);

  const header = <GameHeader title="Mon salon" onBack={() => navigation.goBack()} />;

  const leave = () =>
    guard.confirmExit(
      () => room.leaveRoom(),
      () => navigation.popToTop(),
    );

  if (room.isActive && !room.isHost) {
    return (
      <Screen header={header}>
        <Banner tone="info" message={`Tu as déjà rejoint le salon ${room.code ?? ''} en tant qu'invité.`} />
        <AppButton label="Retourner au salon" onPress={() => navigation.replace('JoinLobby')} />
      </Screen>
    );
  }

  if (room.status === 'error' || room.status === 'closed') {
    return (
      <Screen header={header}>
        <View style={styles.center}>
          <Mascot size={130} mood="sad" />
        </View>
        <Banner tone="danger" message={room.error ?? room.closedReason ?? 'Le salon est indisponible.'} />
        <AppButton
          label="Réessayer"
          onPress={() => {
            resetIfInactive();
            void createRoom();
          }}
          testID="host-retry"
        />
        <AppButton label="Retour à l'accueil" variant="ghost" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }

  if (room.status !== 'connected' && room.status !== 'reconnecting') {
    return <LoadingView label="Création du salon…" />;
  }

  const settings = room.hostSettings;
  const mode = settings?.mode ?? 'duel_1v1';
  const goal = settings?.goal ?? GAME_RULES.defaultGoal;
  const connectedCount = room.players.filter((player) => player.connected).length;
  const min = GAME_RULES.minPlayersByMode[mode];
  const max = GAME_RULES.maxPlayersByMode[mode];
  const ready = connectedCount >= min && connectedCount <= max;
  const readiness =
    connectedCount < min
      ? `${connectedCount}/${min} joueur(s) connecté(s) : en attente…`
      : connectedCount > max
        ? `${connectedCount} joueurs : le duel se joue à 2. Passe en mode Groupe.`
        : `${connectedCount} joueur(s) prêt(s) !`;
  const choice = describeChoice(settings?.topicChoice ?? null);
  const inLobby = phase !== 'playing';

  const run = (result: { ok: true } | { ok: false; error: string }) => {
    setActionError(result.ok ? null : result.error);
  };

  const setQuota = (times: number) => {
    const clamped = Math.min(GAME_RULES.maxQuota, Math.max(GAME_RULES.minPlacements, times));
    setLastQuota(clamped);
    run(room.setGoal({ kind: 'quota', times: clamped }));
  };

  const joinLink = room.code ? buildJoinLink(room.code) : null;

  const shareCode = async () => {
    if (!room.code || !joinLink) return;
    try {
      await Share.share({
        message: `Rejoins mon salon « Mine de rien » : ${joinLink} (code ${room.code})`,
      });
    } catch {
      setActionError(`Partage indisponible ici : communique le code ${room.code} à voix haute.`);
    }
  };

  return (
    <View style={uiStyles.flex}>
      <Screen
        header={header}
        footer={
          <>
            {startError ? <Text style={styles.startError}>{startError}</Text> : null}
            <Text style={[styles.readiness, ready && styles.readinessOk]}>{readiness}</Text>
            <AppButton
              label={phase === 'round_over' ? 'Manche suivante' : 'Lancer la manche'}
              size="lg"
              disabled={!ready || !inLobby}
              onPress={() => {
                const result = room.startRound();
                setStartError(result.ok ? null : result.error);
              }}
              testID="host-start-round"
            />
            <AppButton label="Fermer le salon" variant="ghost" size="sm" onPress={guard.requestExit} />
          </>
        }
      >
        <Card tone="paper" style={styles.ticket}>
          <View style={styles.ticketRow}>
            <View style={uiStyles.flex}>
              <Text style={textStyles.darkMuted}>CODE DU SALON</Text>
              <DisplayText size={50} color={colors.textDark} testID="room-code">
                {room.code ?? ''}
              </DisplayText>
            </View>
            {joinLink ? (
              <Pressable
                onPress={() => setQrVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Agrandir le QR code d'invitation"
                testID="room-qr-open"
                style={({ pressed }) => [styles.qrThumb, pressed && styles.pressed]}
              >
                <RoomQrCode value={joinLink} size={96} testID="room-qr" />
              </Pressable>
            ) : null}
          </View>
          <Text style={textStyles.darkMuted}>
            Tes amis scannent le QR code avec l'appareil photo de leur téléphone, ou tapent le code dans « Rejoindre ».
            Eux n'ont besoin d'aucun pack.
          </Text>
          <AppButton label="Partager le code" icon="📤" variant="primary" size="sm" onPress={() => void shareCode()} />
        </Card>

        {room.status === 'reconnecting' ? (
          <Banner tone="warning" message="Connexion instable : reconnexion au serveur temps réel…" />
        ) : null}
        {room.transportKind === 'local' ? (
          <Banner tone="info" message="Mode local : ajoute des joueurs simulés pour tester la partie sur cet appareil." />
        ) : null}
        {room.persistenceWarning ? (
          <Banner tone="warning" message={`Historique Supabase non sauvegardé — ${room.persistenceWarning}`} />
        ) : null}
        {actionError ? (
          <Banner tone="danger" message={actionError} actionLabel="OK" onAction={() => setActionError(null)} />
        ) : null}

        <Card>
          <SectionTitle title="Joueurs" subtitle={`${room.players.length}/${GAME_RULES.maxPlayersInRoom} dans le salon`} />
          <PlayerList
            players={room.players}
            selfId={room.selfId}
            onRemove={inLobby ? (playerId) => run(room.removePlayer(playerId)) : undefined}
          />
          <AppButton
            label="Ajouter un joueur simulé"
            icon="🤖"
            variant="secondary"
            size="sm"
            disabled={!inLobby || room.players.length >= GAME_RULES.maxPlayersInRoom}
            onPress={() => run(room.addBot())}
            testID="host-add-bot"
          />
        </Card>

        <Card>
          <SectionTitle title="Joueurs par manche" />
          <View style={uiStyles.wrapRow}>
            {MODES.map((candidate) => (
              <Chip
                key={candidate}
                label={MODE_LABELS[candidate].title}
                selected={mode === candidate}
                onPress={inLobby ? () => run(room.setMode(candidate)) : undefined}
                testID={`mode-${candidate}`}
              />
            ))}
          </View>
          <Text style={textStyles.muted}>{MODE_LABELS[mode].subtitle}</Text>
        </Card>

        <Card>
          <SectionTitle title="Objectif" subtitle={`Chacun place son mot au moins ${GAME_RULES.minPlacements} fois`} />
          <View style={uiStyles.wrapRow}>
            <Chip
              label="Nombre fixe"
              selected={goal.kind === 'quota'}
              onPress={inLobby && goal.kind !== 'quota' ? () => setQuota(lastQuota) : undefined}
              color={colors.green}
              testID="goal-quota"
            />
            <Chip
              label="Le plus possible"
              selected={goal.kind === 'max'}
              onPress={inLobby && goal.kind !== 'max' ? () => run(room.setGoal({ kind: 'max' })) : undefined}
              color={colors.green}
              testID="goal-max"
            />
          </View>
          {goal.kind === 'quota' ? (
            <View style={styles.stepper}>
              <RoundButton
                label="Une fois de moins"
                glyph="−"
                size={48}
                disabled={!inLobby || goal.times <= GAME_RULES.minPlacements}
                onPress={() => setQuota(goal.times - 1)}
                testID="goal-minus"
              />
              <View style={styles.stepperValue}>
                <DisplayText size={34} color={colors.primary} outline align="center" testID="goal-value">
                  {`${goal.times} fois`}
                </DisplayText>
              </View>
              <RoundButton
                label="Une fois de plus"
                glyph="+"
                size={48}
                disabled={!inLobby || goal.times >= GAME_RULES.maxQuota}
                onPress={() => setQuota(goal.times + 1)}
                testID="goal-plus"
              />
            </View>
          ) : (
            <Text style={textStyles.bodyStrong}>
              Au moins {GAME_RULES.minPlacements} placements pour réussir, puis chaque placement de plus compte.
            </Text>
          )}
          <SectionTitle title="Durée de la manche" />
          <View style={uiStyles.wrapRow}>
            {GAME_RULES.roundDurations.map((seconds) => (
              <Chip
                key={seconds}
                label={`${seconds / 60} min`}
                selected={settings?.durationSec === seconds}
                onPress={inLobby ? () => run(room.setDuration(seconds)) : undefined}
                color={colors.lavender}
                testID={`duration-${seconds}`}
              />
            ))}
          </View>
          <Text style={textStyles.muted}>
            Mission réussie :{' '}
            {goal.kind === 'quota' ? `+${goal.times} pts (1 par placement).` : '1 pt par placement.'} Griller quelqu'un
            en devinant son mot : +{GAME_RULES.pointsCatch} pts ({GAME_RULES.guessErrorsPerRound} erreurs permises par
            manche).
          </Text>
        </Card>

        <Card>
          <SectionTitle title="Sujet" />
          <DisplayText size={18}>{choice.title}</DisplayText>
          <Text style={textStyles.muted}>{choice.detail}</Text>
          <View style={uiStyles.row}>
            <AppButton
              label="Choisir"
              variant="secondary"
              size="sm"
              style={uiStyles.flex}
              disabled={!inLobby}
              onPress={() => navigation.navigate('TopicsLibrary', { mode: 'pick' })}
              testID="host-pick-topic"
            />
            {settings?.topicChoice.kind !== 'random' ? (
              <AppButton
                label="Aléatoire"
                variant="ghost"
                size="sm"
                style={uiStyles.flex}
                disabled={!inLobby}
                onPress={() => run(room.setTopicChoice({ kind: 'random' }))}
              />
            ) : null}
          </View>
        </Card>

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

      <Sheet visible={qrVisible} title="Scanne pour rejoindre" onClose={() => setQrVisible(false)} testID="sheet-qr">
        {joinLink ? (
          <View style={styles.qrLarge}>
            <View style={styles.qrFrame}>
              <RoomQrCode value={joinLink} size={260} testID="room-qr-large" />
            </View>
            <DisplayText size={34} outline align="center">
              {room.code ?? ''}
            </DisplayText>
            <Text style={[textStyles.muted, styles.centerText]}>
              Ouvre l'appareil photo, vise le code et touche le lien : l'app rejoint le salon toute seule. Tu peux aussi
              utiliser « Scanner le QR code » dans l'écran Rejoindre.
            </Text>
          </View>
        ) : null}
      </Sheet>

      <ConfirmDialog
        visible={guard.confirmVisible}
        title="Fermer le salon ?"
        message="Tous les joueurs seront déconnectés et le code ne sera plus valide."
        confirmLabel="Fermer"
        tone="danger"
        onCancel={guard.cancelExit}
        onConfirm={() => void leave()}
        testID="host-confirm-leave"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  ticket: { transform: [{ rotate: '-1.5deg' }], marginTop: spacing.sm },
  ticketRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  qrThumb: {
    padding: 4,
    backgroundColor: colors.white,
    borderRadius: radius.sm,
    borderWidth: stroke.border,
    borderBottomWidth: 6,
    borderColor: colors.ink,
    transform: [{ rotate: '3deg' }],
  },
  pressed: { opacity: 0.85 },
  qrLarge: { alignItems: 'center', gap: spacing.md },
  qrFrame: {
    padding: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderBottomWidth: 8,
    borderColor: colors.ink,
  },
  centerText: { textAlign: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  stepperValue: { minWidth: 130, alignItems: 'center' },
  readiness: { ...textStyles.small, color: colors.textMuted, textAlign: 'center' },
  readinessOk: { color: colors.green },
  startError: { ...textStyles.small, color: colors.danger, textAlign: 'center' },
});
