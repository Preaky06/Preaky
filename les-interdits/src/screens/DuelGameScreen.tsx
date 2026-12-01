import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GuessFeed } from '../components/GuessFeed';
import { Mascot } from '../components/Mascot';
import { NoticeToast } from '../components/NoticeToast';
import { PlayerList } from '../components/PlayerList';
import { RoundTimer } from '../components/RoundTimer';
import { SecretWordCard } from '../components/SecretWordCard';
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
import { colors, difficultyMeta, radius, spacing } from '../constants/theme';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { useNow } from '../hooks/useNow';
import { useRoomExitGuard } from '../hooks/useRoomExitGuard';
import { pointsForFoundAt } from '../logic/gameRules';
import { triggerFailureHaptic, triggerTickWarningHaptic } from '../services/hapticsService';
import type { ActionResult } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

export function DuelGameScreen({ navigation }: RootStackScreenProps<'DuelGame'>): ReactElement {
  const room = useLesInterditsRoom();
  const isFocused = useIsFocused();
  const now = useNow(200, isFocused);
  const guard = useRoomExitGuard(room.isActive);
  const [guessInput, setGuessInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [finderSheet, setFinderSheet] = useState(false);
  const [confirmPass, setConfirmPass] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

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

  const isDuel = round.participantIds.length === 2;
  const giverName = room.playerName(round.giverId);
  const guessers = room.players.filter((player) => round.participantIds.includes(player.id) && player.id !== round.giverId);
  const totalMs = round.endsAt - round.startedAt;
  const pointsNow = pointsForFoundAt(hostNow - round.startedAt, totalMs);
  const difficulty = difficultyMeta[round.topic.difficulty];

  const run = async (task: () => Promise<ActionResult>): Promise<boolean> => {
    setBusy(true);
    const result = await task();
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error);
      triggerFailureHaptic();
      return false;
    }
    setActionError(null);
    return true;
  };

  const submitGuess = async () => {
    const word = guessInput.trim();
    if (word.length === 0) return;
    if (await run(() => room.proposeGuess(word))) setGuessInput('');
  };

  const onFound = () => {
    const only = guessers.length === 1 ? guessers[0] : undefined;
    if (only) void run(() => room.confirmFound(only.id));
    else setFinderSheet(true);
  };

  const playerDetails = Object.fromEntries(
    room.players
      .filter((player) => round.participantIds.includes(player.id))
      .map((player) => [player.id, player.id === round.giverId ? '🎤 Fait deviner' : '🔎 Devine']),
  );

  return (
    <View style={uiStyles.flex}>
      <Screen>
        <View style={styles.topRow}>
          <View style={styles.roundPill}>
            <DisplayText size={14} color={colors.textDark}>
              {`Manche ${round.roundNumber} · ${MODE_LABELS[isDuel ? 'duel_1v1' : 'group_rotation'].title}`}
            </DisplayText>
          </View>
          <RoundButton label="Quitter la partie" glyph="✕" onPress={guard.requestExit} size={40} variant="ghost" />
        </View>

        <RoundTimer remainingMs={remainingMs} totalMs={totalMs} caption={`Trouvé maintenant : +${pointsNow} pts`} />

        {!room.hostOnline ? <Banner tone="warning" message="Connexion à l'hôte perdue : en attente de son retour…" /> : null}
        {room.status === 'reconnecting' ? <Banner tone="warning" message="Reconnexion en cours…" /> : null}
        {actionError ? (
          <Banner tone="danger" message={actionError} actionLabel="OK" onAction={() => setActionError(null)} />
        ) : null}

        {room.isGiver ? (
          <SecretWordCard
            word={room.myWord}
            topicTitle={round.topic.title}
            busy={busy}
            onFound={onFound}
            onPass={() => setConfirmPass(true)}
          />
        ) : (
          <Card tone="paper" style={styles.guessCard} testID="guesser-card">
            <Text style={styles.cardLabel}>{isParticipant ? 'À TOI DE DEVINER' : 'MANCHE EN COURS'}</Text>
            <DisplayText size={22} color={colors.textDark} testID="guesser-prompt">
              {`${giverName} fait deviner un mot`}
            </DisplayText>
            <View style={uiStyles.row}>
              <Text style={[textStyles.dark, uiStyles.flex]} testID="game-topic-title">
                Thème : {round.topic.title}
              </Text>
              <Chip label={difficulty.label} color={difficulty.color} />
            </View>
            <Text style={textStyles.darkMuted}>{round.topic.description}</Text>
            {isParticipant ? null : (
              <Text style={textStyles.darkMuted}>Tu as rejoint pendant la manche : tu joueras à la suivante.</Text>
            )}
          </Card>
        )}

        {!room.isGiver && isParticipant ? (
          <Card>
            <TextField
              label="Ta proposition"
              value={guessInput}
              onChangeText={(value) => {
                setGuessInput(value);
                setActionError(null);
              }}
              placeholder="Tape un mot…"
              maxLength={GAME_RULES.maxGuessLength}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={() => void submitGuess()}
              testID="guess-input"
            />
            <AppButton
              label="Proposer"
              variant="primary"
              loading={busy}
              disabled={guessInput.trim().length === 0}
              onPress={() => void submitGuess()}
              testID="guess-submit"
            />
            <Text style={styles.hint}>Tu peux aussi répondre à voix haute : {giverName} validera.</Text>
          </Card>
        ) : null}

        <Card>
          <SectionTitle title="Propositions" subtitle={room.isGiver ? 'Ajuste tes indices en conséquence' : undefined} />
          <GuessFeed guesses={round.guesses} playerName={room.playerName} selfId={room.selfId} />
        </Card>

        <Card>
          <SectionTitle title="Joueurs" />
          <PlayerList
            players={room.players.filter((player) => round.participantIds.includes(player.id))}
            selfId={room.selfId}
            details={playerDetails}
          />
        </Card>

        {room.isHost ? (
          <AppButton
            label="Terminer la manche"
            variant="ghost"
            size="sm"
            onPress={() => setConfirmEnd(true)}
            testID="game-host-end"
          />
        ) : null}
      </Screen>

      {isFocused ? <NoticeToast notices={room.notices} onDismiss={room.dismissNotice} /> : null}

      <Sheet visible={finderSheet} title="Qui a trouvé ?" onClose={() => setFinderSheet(false)} testID="sheet-finder">
        <Text style={textStyles.muted}>Touche le joueur qui a donné la bonne réponse à voix haute.</Text>
        <View style={uiStyles.wrapRow}>
          {guessers.map((player) => (
            <Chip
              key={player.id}
              label={player.nickname}
              onPress={() => {
                setFinderSheet(false);
                void run(() => room.confirmFound(player.id));
              }}
              testID={`finder-${player.id}`}
            />
          ))}
        </View>
      </Sheet>

      <ConfirmDialog
        visible={confirmPass}
        title="Passer ce mot ?"
        message="Personne ne marque de points sur cette manche. À utiliser aussi si tu as dit le mot par erreur."
        confirmLabel="Passer"
        tone="warning"
        onCancel={() => setConfirmPass(false)}
        onConfirm={() => {
          setConfirmPass(false);
          void run(() => room.passWord());
        }}
        testID="giver-confirm-pass"
      />
      <ConfirmDialog
        visible={confirmEnd}
        title="Terminer la manche ?"
        message="La manche s’arrête sans points et le mot est révélé."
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
            : 'Tu quittes le salon en pleine manche. Les autres continueront sans toi.'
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
  guessCard: { transform: [{ rotate: '-1deg' }] },
  cardLabel: { ...textStyles.label, color: colors.textDarkMuted },
  hint: { ...textStyles.small, color: colors.lavender, textAlign: 'center' },
});
