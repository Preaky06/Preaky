import { useIsFocused } from '@react-navigation/native';
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EscalationTimerBar } from '../components/EscalationTimerBar';
import { ForbiddenWordCard } from '../components/ForbiddenWordCard';
import { NoticeToast } from '../components/NoticeToast';
import { PlayerList } from '../components/PlayerList';
import {
  AppButton,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  LoadingView,
  Screen,
  Sheet,
  TextField,
  uiStyles,
} from '../components/ui';
import { GAME_RULES, MODE_LABELS } from '../constants/game';
import { colors, difficultyMeta, fontSize, radius, spacing } from '../constants/theme';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useNow } from '../hooks/useNow';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { wordsMatch } from '../logic/gameRules';
import { triggerFailureHaptic, triggerTickWarningHaptic } from '../services/hapticsService';
import type { ActionResult, GuessFeedback } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

type ActionSheet = 'guess' | 'accuse' | 'self';

function feedbackMessage(feedback: GuessFeedback, targetName: string): { tone: 'success' | 'danger' | 'info'; text: string } {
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
  const effectiveTargetId = targetId && opponents.some((p) => p.id === targetId) ? targetId : (opponents[0]?.id ?? null);
  const orderedWords = useMemo(() => [...myWords].sort((a, b) => b.index - a.index), [myWords]);

  if (room.status === 'closed' || room.status === 'error' || room.status === 'idle') {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <Banner tone="danger" message={room.closedReason ?? room.error ?? 'Tu as quitté le salon.'} />
        <AppButton label="Retour à l'accueil" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }

  if (!round) {
    return <LoadingView label="Synchronisation de la manche…" />;
  }

  const myErrorsLeft = room.selfId ? (round.guessErrorsLeft[room.selfId] ?? 0) : 0;
  const pending = round.pendingAccusation;
  const feedback = room.currentFeedback;
  const feedbackKey = feedback ? `${feedback.roundId}:${feedback.word}:${feedback.errorsLeft}:${feedback.outcome}` : null;
  const isDuel = round.participantIds.length === 2;
  const opponentLabel = isDuel ? (opponents[0]?.nickname ?? 'ton adversaire') : 'un adversaire';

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
    opponents.map((player) => [
      player.id,
      `${round.revealedCount} mot(s) actif(s) · ${round.foundCounts[player.id] ?? 0} percé(s) · ${
        round.guessErrorsLeft[player.id] ?? 0
      } erreur(s) restante(s)`,
    ]),
  );

  const targetPicker =
    opponents.length > 1 ? (
      <View style={styles.targetPicker}>
        <Text style={styles.pickerLabel}>Qui ?</Text>
        <View style={uiStyles.wrapRow}>
          {opponents.map((player) => (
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

  return (
    <View style={uiStyles.flex}>
      <Screen
        edges={['top', 'bottom', 'left', 'right']}
        footer={
          isParticipant ? (
            <>
              <AppButton
                label={isDuel ? "J'ai deviné son mot !" : "J'ai deviné un mot !"}
                icon="🔍"
                variant="vip"
                disabled={myErrorsLeft <= 0 || opponents.length === 0}
                onPress={() => openSheet('guess')}
                testID="game-guess"
              />
              <View style={uiStyles.row}>
                <AppButton
                  label={isDuel ? "Il/Elle l'a dit !" : "Quelqu'un l'a dit !"}
                  icon="⚖️"
                  variant="warning"
                  style={uiStyles.flex}
                  disabled={pending !== null || opponents.length === 0}
                  onPress={() => openSheet('accuse')}
                  testID="game-accuse"
                />
                <AppButton
                  label="J'ai dit un mot…"
                  icon="💥"
                  variant="danger"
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
          <Text style={styles.roundLabel}>
            Manche {round.roundNumber} · {MODE_LABELS[isDuel ? 'duel_1v1' : 'group_rotation'].title}
          </Text>
          <AppButton label="Quitter" size="sm" variant="ghost" onPress={guard.requestExit} />
        </View>

        <Card tone="primary">
          <View style={uiStyles.row}>
            <Text style={styles.topicTitle} testID="game-topic-title">
              {round.topic.title}
            </Text>
            <Chip
              label={difficultyMeta[round.topic.difficulty].label}
              color={difficultyMeta[round.topic.difficulty].color}
            />
          </View>
          <Text style={uiStyles.muted}>{round.topic.description}</Text>
          <Text style={styles.starter}>🎤 {room.playerName(round.starterId)} lance la conversation</Text>
        </Card>

        <EscalationTimerBar
          elapsedMs={Math.max(0, hostNow - round.startedAt)}
          msUntilNextWord={msUntilNextWord}
          intervalMs={round.intervalSec * 1000}
          activeWords={round.revealedCount}
          maxWords={round.maxWords}
          suddenDeathRemainingMs={suddenDeathRemainingMs}
        />

        {!room.hostOnline ? (
          <Banner tone="warning" message="Connexion à l'hôte perdue : en attente de son retour…" />
        ) : null}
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
            tone={feedbackMessage(feedback, room.playerName(feedback.targetId)).tone}
            message={feedbackMessage(feedback, room.playerName(feedback.targetId)).text}
            actionLabel="OK"
            onAction={() => setDismissedFeedback(feedbackKey)}
            testID="game-guess-feedback"
          />
        ) : null}

        {isParticipant ? (
          <View style={styles.words}>
            <Text style={styles.sectionLabel}>
              🤫 Tes mots interdits ({myWords.length}/{round.maxWords}) — personne d'autre ne les voit
            </Text>
            {orderedWords.length === 0 ? (
              <Text style={uiStyles.muted}>Réception de tes mots…</Text>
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
            <Text style={styles.sectionLabel}>👀 Manche en cours</Text>
            <Text style={uiStyles.muted}>
              Tu as rejoint pendant la manche : tu joueras à la suivante. Écoute bien, et repère les mots évités !
            </Text>
          </Card>
        )}

        <Card>
          <Text style={styles.sectionLabel}>{isDuel ? 'Ton adversaire' : 'Tes adversaires'}</Text>
          <PlayerList players={opponents} selfId={room.selfId} details={opponentDetails} />
          {isParticipant ? (
            <Text style={uiStyles.muted}>
              Tes erreurs autorisées pour « J'ai deviné son mot ! » : {myErrorsLeft}/{GAME_RULES.guessErrorsPerRound}
            </Text>
          ) : null}
        </Card>

        {room.isHost ? (
          <AppButton
            label="Terminer la manche (égalité)"
            variant="ghost"
            size="sm"
            onPress={() => setConfirmEnd(true)}
            testID="game-host-end"
          />
        ) : null}
      </Screen>

      {isFocused ? <NoticeToast notices={room.notices} onDismiss={room.dismissNotice} /> : null}

      <Sheet visible={sheet === 'guess'} title="🔍 J'ai deviné son mot !" onClose={closeSheet} testID="sheet-guess">
        <Text style={uiStyles.muted}>
          Tape un mot que {targetName} évite et qui est déjà affiché sur son écran. Bonne réponse : +1 point. Erreurs
          restantes : {myErrorsLeft}.
        </Text>
        {targetPicker}
        <TextField
          label="Son mot interdit"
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
          error={sheetError}
          testID="guess-input"
        />
        <AppButton
          label="Valider ma devinette"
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

      <Sheet visible={sheet === 'accuse'} title="⚖️ Accuser d'un mot interdit" onClose={closeSheet} testID="sheet-accuse">
        <Text style={uiStyles.muted}>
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

      <Sheet visible={sheet === 'self'} title="💥 J'ai dit un mot interdit" onClose={closeSheet} testID="sheet-self">
        {!confirmStep ? (
          <>
            <Text style={uiStyles.muted}>Lequel as-tu prononcé ? (facultatif)</Text>
            <View style={uiStyles.wrapRow}>
              {myWords.map((entry) => (
                <Chip
                  key={entry.index}
                  label={entry.word}
                  selected={selectedWord === entry.word}
                  onPress={() => setSelectedWord(selectedWord === entry.word ? null : entry.word)}
                  testID={`self-word-${entry.index}`}
                />
              ))}
            </View>
            <AppButton
              label="Continuer"
              variant="danger"
              onPress={() => setConfirmStep(true)}
              testID="self-continue"
            />
          </>
        ) : (
          <>
            <Text style={styles.confirmText}>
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
            <AppButton label="Non, fausse alerte" variant="ghost" onPress={() => setConfirmStep(false)} />
          </>
        )}
      </Sheet>

      <Sheet
        visible={accusation !== null}
        title="⚖️ Tu es accusé(e) !"
        onClose={() => undefined}
        dismissable={false}
        testID="sheet-accused"
      >
        {accusation ? (
          <>
            <Text style={styles.confirmText}>
              {room.playerName(accusation.accusation.accuserId)} affirme que tu as prononcé un mot interdit
              {accusation.claimedWord ? ` : « ${accusation.claimedWord} »` : ''}.
            </Text>
            <Text style={uiStyles.muted}>
              Réponds honnêtement — tout le monde a entendu ! (
              {Math.max(0, Math.ceil((accusation.accusation.expiresAt - hostNow) / 1000))} s)
            </Text>
            {!confirmStep ? (
              <>
                <View style={uiStyles.wrapRow}>
                  {myWords.map((entry) => (
                    <Chip
                      key={entry.index}
                      label={entry.word}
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
                  label="Je conteste"
                  variant="secondary"
                  loading={submitting}
                  onPress={() => void submit(() => room.respondToAccusation(false, null))}
                  testID="accused-contest"
                />
              </>
            ) : (
              <>
                <Text style={styles.confirmText}>Confirmer ta défaite ? La manche s'arrête immédiatement.</Text>
                {sheetError ? <Text style={styles.error}>{sheetError}</Text> : null}
                <AppButton
                  label="Oui, je perds la manche"
                  variant="danger"
                  loading={submitting}
                  onPress={() => void submit(() => room.respondToAccusation(true, selectedWord))}
                  testID="accused-confirm"
                />
                <AppButton label="Retour" variant="ghost" onPress={() => setConfirmStep(false)} />
              </>
            )}
          </>
        ) : null}
      </Sheet>

      <ConfirmDialog
        visible={confirmEnd}
        title="Terminer la manche ?"
        message="La manche s'arrête sans perdant. Les points d'observation déjà gagnés sont conservés."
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roundLabel: { color: colors.textMuted, fontSize: fontSize.small, fontWeight: '800', letterSpacing: 0.5 },
  topicTitle: { color: colors.text, fontSize: fontSize.title, fontWeight: '900', flex: 1 },
  starter: { color: colors.info, fontSize: fontSize.small, fontWeight: '700' },
  words: { gap: spacing.sm },
  sectionLabel: { color: colors.text, fontSize: fontSize.body, fontWeight: '800' },
  targetPicker: { gap: spacing.xs, backgroundColor: colors.surfaceRaised, padding: spacing.md, borderRadius: radius.md },
  pickerLabel: { color: colors.textMuted, fontSize: fontSize.small, fontWeight: '700' },
  confirmText: { color: colors.text, fontSize: fontSize.body, fontWeight: '700', lineHeight: 22 },
  error: { color: colors.danger, fontSize: fontSize.small, fontWeight: '700' },
});
