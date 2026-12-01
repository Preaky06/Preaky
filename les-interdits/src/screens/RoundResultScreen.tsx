import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Mascot, type MascotAccessory, type MascotMood } from '../components/Mascot';
import { NoticeToast } from '../components/NoticeToast';
import { Avatar } from '../components/PlayerList';
import { DisplayText, textStyles } from '../components/typography';
import { AppButton, Banner, Card, Chip, ConfirmDialog, LoadingView, SectionTitle, Screen, uiStyles } from '../components/ui';
import { colors, fonts, radius, spacing } from '../constants/theme';
import { getTopicById } from '../data/topics';
import { useAppStore } from '../hooks/useAppStore';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { formatDuration, placerGoalLabel, roundOutcomeFor } from '../logic/gameRules';
import type { RoundResult, TopicChoice } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

interface Outcome {
  headline: string;
  color: string;
  mood: MascotMood;
  accessory: MascotAccessory;
}

function outcomeOf(result: RoundResult, selfId: string | null): Outcome {
  if (result.endReason === 'abandoned') {
    return { headline: 'Manche abandonnée', color: colors.textMuted, mood: 'sad', accessory: 'none' };
  }
  const outcome = selfId ? roundOutcomeFor(result, selfId) : null;
  const hand = result.hands.find((candidate) => candidate.playerId === selfId);
  if (outcome === 'lost') return { headline: 'Grillé !', color: colors.danger, mood: 'shocked', accessory: 'sweat' };
  if (outcome === 'won') {
    return {
      headline: result.goal.kind === 'max' ? `Placé ${hand?.count ?? 0} fois !` : 'Mission réussie !',
      color: colors.green,
      mood: 'happy',
      accessory: 'crown',
    };
  }
  if (outcome === 'draw') return { headline: 'Mission ratée…', color: colors.gold, mood: 'sad', accessory: 'none' };
  return { headline: 'Fin de la manche !', color: colors.primary, mood: 'suspicious', accessory: 'none' };
}

function explanation(result: RoundResult): string {
  switch (result.endReason) {
    case 'time_up':
      return 'Fin du chrono ! Chaque mission non grillée est comptée.';
    case 'all_caught':
      return 'Tout le monde s’est fait griller : fin de la manche.';
    case 'host_ended':
      return "L'hôte a terminé la manche : les missions sont comptées telles quelles.";
    case 'abandoned':
      return "Moins de 2 joueurs connectés : la manche s'est arrêtée.";
  }
}

function describeNextTopic(choice: TopicChoice | undefined): string {
  if (!choice || choice.kind === 'random') return 'aléatoire';
  if (choice.kind === 'custom') return `👑 ${choice.topic.title}`;
  return getTopicById(choice.topicId)?.title ?? 'sujet introuvable';
}

export function RoundResultScreen({ navigation, route }: RootStackScreenProps<'RoundResult'>): ReactElement {
  const room = useLesInterditsRoom();
  const app = useAppStore();
  const isFocused = useIsFocused();
  const guard = useRoomExitGuard(room.isActive);
  const [actionError, setActionError] = useState<string | null>(null);

  const phase = room.room?.phase ?? null;
  const lobbyRoute = room.isHost ? 'HostLobby' : 'JoinLobby';
  useEffect(() => {
    if (!isFocused) return;
    if (phase === 'playing') navigation.replace('DuelGame');
    else if (phase === 'lobby') navigation.popTo(lobbyRoute);
  }, [isFocused, phase, lobbyRoute, navigation]);

  const { roundId } = route.params;
  const result =
    (room.lastResult?.roundId === roundId ? room.lastResult : undefined) ??
    app.sessionResults.find((candidate) => candidate.roundId === roundId) ??
    room.lastResult;

  if (!result) {
    if (!room.isActive) {
      return (
        <Screen>
          <Banner tone="danger" message={room.closedReason ?? 'Résultat indisponible : le salon est fermé.'} />
          <AppButton label="Retour à l'accueil" onPress={() => navigation.popToTop()} />
        </Screen>
      );
    }
    return <LoadingView label="Récupération du résultat…" />;
  }

  const selfId = room.selfId;
  const name = (id: string | null) => room.playerName(id);
  const myPoints = selfId ? result.points[selfId] : undefined;
  const roomClosed = room.status === 'closed' || room.status === 'idle' || room.status === 'error';
  const outcome = outcomeOf(result, selfId);

  return (
    <View style={uiStyles.flex}>
      <Screen
        footer={
          roomClosed ? (
            <AppButton label="Retour à l'accueil" onPress={() => navigation.popToTop()} />
          ) : room.isHost ? (
            <>
              <Text style={styles.nextTopic}>Prochain sujet : {describeNextTopic(room.hostSettings?.topicChoice)}</Text>
              <AppButton
                label="Manche suivante"
                size="lg"
                onPress={() => {
                  const next = room.startRound();
                  setActionError(next.ok ? null : next.error);
                }}
                testID="result-next-round"
              />
              <View style={uiStyles.row}>
                <AppButton
                  label="Sujet"
                  variant="secondary"
                  size="sm"
                  style={uiStyles.flex}
                  onPress={() => navigation.navigate('TopicsLibrary', { mode: 'pick' })}
                />
                <AppButton
                  label="Salon"
                  variant="ghost"
                  size="sm"
                  style={uiStyles.flex}
                  onPress={() => {
                    const back = room.returnToLobby();
                    if (!back.ok) setActionError(back.error);
                  }}
                  testID="result-back-lobby"
                />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.nextTopic}>⏳ En attente de l'hôte pour la manche suivante…</Text>
              <AppButton label="Quitter le salon" variant="ghost" size="sm" onPress={guard.requestExit} />
            </>
          )
        }
      >
        {roomClosed ? <Banner tone="danger" message={room.closedReason ?? 'Le salon est fermé.'} /> : null}
        {actionError ? <Banner tone="danger" message={actionError} actionLabel="OK" onAction={() => setActionError(null)} /> : null}

        <View style={styles.hero}>
          <View style={styles.kicker}>
            <DisplayText size={13} color={colors.textDark}>
              {`Manche ${result.roundNumber} · ${result.topic.title}`}
            </DisplayText>
          </View>
          <Mascot size={150} mood={outcome.mood} accessory={outcome.accessory} />
          <DisplayText size={40} color={outcome.color} outline shadow align="center" testID="result-headline">
            {outcome.headline}
          </DisplayText>
          <Text style={[textStyles.bodyStrong, styles.centerText]}>{explanation(result)}</Text>
          <Text style={[textStyles.muted, styles.centerText]}>
            Durée {formatDuration(result.durationMs)} · objectif : {placerGoalLabel(result.goal)}
          </Text>
          {myPoints ? (
            <View style={styles.pointsSticker}>
              <DisplayText size={20} color={colors.textDark} align="center" testID="result-my-points">
                {`+${myPoints.total} pt${myPoints.total > 1 ? 's' : ''}`}
              </DisplayText>
              <Text style={styles.pointsDetail}>
                {myPoints.mission} mission · {myPoints.detective} détective
              </Text>
            </View>
          ) : null}
        </View>

        <Card>
          <SectionTitle title="Les mots à placer" subtitle="Révélés à tout le monde" />
          {result.hands.map((hand) => {
            const caught = hand.caughtBy !== null;
            const status = caught
              ? `🚨 Grillé par ${name(hand.caughtBy)}`
              : hand.success
                ? '✔ Mission réussie'
                : '✘ Mission ratée';
            return (
              <View key={hand.playerId} style={styles.hand} testID={`result-mission-${hand.playerId}`}>
                <View style={uiStyles.row}>
                  <Avatar id={hand.playerId} nickname={hand.nickname} />
                  <Text style={styles.handName}>
                    {hand.nickname}
                    {hand.playerId === selfId ? ' (toi)' : ''}
                  </Text>
                  <Chip label={hand.word} color={caught ? colors.danger : hand.success ? colors.green : colors.cream} />
                </View>
                <Text style={textStyles.small}>
                  Placé {hand.count} fois · {status}
                </Text>
              </View>
            );
          })}
        </Card>

        <Card>
          <SectionTitle title="Points de la manche" subtitle="mission + détective" />
          {result.participantIds.map((playerId) => {
            const points = result.points[playerId];
            return (
              <View key={playerId} style={styles.pointsRow}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {name(playerId)}
                </Text>
                <Text style={textStyles.muted}>
                  {points?.mission ?? 0} + {points?.detective ?? 0}
                </Text>
                <DisplayText size={18} color={colors.gold}>{`+${points?.total ?? 0}`}</DisplayText>
              </View>
            );
          })}
        </Card>

        <Card>
          <SectionTitle title="Classement du salon" />
          {result.standings.map((standing, index) => (
            <View key={standing.playerId} style={styles.pointsRow}>
              <DisplayText size={18} color={index === 0 ? colors.gold : colors.textMuted}>{`${index + 1}`}</DisplayText>
              <Text style={styles.rowName} numberOfLines={1}>
                {standing.nickname}
              </Text>
              <Text style={textStyles.tiny}>
                {standing.missionsWon} ✔ · {standing.catches} 🚨
              </Text>
              <DisplayText size={18} color={colors.gold}>{`${standing.points}`}</DisplayText>
            </View>
          ))}
        </Card>

        <Card>
          <SectionTitle title="Mes statistiques" />
          <Text style={textStyles.muted}>
            {app.stats.roundsPlayed} manche(s) · {app.stats.roundsSurvived} mission(s) réussie(s) · grillé{' '}
            {app.stats.roundsLost} fois · {app.stats.wordsFound} joueur(s) grillé(s) · série {app.stats.currentStreak} (record{' '}
            {app.stats.bestStreak})
          </Text>
        </Card>
      </Screen>

      {isFocused ? <NoticeToast notices={room.notices} onDismiss={room.dismissNotice} /> : null}

      <ConfirmDialog
        visible={guard.confirmVisible}
        title={room.isHost ? 'Fermer le salon ?' : 'Quitter le salon ?'}
        message={room.isHost ? 'Tous les joueurs seront déconnectés.' : 'Tu pourras revenir avec le même code.'}
        confirmLabel="Quitter"
        tone="danger"
        onCancel={guard.cancelExit}
        onConfirm={() =>
          void guard.confirmExit(
            () => room.leaveRoom(),
            () => navigation.popToTop(),
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  kicker: {
    backgroundColor: colors.cream,
    borderWidth: 2.5,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
    transform: [{ rotate: '-2deg' }],
  },
  centerText: { textAlign: 'center' },
  pointsSticker: {
    backgroundColor: colors.gold,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    transform: [{ rotate: '3deg' }],
  },
  pointsDetail: { fontFamily: fonts.bodyBlack, fontSize: 12, color: colors.textDark, textAlign: 'center' },
  hand: {
    gap: spacing.sm,
    backgroundColor: colors.panelRaised,
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderColor: colors.ink,
    padding: spacing.md,
  },
  handName: { fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.text, flex: 1 },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowName: { fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.text, flex: 1 },
  nextTopic: { ...textStyles.small, color: colors.textMuted, textAlign: 'center' },
});
