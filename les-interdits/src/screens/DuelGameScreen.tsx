import { useIsFocused } from '@react-navigation/native';
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EscalationTimerBar } from '../components/EscalationTimerBar';
import { ForbiddenWordCard } from '../components/ForbiddenWordCard';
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
import { wordsMatch } from '../logic/gameRules';
import { triggerFailureHaptic, triggerTickWarningHaptic } from '../services/hapticsService';
import type { ActionResult, GameVariant, GuessFeedback } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

type ActionSheet = 'guess' | 'accuse' | 'self';

function feedbackMessage(
  feedback: GuessFeedback,
  targetName: string,
  variant: GameVariant,
): { tone: 'success' | 'danger' | 'info'; text: string } {
  if (variant === 'mot_a_placer') {
    switch (feedback.outcome) {
      case 'correct':
        return {
          tone: 'success',
          text: `🚨 Grillé ! ${targetName} devait placer « ${feedback.word} ». +${GAME_RULES.pointsPlacerCatch} points.`,
        };
      case 'already_found':
        return { tone: 'info', text: `${targetName} était déjà grillé(e). Concentre-toi sur les autres !` };
      case 'wrong':
        return {
          tone: 'danger',
          text: `❌ Raté : « ${feedback.word} » n'est pas le mot de ${targetName}. Erreurs restantes : ${feedback.errorsLeft}.`,
        };
    }
  }
  switch (feedback.outcome) {
    case 'correct':
      return { tone: 'success', text: `✅ Bien vu ! « ${feedback.word} » est un mot interdit de ${targetName}. +1 point.` };
    case 'already_found':
      return { tone: 'info', text: `Tu avais déjà percé « ${feedback.word} ». Cherche un autre mot !` };
    case 'wrong':
      return {
        tone: 'danger',
        text: `❌ « ${feedback.word} » n'est pas dans la liste affichée de ${targetName}. Erreurs restantes : ${feedback.errorsLeft}.`,
      };
  }
}

export function DuelGameScreen({ navigation }: RootStackScreenProps<'DuelGame'>): ReactElement {
  const room = useLesInterditsRoom();
  const isFocused = useIsFocused();
  const now = useNow(200, isFocused);
  const guard = useRoomExitGuard(room.isActive);
  const [sheet, setSheet] = useState<ActionSheet | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [wordInput, setWordInput] = useState('');
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);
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

  const msUntilNextWord = round?.nextWordAt != null ? Math.max(0, round.nextWordAt - hostNow) : null;
  const suddenDeathRemainingMs = round ? Math.max(0, round.endsAt - hostNow) : 0;
  const secondsLeft = Math.ceil((msUntilNextWord ?? suddenDeathRemainingMs) / 1000);
  const isParticipant = room.isParticipant;
  useEffect(() => {
    if (!isParticipant || !isFocused) return;
    if (secondsLeft >= 1 && secondsLeft <= GAME_RULES.tickWarningSeconds) triggerTickWarningHaptic(secondsLeft);
  }, [secondsLeft, isParticipant, isFocused]);

  const accusationId = room.activeAccusation?.accusation.id ?? null;
  const claimedWord = room.activeAccusation?.claimedWord ?? null;
  const myWords = room.myWords;
  const handledAccusationId = useRef<string | null>(null);
  useEffect(() => {
    if (!accusationId || handledAccusationId.current === accusationId) return;
    handledAccusationId.current = accusationId;
    setSheet(null);
    setConfirmStep(false);
    const match = claimedWord ? myWords.find((entry) => wordsMatch(claimedWord, entry.word)) : undefined;
    setSelectedWord(match?.word ?? null);
  }, [accusationId, claimedWord, myWords]);

  const opponents = room.opponents;
  const orderedWords = useMemo(() => [...myWords].sort((a, b) => b.index - a.index), [myWords]);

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

  const myErrorsLeft = room.selfId ? (round.guessErrorsLeft[room.selfId] ?? 0) : 0;
  const pending = round.pendingAccusation;
  const feedback = room.currentFeedback;
  const feedbackKey = feedback ? `${feedback.roundId}:${feedback.word}:${feedback.errorsLeft}:${feedback.outcome}` : null;
  const isDuel = round.participantIds.length === 2;
  const opponentLabel = isDuel ? (opponents[0]?.nickname ?? 'ton adversaire') : 'un adversaire';
  const placer = round.variant === 'mot_a_placer' ? round.placer : null;
  // En mode « Mot à placer », on ne peut griller que les joueurs encore en jeu.
  const guessTargets = placer ? opponents.filter((player) => !placer.caughtBy[player.id]) : opponents;
  const effectiveTargetId =
    targetId && guessTargets.some((p) => p.id === targetId) ? targetId : (guessTargets[0]?.id ?? null);
  const stillInGame = placer ? round.participantIds.filter((id) => !placer.caughtBy[id]).length : 0;
  const myCaughtBy = room.myMission?.caughtBy ?? null;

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

  const openSheet = (kind: ActionSheet) => {
    setSheet(kind);
    setWordInput('');
    setSelectedWord(null);
    setConfirmStep(false);
    setSheetError(null);
  };

  const closeSheet = () => {
    setSheet(null);
    setConfirmStep(false);
    setSheetError(null);
  };

  const submit = async (task: () => Promise<ActionResult>) => {
    setSubmitting(true);
    setSheetError(null);
    const result = await task();
    setSubmitting(false);
    if (!result.ok) {
      setSheetError(result.error);
      triggerFailureHaptic();
      return;
    }
    closeSheet();
  };

  const opponentDetails = Object.fromEntries(
    opponents.map((player) => {
      const caughtBy = placer?.caughtBy[player.id];
      const errors = `${round.guessErrorsLeft[player.id] ?? 0} erreur(s) restante(s)`;
      const detail = placer
        ? `${caughtBy ? `🚨 Grillé par ${room.playerName(caughtBy)}` : '🤐 Pas encore grillé'} · ${errors}`
        : `${round.revealedCount} mot(s) actif(s) · ${round.foundCounts[player.id] ?? 0} percé(s) · ${errors}`;
      return [player.id, detail];
    }),
  );

  const targetPicker =
    guessTargets.length > 1 ? (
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
    ) : null;

  const targetName = effectiveTargetId ? room.playerName(effectiveTargetId) : opponentLabel;
  const accusation = room.activeAccusation;
  const difficulty = difficultyMeta[round.topic.difficulty];

  return (
    <View style={uiStyles.flex}>
      <Screen
        footer={
          isParticipant && placer ? (
            <AppButton
              label={isDuel ? "Je l'ai grillé !" : "J'en ai grillé un !"}
              icon="🚨"
              variant="vip"
              size="lg"
              disabled={myErrorsLeft <= 0 || guessTargets.length === 0}
              onPress={() => openSheet('guess')}
              testID="game-guess"
            />
          ) : isParticipant ? (
            <>
              <AppButton
                label={isDuel ? "J'ai deviné son mot !" : "J'ai deviné un mot !"}
                variant="vip"
                disabled={myErrorsLeft <= 0 || opponents.length === 0}
                onPress={() => openSheet('guess')}
                testID="game-guess"
              />
              <View style={uiStyles.row}>
                <AppButton
                  label={isDuel ? "Il l'a dit !" : "Quelqu'un l'a dit !"}
                  variant="warning"
                  size="sm"
                  style={uiStyles.flex}
                  disabled={pending !== null || opponents.length === 0}
                  onPress={() => openSheet('accuse')}
                  testID="game-accuse"
                />
                <AppButton
                  label="J'ai craqué…"
                  variant="danger"
                  size="sm"
                  style={uiStyles.flex}
                  onPress={() => openSheet('self')}
                  testID="game-self-report"
                />
              </View>
            </>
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

        <Card tone="paper" style={styles.topicCard}>
          <View style={uiStyles.row}>
            <DisplayText size={24} color={colors.textDark} style={uiStyles.flex} testID="game-topic-title">
              {round.topic.title}
            </DisplayText>
            <Chip label={difficulty.label} color={difficulty.color} />
          </View>
          <Text style={textStyles.darkMuted}>{round.topic.description}</Text>
          <Text style={styles.starter}>🎤 {room.playerName(round.starterId)} lance la conversation</Text>
        </Card>

        {placer ? (
          <RoundTimer
            remainingMs={suddenDeathRemainingMs}
            totalMs={round.endsAt - round.startedAt}
            activePlayers={stillInGame}
            totalPlayers={round.participantIds.length}
          />
        ) : (
          <EscalationTimerBar
            elapsedMs={Math.max(0, hostNow - round.startedAt)}
            msUntilNextWord={msUntilNextWord}
            intervalMs={round.intervalSec * 1000}
            activeWords={round.revealedCount}
            maxWords={round.maxWords}
            suddenDeathRemainingMs={suddenDeathRemainingMs}
          />
        )}

        {!room.hostOnline ? <Banner tone="warning" message="Connexion à l'hôte perdue : en attente de son retour…" /> : null}
        {room.status === 'reconnecting' ? <Banner tone="warning" message="Reconnexion en cours…" /> : null}
        {pending && pending.targetId !== room.selfId ? (
          <Banner
            tone="warning"
            message={`⚖️ ${room.playerName(pending.accuserId)} accuse ${room.playerName(pending.targetId)} : en attente de sa réponse (${Math.max(
              0,
              Math.ceil((pending.expiresAt - hostNow) / 1000),
            )} s).`}
          />
        ) : null}
        {feedback && feedbackKey !== dismissedFeedback ? (
          <Banner
            tone={feedbackMessage(feedback, room.playerName(feedback.targetId), round.variant).tone}
            message={feedbackMessage(feedback, room.playerName(feedback.targetId), round.variant).text}
            actionLabel="OK"
            onAction={() => setDismissedFeedback(feedbackKey)}
            testID="game-guess-feedback"
          />
        ) : null}

        {placeError ? (
          <Banner tone="danger" message={placeError} actionLabel="OK" onAction={() => setPlaceError(null)} />
        ) : null}

        {isParticipant && placer ? (
          <MissionCard
            word={myWords[0]?.word ?? null}
            goal={placer.goal}
            mission={room.myMission}
            caughtByName={myCaughtBy ? room.playerName(myCaughtBy) : null}
            busy={placing}
            onPlace={(delta) => void place(delta)}
          />
        ) : isParticipant ? (
          <View style={styles.words}>
            <SectionTitle
              title={`Tes mots interdits ${myWords.length}/${round.maxWords}`}
              subtitle="🤫 Personne d'autre ne les voit"
            />
            {orderedWords.length === 0 ? (
              <Text style={textStyles.muted}>Réception de tes mots…</Text>
            ) : (
              orderedWords.map((entry) => (
                <ForbiddenWordCard
                  key={`${round.roundId}-${entry.index}`}
                  word={entry.word}
                  index={entry.index}
                  isNew={hostNow - entry.revealedAt < GAME_RULES.newWordHighlightMs}
                  foundByNames={entry.foundBy.map((id) => room.playerName(id))}
                  testID={`forbidden-word-${entry.index}`}
                />
              ))
            )}
          </View>
        ) : (
          <Card>
            <View style={uiStyles.row}>
              <Mascot size={70} mood="suspicious" />
              <View style={uiStyles.flex}>
                <DisplayText size={18}>Manche en cours</DisplayText>
                <Text style={textStyles.muted}>
                  {placer
                    ? 'Tu as rejoint pendant la manche : tu joueras à la suivante. Écoute bien et repère les mots glissés !'
                    : 'Tu as rejoint pendant la manche : tu joueras à la suivante. Écoute bien et repère les mots évités !'}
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
              Erreurs autorisées pour « {placer ? "Je l'ai grillé !" : "J'ai deviné son mot !"} » : {myErrorsLeft}/
              {GAME_RULES.guessErrorsPerRound}
            </Text>
          ) : null}
        </Card>

        {room.isHost ? (
          <AppButton
            label={placer ? 'Terminer la manche maintenant' : 'Terminer la manche (égalité)'}
            variant="ghost"
            size="sm"
            onPress={() => setConfirmEnd(true)}
            testID="game-host-end"
          />
        ) : null}
      </Screen>

      {isFocused ? <NoticeToast notices={room.notices} onDismiss={room.dismissNotice} /> : null}

      <Sheet
        visible={sheet === 'guess'}
        title={placer ? "Je l'ai grillé !" : "J'ai deviné son mot !"}
        onClose={closeSheet}
        testID="sheet-guess"
      >
        <Text style={textStyles.muted}>
          {placer
            ? `Tu as repéré le mot que ${targetName} essaie de caser ? Tape-le. Juste : +${GAME_RULES.pointsPlacerCatch} points et ${targetName} est grillé(e). Erreurs restantes : ${myErrorsLeft}.`
            : `Tape un mot que ${targetName} évite et qui est déjà affiché sur son écran. Bonne réponse : +1 point. Erreurs restantes : ${myErrorsLeft}.`}
        </Text>
        {targetPicker}
        <TextField
          label={placer ? 'Son mot à placer' : 'Son mot interdit'}
          value={wordInput}
          onChangeText={(value) => {
            setWordInput(value);
            setSheetError(null);
          }}
          placeholder={placer ? 'Ex. girafe' : 'Ex. valise'}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="done"
          error={sheetError}
          testID="guess-input"
        />
        <AppButton
          label="Valider"
          variant="vip"
          loading={submitting}
          disabled={wordInput.trim().length === 0 || !effectiveTargetId}
          onPress={() => {
            const target = effectiveTargetId;
            if (!target) return;
            void submit(() => room.declareGuess(target, wordInput));
          }}
          testID="guess-submit"
        />
      </Sheet>

      <Sheet visible={sheet === 'accuse'} title="Accuser !" onClose={closeSheet} testID="sheet-accuse">
        <Text style={textStyles.muted}>
          Tu as entendu {targetName} prononcer un mot interdit ? Il ou elle devra confirmer (et perdre la manche) ou
          contester devant tout le monde.
        </Text>
        {targetPicker}
        <TextField
          label="Mot entendu (facultatif)"
          value={wordInput}
          onChangeText={(value) => {
            setWordInput(value);
            setSheetError(null);
          }}
          placeholder="Ex. avion"
          autoCapitalize="none"
          autoCorrect={false}
          error={sheetError}
          testID="accuse-input"
        />
        <AppButton
          label="Accuser"
          variant="warning"
          loading={submitting}
          disabled={!effectiveTargetId}
          onPress={() => {
            const target = effectiveTargetId;
            if (!target) return;
            const heard = wordInput.trim();
            void submit(() => room.accusePlayer(target, heard.length > 0 ? heard : null));
          }}
          testID="accuse-submit"
        />
      </Sheet>

      <Sheet visible={sheet === 'self'} title="J'ai dit un mot interdit" onClose={closeSheet} testID="sheet-self">
        {!confirmStep ? (
          <>
            <Text style={textStyles.muted}>Lequel as-tu prononcé ? (facultatif)</Text>
            <View style={uiStyles.wrapRow}>
              {myWords.map((entry) => (
                <Chip
                  key={entry.index}
                  label={entry.word}
                  color={colors.danger}
                  selected={selectedWord === entry.word}
                  onPress={() => setSelectedWord(selectedWord === entry.word ? null : entry.word)}
                  testID={`self-word-${entry.index}`}
                />
              ))}
            </View>
            <AppButton label="Continuer" variant="danger" onPress={() => setConfirmStep(true)} testID="self-continue" />
          </>
        ) : (
          <>
            <View style={styles.center}>
              <Mascot size={110} mood="shocked" />
            </View>
            <Text style={[textStyles.bodyStrong, styles.centerText]}>
              Confirmer ta défaite ? La manche s'arrête immédiatement
              {selectedWord ? ` (mot : « ${selectedWord} »)` : ''}.
            </Text>
            {sheetError ? <Text style={styles.error}>{sheetError}</Text> : null}
            <AppButton
              label="Oui, j'ai craqué"
              variant="danger"
              loading={submitting}
              onPress={() => void submit(() => room.reportForbiddenWord(selectedWord))}
              testID="self-confirm"
            />
            <AppButton label="Non, fausse alerte" variant="ghost" size="sm" onPress={() => setConfirmStep(false)} />
          </>
        )}
      </Sheet>

      <Sheet
        visible={accusation !== null}
        title="Tu es accusé(e) !"
        onClose={() => undefined}
        dismissable={false}
        testID="sheet-accused"
      >
        {accusation ? (
          <>
            <View style={styles.center}>
              <Mascot size={110} mood="shocked" accessory="sweat" />
            </View>
            <Text style={[textStyles.bodyStrong, styles.centerText]}>
              {room.playerName(accusation.accusation.accuserId)} affirme que tu as prononcé un mot interdit
              {accusation.claimedWord ? ` : « ${accusation.claimedWord} »` : ''}.
            </Text>
            <Text style={[textStyles.muted, styles.centerText]}>
              Réponds honnêtement, tout le monde a entendu ! (
              {Math.max(0, Math.ceil((accusation.accusation.expiresAt - hostNow) / 1000))} s)
            </Text>
            {!confirmStep ? (
              <>
                <View style={uiStyles.wrapRow}>
                  {myWords.map((entry) => (
                    <Chip
                      key={entry.index}
                      label={entry.word}
                      color={colors.danger}
                      selected={selectedWord === entry.word}
                      onPress={() => setSelectedWord(selectedWord === entry.word ? null : entry.word)}
                    />
                  ))}
                </View>
                <AppButton
                  label={selectedWord ? `Oui, j'ai dit « ${selectedWord} »` : "Oui, je l'ai dit"}
                  variant="danger"
                  onPress={() => setConfirmStep(true)}
                  testID="accused-accept"
                />
                <AppButton
                  label="Je conteste !"
                  variant="secondary"
                  loading={submitting}
                  onPress={() => void submit(() => room.respondToAccusation(false, null))}
                  testID="accused-contest"
                />
              </>
            ) : (
              <>
                <Text style={[textStyles.bodyStrong, styles.centerText]}>
                  Confirmer ta défaite ? La manche s'arrête immédiatement.
                </Text>
                {sheetError ? <Text style={styles.error}>{sheetError}</Text> : null}
                <AppButton
                  label="Oui, je perds la manche"
                  variant="danger"
                  loading={submitting}
                  onPress={() => void submit(() => room.respondToAccusation(true, selectedWord))}
                  testID="accused-confirm"
                />
                <AppButton label="Retour" variant="ghost" size="sm" onPress={() => setConfirmStep(false)} />
              </>
            )}
          </>
        ) : null}
      </Sheet>

      <ConfirmDialog
        visible={confirmEnd}
        title="Terminer la manche ?"
        message={
          placer
            ? 'La manche s’arrête maintenant : les missions sont comptées telles quelles.'
            : "La manche s'arrête sans perdant. Les points d'observation déjà gagnés sont conservés."
        }
        confirmLabel="Terminer"
        tone="warning"
        onCancel={() => setConfirmEnd(false)}
        onConfirm={() => {
          setConfirmEnd(false);
          room.endRoundAsDraw();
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
  centerText: { textAlign: 'center' },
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
  starter: { ...textStyles.small, color: colors.lavender },
  words: { gap: spacing.md },
  targetPicker: {
    gap: spacing.xs,
    backgroundColor: colors.panelRaised,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: stroke.border,
    borderColor: colors.ink,
  },
  error: { ...textStyles.small, color: colors.danger },
});
