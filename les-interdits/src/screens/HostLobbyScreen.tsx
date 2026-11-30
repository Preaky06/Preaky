import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { NoticeToast } from '../components/NoticeToast';
import { PlayerList } from '../components/PlayerList';
import {
  AppButton,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  LoadingView,
  SectionTitle,
  Screen,
  uiStyles,
} from '../components/ui';
import { GAME_RULES, MODE_LABELS } from '../constants/game';
import { colors, difficultyMeta, fontSize, spacing } from '../constants/theme';
import { getTopicById } from '../data/topics';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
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

  const leave = () =>
    guard.confirmExit(
      () => room.leaveRoom(),
      () => navigation.popToTop(),
    );

  if (room.isActive && !room.isHost) {
    return (
      <Screen>
        <Banner tone="info" message={`Tu as déjà rejoint le salon ${room.code ?? ''} en tant qu'invité.`} />
        <AppButton label="Retourner au salon" onPress={() => navigation.replace('JoinLobby')} />
      </Screen>
    );
  }

  if (room.status === 'error' || room.status === 'closed') {
    return (
      <Screen>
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
    return <LoadingView label="Création du salon et réservation d'un code…" />;
  }

  const settings = room.hostSettings;
  const mode = settings?.mode ?? 'duel_1v1';
  const connectedCount = room.players.filter((player) => player.connected).length;
  const min = GAME_RULES.minPlayersByMode[mode];
  const max = GAME_RULES.maxPlayersByMode[mode];
  const ready = connectedCount >= min && connectedCount <= max;
  const readiness =
    connectedCount < min
      ? `${connectedCount}/${min} joueur(s) connecté(s) : en attente.`
      : connectedCount > max
        ? `${connectedCount} joueurs connectés : le duel se joue à 2. Passe en mode Groupe.`
        : `${connectedCount} joueur(s) prêt(s).`;
  const choice = describeChoice(settings?.topicChoice ?? null);
  const inLobby = phase !== 'playing';

  const run = (result: { ok: true } | { ok: false; error: string }) => {
    setActionError(result.ok ? null : result.error);
  };

  const shareCode = async () => {
    if (!room.code) return;
    try {
      await Share.share({ message: `Rejoins mon salon « Les Interdits » avec le code ${room.code} !` });
    } catch {
      setActionError(`Partage indisponible ici : communique le code ${room.code} à voix haute.`);
    }
  };

  return (
    <View style={uiStyles.flex}>
      <Screen
        footer={
          <>
            {startError ? <Text style={styles.startError}>{startError}</Text> : null}
            <Text style={[styles.readiness, ready && styles.readinessOk]}>{readiness}</Text>
            <AppButton
              label={phase === 'round_over' ? 'Lancer la manche suivante' : 'Lancer la manche'}
              icon="🚀"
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
        <Card tone="primary">
          <Text style={styles.codeLabel}>CODE DU SALON</Text>
          <Text style={styles.code} testID="room-code" selectable>
            {room.code}
          </Text>
          <Text style={uiStyles.muted}>
            Tes amis ouvrent « Rejoindre un salon » et tapent ce code. Eux n'ont besoin d'aucun pack.
          </Text>
          <AppButton label="Partager le code" icon="📤" variant="secondary" size="sm" onPress={() => void shareCode()} />
        </Card>

        {room.status === 'reconnecting' ? (
          <Banner tone="warning" message="Connexion instable : reconnexion au serveur temps réel…" />
        ) : null}
        {room.transportKind === 'local' ? (
          <Banner
            tone="info"
            message="Mode local : ajoute des joueurs simulés pour tester la boucle de jeu sur cet appareil."
          />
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
          <SectionTitle title="Mode de jeu" />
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
          <Text style={uiStyles.muted}>{MODE_LABELS[mode].subtitle}</Text>
        </Card>

        <Card>
          <SectionTitle title="Escalade" subtitle="Un nouveau mot interdit s'ajoute toutes les…" />
          <View style={uiStyles.wrapRow}>
            {GAME_RULES.escalationIntervals.map((seconds) => (
              <Chip
                key={seconds}
                label={`${seconds} s`}
                selected={settings?.escalationIntervalSec === seconds}
                onPress={inLobby ? () => run(room.setEscalationInterval(seconds)) : undefined}
                color={colors.warning}
                testID={`interval-${seconds}`}
              />
            ))}
          </View>
          <Text style={uiStyles.muted}>
            1 mot au départ, jusqu'à {GAME_RULES.maxWordsPerPlayer} par joueur, puis {GAME_RULES.suddenDeathSec} s de
            mort subite.
          </Text>
        </Card>

        <Card>
          <SectionTitle title="Sujet" />
          <Text style={styles.topicTitle}>{choice.title}</Text>
          <Text style={uiStyles.muted}>{choice.detail}</Text>
          <View style={uiStyles.row}>
            <AppButton
              label="Choisir un sujet"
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
        title="Fermer le salon ?"
        message="Tous les joueurs seront déconnectés et le code ne sera plus valide."
        confirmLabel="Fermer le salon"
        tone="danger"
        onCancel={guard.cancelExit}
        onConfirm={() => void leave()}
        testID="host-confirm-leave"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  codeLabel: { color: colors.textMuted, fontSize: fontSize.tiny, fontWeight: '900', letterSpacing: 2 },
  code: {
    color: colors.text,
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: 6,
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },
  topicTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '800' },
  readiness: { color: colors.textMuted, fontSize: fontSize.small, textAlign: 'center' },
  readinessOk: { color: colors.success, fontWeight: '700' },
  startError: { color: colors.danger, fontSize: fontSize.small, fontWeight: '700', textAlign: 'center' },
});
