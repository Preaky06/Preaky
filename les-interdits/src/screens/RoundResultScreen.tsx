import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Mascot, type MascotAccessory, type MascotMood } from '../components/Mascot';
import { NoticeToast } from '../components/NoticeToast';
import { GuessFeed } from '../components/GuessFeed';
import { DisplayText, textStyles } from '../components/typography';
import { AppButton, Banner, Card, ConfirmDialog, LoadingView, SectionTitle, Screen, uiStyles } from '../components/ui';
import { colors, fonts, radius, spacing, stroke } from '../constants/theme';
import { getTopicById } from '../data/topics';
import { useAppStore } from '../hooks/useAppStore';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { formatDuration } from '../logic/gameRules';
import type { RoundResult, TopicChoice } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

interface Outcome {
  headline: string;
  color: string;
  mood: MascotMood;
  accessory: MascotAccessory;
}

function outcomeOf(result: RoundResult, selfId: string | null, name: (id: string | null) => string): Outcome {
  if (result.foundBy !== null) {
    if (result.foundBy === selfId) return { headline: 'Bien trouvé !', color: colors.green, mood: 'happy', accessory: 'crown' };
    if (result.giverId === selfId) return { headline: 'Mot deviné !', color: colors.green, mood: 'happy', accessory: 'party' };
    return { headline: `${name(result.foundBy)} a trouvé !`, color: colors.primary, mood: 'happy', accessory: 'none' };
  }
  switch (result.endReason) {
    case 'passed':
      return { headline: 'Mot passé', color: colors.gold, mood: 'sad', accessory: 'none' };
    case 'time_up':
      return { headline: 'Temps écoulé !', color: colors.danger, mood: 'shocked', accessory: 'sweat' };
    case 'abandoned':
      return { headline: 'Manche abandonnée', color: colors.textMuted, mood: 'sad', accessory: 'none' };
    default:
      return { headline: 'Manche arrêtée', color: colors.cream, mood: 'suspicious', accessory: 'none' };
  }
}

function explanation(result: RoundResult, name: (id: string | null) => string): string {
  const giver = name(result.giverId);
  if (result.foundBy !== null) {
    const earned = result.points[result.foundBy] ?? 0;
    const after = formatDuration(result.foundAfterMs ?? result.durationMs);
    return `${name(result.foundBy)} a trouvé en ${after} : +${earned} pour ${name(result.foundBy)} et +${earned} pour ${giver}.`;
  }
  switch (result.endReason) {
    case 'passed':
      return `${giver} a passé le mot : personne ne marque.`;
    case 'time_up':
      return 'Personne n’a trouvé avant la fin du chrono : personne ne marque.';
    case 'abandoned':
      return "Moins de 2 joueurs connectés : la manche s'est arrêtée.";
    default:
      return "L'hôte a terminé la manche : personne ne marque.";
  }
}

function describeNextTopic(choice: TopicChoice | undefined): string {
  if (!choice || choice.kind === 'random') return 'aléatoire';
  if (choice.kind === 'custom') return `👑 ${choice.topic.title}`;
  return getTopicById(choice.topicId)?.title ?? 'thème introuvable';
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
  const outcome = outcomeOf(result, selfId, name);

  return (
    <View style={uiStyles.flex}>
      <Screen
        footer={
          roomClosed ? (
            <AppButton label="Retour à l'accueil" onPress={() => navigation.popToTop()} />
          ) : room.isHost ? (
            <>
              <Text style={styles.nextTopic}>Prochain thème : {describeNextTopic(room.hostSettings?.topicChoice)}</Text>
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
                  label="Thème"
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
          <Text style={styles.wordLabel}>LE MOT ÉTAIT</Text>
          <View style={styles.wordPlate}>
            <DisplayText size={34} color={colors.textDark} align="center" testID="result-word">
              {result.word}
            </DisplayText>
          </View>
          <Text style={[textStyles.bodyStrong, styles.centerText]}>{explanation(result, name)}</Text>
          <Text style={[textStyles.muted, styles.centerText]}>
            Orateur : {name(result.giverId)} · thème « {result.topic.title} »
          </Text>
          {myPoints ? (
            <View style={styles.pointsSticker}>
              <DisplayText size={20} color={colors.textDark} align="center" testID="result-my-points">
                {`+${myPoints} pt${myPoints > 1 ? 's' : ''}`}
              </DisplayText>
            </View>
          ) : null}
        </View>

        {app.newlyUnlocked.length > 0 ? (
          <Banner
            tone="success"
            message={`🎉 Nouvelle collection débloquée : ${app.newlyUnlocked.map((pack) => pack.name).join(', ')} ! Tu as maintenant ${app.progress.points} pts.`}
            actionLabel="Super"
            onAction={app.clearNewlyUnlocked}
            testID="result-unlocked"
          />
        ) : null}

        {result.guesses.length > 0 ? (
          <Card>
            <SectionTitle title="Propositions tapées" />
            <GuessFeed guesses={result.guesses} playerName={(id) => name(id)} selfId={selfId} limit={20} />
          </Card>
        ) : null}

        <Card>
          <SectionTitle title="Classement du salon" subtitle="🔎 mots trouvés · 🎤 mots fait deviner" />
          {result.standings.map((standing, index) => (
            <View key={standing.playerId} style={styles.pointsRow}>
              <DisplayText size={18} color={index === 0 ? colors.gold : colors.textMuted}>{`${index + 1}`}</DisplayText>
              <Text style={styles.rowName} numberOfLines={1}>
                {standing.nickname}
              </Text>
              <Text style={textStyles.tiny}>
                {standing.wordsFound} 🔎 · {standing.wordsGiven} 🎤
              </Text>
              <DisplayText size={18} color={colors.gold}>{`${standing.points}`}</DisplayText>
            </View>
          ))}
        </Card>

        <Card>
          <SectionTitle title="Mes statistiques" />
          <Text style={textStyles.muted}>
            {app.stats.roundsPlayed} manche(s) · {app.stats.roundsSurvived} gagnée(s) · {app.stats.wordsFound} mot(s)
            trouvé(s) · {app.stats.roundsLost} mot(s) raté(s) en orateur · série {app.stats.currentStreak} (record{' '}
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
  wordLabel: { ...textStyles.label, marginTop: spacing.xs },
  wordPlate: {
    backgroundColor: colors.primary,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs,
    transform: [{ rotate: '-2deg' }],
  },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowName: { fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.text, flex: 1 },
  nextTopic: { ...textStyles.small, color: colors.textMuted, textAlign: 'center' },
});
