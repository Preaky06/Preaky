import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Mascot } from '../components/Mascot';
import { MissionCard } from '../components/MissionCard';
import { NoticeToast } from '../components/NoticeToast';
import { PlayerList } from '../components/PlayerList';
import { RoundTimer } from '../components/RoundTimer';
import { DisplayText, textStyles } from '../components/typography';
import {
  AppButton,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  LoadingView,
  RoundButton,
  Screen,
  SectionTitle,
  Sheet,
  TextField,
  uiStyles,
} from '../components/ui';
import { GAME_RULES, MODE_LABELS } from '../constants/game';
import { colors, difficultyMeta, radius, spacing, stroke } from '../constants/theme';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useNow } from '../hooks/useNow';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { triggerFailureHaptic, triggerTickWarningHaptic } from '../services/hapticsService';
import type { GuessFeedback } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

function feedbackMessage(feedback: GuessFeedback, targetName: string): { tone: 'success' | 'danger' | 'info'; text: string } {
  switch (feedback.outcome) {
    case 'correct':
      return {
        tone: 'success',
        text: `🚨 Grillé ! ${targetName} devait placer « ${feedback.word} ». +${GAME_RULES.pointsCatch} points.`,
      };
    case 'already_caught':
      return { tone: 'info', text: `${targetName} était déjà grillé(e). Concentre-toi sur les autres !` };
    case 'wrong':
      return {
        tone: 'danger',
        text: `❌ Raté : « ${feedback.word} » n'est pas le mot de ${targetName}. Erreurs restantes : ${feedback.errorsLeft}.`,
      };
  }
}

export function DuelGameScreen({ navigation }: RootStackScreenProps<'DuelGame'>): ReactElement {
  const room = useLesInterditsRoom();
  const isFocused = useIsFocused();
  const now = useNow(200, isFocused);
  const guard = useRoomExitGuard(room.isActive);
  const [guessOpen, setGuessOpen] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [wordInput, setWordInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [dismissedFeedback, setDismissedFeedback] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const round = room.round;
  const hostNow = now + room.clockOffsetMs;
  const phase = room.room?.phase ?? null;
  const lastResultId = room.lastResult?.roundId ?? null;
  const lobbyRoute = room.isHost ? 'HostLobby' : 'JoinLobby';

  useEffect(() => {
    if (!isFocused) return;
    if (phase === 'round_over' && lastResultId) navigation.replace('RoundResult', { roundId: lastResultId });
    else if (phase === 'lobby') navigation.popTo(lobbyRoute);
  }, [isFocused, phase, lastResultId, lobbyRoute, navigation]);

  const remainingMs = round ? Math.max(0, round.endsAt - hostNow) : 0;
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const isParticipant = room.isParticipant;
  useEffect(() => {
    if (!isParticipant || !isFocused) return;
    if (secondsLeft >= 1 && secondsLeft <= GAME_RULES.tickWarningSeconds) triggerTickWarningHaptic(secondsLeft);
  }, [secondsLeft, isParticipant, isFocused]);

  if (room.status === 'closed' || room.status === 'error' || room.status === 'idle') {
    return (
      <Screen>
        <View style={styles.center}>
          <Mascot size={140} mood="sad" />
        </View>
        <Banner tone="danger" message={room.closedReason ?? room.error ?? 'Tu as quitté le salon.'} />
        <AppButton label="Retour à l'accueil" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }

  if (!round) return <LoadingView label="Synchronisation de la manche…" />;

  const opponents = room.opponents;
  const myErrorsLeft = room.selfId ? (round.guessErrorsLeft[room.selfId] ?? 0) : 0;
  const feedback = room.currentFeedback;
  const feedbackKey = feedback ? `${feedback.roundId}:${feedback.word}:${feedback.errorsLeft}:${feedback.outcome}` : null;
  const isDuel = round.participantIds.length === 2;
  // On ne peut griller que les joueurs encore en jeu.
  const guessTargets = opponents.filter((player) => !round.caughtBy[player.id]);
  const effectiveTargetId =
    targetId && guessTargets.some((p) => p.id === targetId) ? targetId : (guessTargets[0]?.id ?? null);
  const targetName = effectiveTargetId
    ? room.playerName(effectiveTargetId)
    : isDuel
      ? (opponents[0]?.nickname ?? 'ton adversaire')
      : 'un adversaire';
  const stillInGame = round.participantIds.filter((id) => !round.caughtBy[id]).length;
  const myCaughtBy = room.myMission?.caughtBy ?? null;
  const difficulty = difficultyMeta[round.topic.difficulty];

  const openGuess = () => {
    setGuessOpen(true);
    setWordInput('');
    setSheetError(null);
  };

  const closeGuess = () => {
    setGuessOpen(false);
    setSheetError(null);
  };

  const submitGuess = async () => {
    const target = effectiveTargetId;
    if (!target || wordInput.trim().length === 0) return;
    setSubmitting(true);
    setSheetError(null);
    const result = await room.declareGuess(target, wordInput);
    setSubmitting(false);
    if (!result.ok) {
      setSheetError(result.error);
      triggerFailureHaptic();
      return;
    }
    closeGuess();
  };

  const place = async (delta: 1 | -1) => {
    setPlacing(true);
    const result = await room.placeWord(delta);
    setPlacing(false);
    // Pas de vibration en cas de succès : elle pourrait trahir le placement.
    if (!result.ok) {
      setPlaceError(result.error);
      triggerFailureHaptic();
      return;
    }
    setPlaceError(null);
  };

  const opponentDetails = Object.fromEntries(
    opponents.map((player) => {
      const caughtBy = round.caughtBy[player.id];
      const status = caughtBy ? `🚨 Grillé par ${room.playerName(caughtBy)}` : '🤐 Pas encore grillé';
      return [player.id, `${status} · ${round.guessErrorsLeft[player.id] ?? 0} erreur(s) restante(s)`];
    }),
  );

  return (
    <View style={uiStyles.flex}>
      <Screen
        footer={
          isParticipant ? (
            <AppButton
              label={isDuel ? "Je l'ai grillé !" : "J'en ai grillé un !"}
              icon="🚨"
              variant="vip"
              size="lg"
              disabled={myErrorsLeft <= 0 || guessTargets.length === 0}
              onPress={openGuess}
              testID="game-guess"
            />
          ) : undefined
        }
      >
        <View style={styles.topRow}>
          <View style={styles.roundPill}>
            <DisplayText size={14} color={colors.textDark}>
              {`Manche ${round.roundNumber} · ${MODE_LABELS[isDuel ? 'duel_1v1' : 'group_rotation'].title}`}
            </DisplayText>
          </View>
          <RoundButton label="Quitter la partie" glyph="✕" onPress={guard.requestExit} size={40} variant="ghost" />
        </View>

        <Card tone="paper" style={styles.topicCard} testID="game-topic-card">
          <Text style={styles.topicLabel}>SUJET DE DISCUSSION</Text>
          <View style={uiStyles.row}>
            <DisplayText size={24} color={colors.textDark} style={uiStyles.flex} testID="game-topic-title">
              {round.topic.title}
            </DisplayText>
            <Chip label={difficulty.label} color={difficulty.color} />
          </View>
          <Text style={textStyles.darkMuted}>{round.topic.description}</Text>
          <Text style={styles.starter}>🎤 {room.playerName(round.starterId)} lance la conversation</Text>
        </Card>

        <RoundTimer
          remainingMs={remainingMs}
          totalMs={round.endsAt - round.startedAt}
          activePlayers={stillInGame}
          totalPlayers={round.participantIds.length}
        />

        {!room.hostOnline ? <Banner tone="warning" message="Connexion à l'hôte perdue : en attente de son retour…" /> : null}
        {room.status === 'reconnecting' ? <Banner tone="warning" message="Reconnexion en cours…" /> : null}
        {feedback && feedbackKey !== dismissedFeedback ? (
          <Banner
            tone={feedbackMessage(feedback, room.playerName(feedback.targetId)).tone}
            message={feedbackMessage(feedback, room.playerName(feedback.targetId)).text}
            actionLabel="OK"
            onAction={() => setDismissedFeedback(feedbackKey)}
            testID="game-guess-feedback"
          />
        ) : null}
        {placeError ? (
          <Banner tone="danger" message={placeError} actionLabel="OK" onAction={() => setPlaceError(null)} />
        ) : null}

        {isParticipant ? (
          <MissionCard
            word={room.myWord}
            goal={round.goal}
            mission={room.myMission}
            caughtByName={myCaughtBy ? room.playerName(myCaughtBy) : null}
            busy={placing}
            onPlace={(delta) => void place(delta)}
          />
        ) : (
          <Card>
            <View style={uiStyles.row}>
              <Mascot size={70} mood="suspicious" />
              <View style={uiStyles.flex}>
                <DisplayText size={18}>Manche en cours</DisplayText>
                <Text style={textStyles.muted}>
                  Tu as rejoint pendant la manche : tu joueras à la suivante. Écoute bien et repère les mots qui reviennent !
                </Text>
              </View>
            </View>
          </Card>
        )}

        <Card>
          <SectionTitle title={isDuel ? 'Ton adversaire' : 'Tes adversaires'} />
          <PlayerList players={opponents} selfId={room.selfId} details={opponentDetails} />
          {isParticipant ? (
            <Text style={textStyles.muted}>
              Erreurs autorisées pour « Je l'ai grillé ! » : {myErrorsLeft}/{GAME_RULES.guessErrorsPerRound}
            </Text>
          ) : null}
        </Card>

        {room.isHost ? (
          <AppButton
            label="Terminer la manche maintenant"
            variant="ghost"
            size="sm"
            onPress={() => setConfirmEnd(true)}
            testID="game-host-end"
          />
        ) : null}
      </Screen>

      {isFocused ? <NoticeToast notices={room.notices} onDismiss={room.dismissNotice} /> : null}

      <Sheet visible={guessOpen} title="Je l'ai grillé !" onClose={closeGuess} testID="sheet-guess">
        <Text style={textStyles.muted}>
          Un mot du sujet revient un peu trop souvent dans la bouche de {targetName} ? Tape-le. Juste : +
          {GAME_RULES.pointsCatch} points et sa mission échoue. Erreurs restantes : {myErrorsLeft}.
        </Text>
        {guessTargets.length > 1 ? (
          <View style={styles.targetPicker}>
            <Text style={textStyles.label}>QUI ?</Text>
            <View style={uiStyles.wrapRow}>
              {guessTargets.map((player) => (
                <Chip
                  key={player.id}
                  label={player.nickname}
                  selected={player.id === effectiveTargetId}
                  onPress={() => setTargetId(player.id)}
                />
              ))}
            </View>
          </View>
        ) : null}
        <TextField
          label="Son mot à placer"
          value={wordInput}
          onChangeText={(value) => {
            setWordInput(value);
            setSheetError(null);
          }}
          placeholder="Ex. valise"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => void submitGuess()}
          error={sheetError}
          testID="guess-input"
        />
        <AppButton
          label="Valider"
          variant="vip"
          loading={submitting}
          disabled={wordInput.trim().length === 0 || !effectiveTargetId}
          onPress={() => void submitGuess()}
          testID="guess-submit"
        />
      </Sheet>

      <ConfirmDialog
        visible={confirmEnd}
        title="Terminer la manche ?"
        message="La manche s’arrête maintenant : les missions sont comptées telles quelles."
        confirmLabel="Terminer"
        tone="warning"
        onCancel={() => setConfirmEnd(false)}
        onConfirm={() => {
          setConfirmEnd(false);
          room.endRoundNow();
        }}
        testID="game-confirm-end"
      />
      <ConfirmDialog
        visible={guard.confirmVisible}
        title={room.isHost ? 'Fermer le salon ?' : 'Quitter la partie ?'}
        message={
          room.isHost
            ? 'Tu es l’hôte : quitter ferme le salon pour tout le monde.'
            : 'Tu quittes le salon en pleine manche. Tes adversaires continueront sans toi.'
        }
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
  center: { alignItems: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roundPill: {
    backgroundColor: colors.cream,
    borderWidth: 2.5,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
  },
  topicCard: { transform: [{ rotate: '-1deg' }] },
  topicLabel: { ...textStyles.label, color: colors.textDarkMuted },
  starter: { ...textStyles.small, color: colors.purple },
  targetPicker: {
    gap: spacing.xs,
    backgroundColor: colors.panelRaised,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: stroke.border,
    borderColor: colors.ink,
  },
});
