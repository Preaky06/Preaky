import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, stroke } from '../constants/theme';
import { isMissionSuccess, requiredPlacements } from '../logic/gameRules';
import type { PlacerGoal, PlacerMission } from '../types/game';
import { Mascot } from './Mascot';
import { DisplayText } from './typography';
import { AppButton, RoundButton } from './ui';

interface MissionCardProps {
  word: string | null;
  goal: PlacerGoal;
  mission: PlacerMission | null;
  caughtByName: string | null;
  busy: boolean;
  onPlace: (delta: 1 | -1) => void;
}

/** Carte secrète du joueur : son mot surligné, l'objectif et le compteur de placements. */
export function MissionCard({ word, goal, mission, caughtByName, busy, onPlace }: MissionCardProps): ReactElement {
  const count = mission?.count ?? 0;
  const caught = mission?.caughtBy != null;
  const required = requiredPlacements(goal);
  const reached = mission !== null && isMissionSuccess(goal, mission);
  const compactPips = required > 6;

  return (
    <View style={[styles.card, caught && styles.cardCaught]} testID="mission-card">
      <View style={styles.headerRow}>
        <Text style={styles.label}>TON MOT À PLACER</Text>
        <Text style={styles.secret}>🤫 Toi seul le vois</Text>
      </View>

      <View style={styles.wordPlate}>
        <DisplayText size={word && word.length > 11 ? 30 : 38} color={colors.textDark} align="center" testID="mission-word">
          {word ?? '…'}
        </DisplayText>
      </View>

      <Text style={styles.goal}>
        {goal.kind === 'max'
          ? `Place-le le plus de fois possible (${required} minimum), sans te faire griller.`
          : `Place-le ${goal.times} fois dans la conversation, sans te faire griller.`}
      </Text>

      {caught ? (
        <View style={styles.caughtRow} testID="mission-caught">
          <Mascot size={72} mood="shocked" accessory="sweat" />
          <View style={styles.flex}>
            <DisplayText size={24} color={colors.dangerShade}>
              Grillé !
            </DisplayText>
            <Text style={styles.caughtText}>
              {caughtByName ?? 'Quelqu’un'} a deviné ton mot après {count} placement{count > 1 ? 's' : ''}. Tu peux encore
              griller les autres.
            </Text>
          </View>
        </View>
      ) : (
        <>
          <View
            style={[styles.pips, compactPips && styles.pipsCompact]}
            accessibilityLabel={`${Math.min(count, required)} placements sur ${required} exigés`}
          >
            {Array.from({ length: required }, (_, index) => (
              <View key={index} style={[styles.pip, compactPips && styles.pipCompact, index < count && styles.pipDone]}>
                {index < count ? <Text style={styles.pipCheck}>✓</Text> : null}
              </View>
            ))}
          </View>
          <View style={styles.counterRow}>
            <RoundButton
              label="Retirer un placement"
              glyph="−"
              variant="secondary"
              size={46}
              onPress={() => onPlace(-1)}
              testID="mission-minus"
            />
            <View style={styles.countBox} accessibilityLabel={`${count} placements`}>
              <DisplayText size={34} color={colors.textDark} align="center" testID="mission-count">
                {goal.kind === 'quota' ? `${count}/${goal.times}` : String(count)}
              </DisplayText>
            </View>
            <AppButton
              label="Je l'ai placé !"
              variant="success"
              size="md"
              loading={busy}
              onPress={() => onPlace(1)}
              style={styles.flex}
              testID="mission-plus"
            />
          </View>
          <Text style={styles.hint}>
            {reached
              ? goal.kind === 'max'
                ? '🎯 Minimum atteint ! Chaque placement de plus rapporte 1 point, si tu restes discret.'
                : '🎯 Objectif atteint ! Reste discret jusqu’à la fin du chrono.'
              : 'Touche « Je l’ai placé ! » à chaque fois que tu le dis à voix haute. Discrètement.'}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderBottomWidth: 8,
    borderColor: colors.ink,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardCaught: { backgroundColor: '#FFE3EF' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  label: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 0.6, color: colors.textDarkMuted, paddingTop: 2 },
  secret: { fontFamily: fonts.bodyBlack, fontSize: 12, color: colors.textDarkMuted },
  wordPlate: {
    alignSelf: 'center',
    backgroundColor: colors.primary,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs,
    transform: [{ rotate: '-2deg' }],
  },
  goal: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.textDark, textAlign: 'center' },
  pips: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  pipsCompact: { gap: 4 },
  pip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: stroke.border,
    borderColor: colors.ink,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipCompact: { width: 22, height: 22, borderRadius: 11, borderWidth: 2.5 },
  pipDone: { backgroundColor: colors.green },
  pipCheck: { fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.ink },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  countBox: { minWidth: 76, alignItems: 'center' },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.textDarkMuted, textAlign: 'center' },
  caughtRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  caughtText: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.textDark },
});
