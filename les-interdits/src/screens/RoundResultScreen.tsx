import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NoticeToast } from '../components/NoticeToast';
import { AppButton, Banner, Card, Chip, ConfirmDialog, LoadingView, SectionTitle, Screen, uiStyles } from '../components/ui';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { getTopicById } from '../data/topics';
import { useAppStore } from '../hooks/useAppStore';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { formatDuration, roundHasLoser } from '../logic/gameRules';
import type { RoundResult, TopicChoice } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

function headline(result: RoundResult, selfId: string | null, name: (id: string | null) => string): string {
  const participated = selfId !== null && result.participantIds.includes(selfId);
  if (roundHasLoser(result.endReason) && result.loserId) {
    if (!participated) return `💥 ${name(result.loserId)} a craqué !`;
    return result.loserId === selfId ? '💥 Tu as craqué !' : '🏆 Tu as survécu !';
  }
  switch (result.endReason) {
    case 'sudden_death':
      return '🤝 Égalité : personne n’a craqué';
    case 'abandoned':
      return '🔌 Manche abandonnée';
    default:
      return '⏹ Manche arrêtée par l’hôte';
  }
}

function explanation(result: RoundResult, name: (id: string | null) => string): string {
  const word = result.triggerWord ? `« ${result.triggerWord} »` : 'un de ses mots interdits';
  switch (result.endReason) {
    case 'self_report':
      return `${name(result.loserId)} a reconnu avoir prononcé ${word}.`;
    case 'accusation_confirmed':
      return `${name(result.reportedById)} a démasqué ${name(result.loserId)}, qui a confirmé avoir dit ${word}.`;
    case 'sudden_death':
      return 'La mort subite est arrivée à son terme : chaque survivant marque 1 point.';
    case 'host_ended':
      return "L'hôte a terminé la manche : seuls les points d'observation comptent.";
    case 'abandoned':
      return "Moins de 2 joueurs connectés : la manche s'est arrêtée.";
    default:
      return '';
  }
}

function describeNextTopic(choice: TopicChoice | undefined): string {
  if (!choice || choice.kind === 'random') return 'Aléatoire (sans répétition)';
  if (choice.kind === 'custom') return `👑 ${choice.topic.title}`;
  return getTopicById(choice.topicId)?.title ?? 'Sujet introuvable';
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

  return (
    <View style={uiStyles.flex}>
      <Screen
        edges={['top', 'bottom', 'left', 'right']}
        footer={
          roomClosed ? (
            <AppButton label="Retour à l'accueil" onPress={() => navigation.popToTop()} />
          ) : room.isHost ? (
            <>
              <Text style={styles.nextTopic}>Prochain sujet : {describeNextTopic(room.hostSettings?.topicChoice)}</Text>
              <AppButton
                label="Manche suivante"
                icon="🚀"
                size="lg"
                onPress={() => {
                  const outcome = room.startRound();
                  setActionError(outcome.ok ? null : outcome.error);
                }}
                testID="result-next-round"
              />
              <View style={uiStyles.row}>
                <AppButton
                  label="Changer de sujet"
                  variant="secondary"
                  size="sm"
                  style={uiStyles.flex}
                  onPress={() => navigation.navigate('TopicsLibrary', { mode: 'pick' })}
                />
                <AppButton
                  label="Retour au salon"
                  variant="ghost"
                  size="sm"
                  style={uiStyles.flex}
                  onPress={() => {
                    const outcome = room.returnToLobby();
                    if (!outcome.ok) setActionError(outcome.error);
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
        {actionError ? (
          <Banner tone="danger" message={actionError} actionLabel="OK" onAction={() => setActionError(null)} />
        ) : null}

        <View style={styles.hero}>
          <Text style={styles.kicker}>
            MANCHE {result.roundNumber} · {result.topic.title.toUpperCase()}
          </Text>
          <Text style={styles.headline} testID="result-headline">
            {headline(result, selfId, name)}
          </Text>
          <Text style={styles.explanation}>{explanation(result, name)}</Text>
          <Text style={uiStyles.muted}>
            Durée {formatDuration(result.durationMs)} · {result.revealedCount} mot(s) interdit(s) par joueur
          </Text>
          {myPoints ? (
            <Text style={styles.myPoints} testID="result-my-points">
              +{myPoints.total} pt(s) pour toi ({myPoints.survival} survie · {myPoints.observation} observation)
            </Text>
          ) : null}
        </View>

        <Card>
          <SectionTitle title="Les listes révélées" subtitle="🔍 = mot percé à jour pendant la manche" />
          {result.hands.map((hand) => (
            <View key={hand.playerId} style={styles.hand}>
              <Text style={styles.handName}>
                {hand.nickname}
                {hand.playerId === result.loserId ? ' 💥' : ''}
                {hand.playerId === selfId ? ' (toi)' : ''}
              </Text>
              <View style={uiStyles.wrapRow}>
                {hand.words.map((entry) => (
                  <Chip
                    key={entry.word}
                    label={`${entry.foundBy.length > 0 ? '🔍 ' : ''}${entry.word}`}
                    color={
                      hand.playerId === result.loserId && entry.word === result.triggerWord
                        ? colors.danger
                        : entry.foundBy.length > 0
                          ? colors.warning
                          : colors.textMuted
                    }
                    selected={hand.playerId === result.loserId && entry.word === result.triggerWord}
                  />
                ))}
              </View>
            </View>
          ))}
        </Card>

        <Card>
          <SectionTitle title="Points de la manche" />
          {result.participantIds.map((playerId) => {
            const points = result.points[playerId];
            return (
              <View key={playerId} style={styles.pointsRow}>
                <Text style={styles.pointsName} numberOfLines={1}>
                  {name(playerId)}
                </Text>
                <Text style={styles.pointsDetail}>
                  {points?.survival ?? 0} + {points?.observation ?? 0}
                </Text>
                <Text style={styles.pointsTotal}>+{points?.total ?? 0}</Text>
              </View>
            );
          })}
        </Card>

        <Card>
          <SectionTitle title="Classement du salon" />
          {result.standings.map((standing, index) => (
            <View key={standing.playerId} style={styles.pointsRow}>
              <Text style={styles.rank}>{index + 1}</Text>
              <Text style={styles.pointsName} numberOfLines={1}>
                {standing.nickname}
              </Text>
              <Text style={styles.pointsDetail}>
                {standing.roundsSurvived}✓ {standing.roundsLost}✗ {standing.wordsFound}🔍
              </Text>
              <Text style={styles.pointsTotal}>{standing.points}</Text>
            </View>
          ))}
        </Card>

        <Card>
          <SectionTitle title="Mes statistiques" />
          <Text style={uiStyles.muted}>
            {app.stats.roundsPlayed} manche(s) · {app.stats.roundsSurvived} survie(s) · {app.stats.roundsLost} défaite(s)
            · {app.stats.wordsFound} mot(s) percé(s) · série actuelle {app.stats.currentStreak} (record{' '}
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
  hero: { gap: spacing.sm, paddingTop: spacing.md },
  kicker: { color: colors.primary, fontSize: fontSize.tiny, fontWeight: '900', letterSpacing: 1.5 },
  headline: { color: colors.text, fontSize: fontSize.hero, fontWeight: '900' },
  explanation: { color: colors.text, fontSize: fontSize.body, lineHeight: 24 },
  myPoints: { color: colors.vip, fontSize: fontSize.subtitle, fontWeight: '900' },
  hand: {
    gap: spacing.sm,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  handName: { color: colors.text, fontSize: fontSize.body, fontWeight: '800' },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rank: { color: colors.textMuted, fontWeight: '900', width: 20 },
  pointsName: { color: colors.text, fontSize: fontSize.body, fontWeight: '700', flex: 1 },
  pointsDetail: { color: colors.textMuted, fontSize: fontSize.small },
  pointsTotal: { color: colors.vip, fontSize: fontSize.body, fontWeight: '900', minWidth: 36, textAlign: 'right' },
  nextTopic: { color: colors.textMuted, fontSize: fontSize.small, textAlign: 'center' },
});
