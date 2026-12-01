import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, radius, spacing, panelBackground } from '../constants/theme';
import { DisplayText, textStyles } from './typography';

type Rule = { icon: string; color: string; title: string; text: string };

const PLACER_RULES: Rule[] = [
  {
    icon: '🗣️',
    color: colors.cream,
    title: 'Un sujet, une conversation',
    text: 'Chaque manche démarre sur un sujet. Discutez à voix haute, naturellement, chacun avec son téléphone.',
  },
  {
    icon: '🤫',
    color: colors.primary,
    title: 'Un mot secret à placer',
    text: "Ton écran t'affiche un mot qui n'a rien à voir avec le sujet. Glisse-le dans la conversation, l'air de rien. Chacun a le sien.",
  },
  {
    icon: '🎯',
    color: colors.green,
    title: 'Ta mission',
    text: `Selon le réglage de l'hôte : le placer 2, 3 ou 5 fois (+${GAME_RULES.pointsPlacerMission} pts si mission réussie), ou le plus de fois possible (+${GAME_RULES.pointsPlacerPerPlacement} pt par placement). Touche « Je l'ai placé ! » à chaque fois.`,
  },
  {
    icon: '🚨',
    color: colors.danger,
    title: "Je l'ai grillé !",
    text: `Une phrase sonne bizarre ? Tape le mot que tu soupçonnes. Juste : +${GAME_RULES.pointsPlacerCatch} pts et l'autre est grillé, sa mission rate. ${GAME_RULES.guessErrorsPerRound} erreurs permises par manche.`,
  },
  {
    icon: '⏱',
    color: colors.lavender,
    title: 'Fin de la manche',
    text: 'Au bout du chrono (2, 3 ou 5 min), ou dès que tout le monde est grillé. Les mots de chacun sont alors révélés.',
  },
];

const INTERDITS_RULES: Rule[] = [
  {
    icon: '🚫',
    color: colors.danger,
    title: 'Variante « Interdits »',
    text: `L'inverse : tu dois éviter tes mots secrets. Un nouveau mot s'ajoute toutes les 20, 25 ou 35 s, jusqu'à ${GAME_RULES.maxWordsPerPlayer}, puis ${GAME_RULES.suddenDeathSec} s de mort subite.`,
  },
  {
    icon: '💥',
    color: colors.orange,
    title: 'Le faux pas',
    text: `Tu dis un de tes mots ? Déclare-le. Tu entends un adversaire craquer ? Accuse-le. Le perdant marque 0, les survivants +${GAME_RULES.pointsSurvival}. Deviner un mot de l'autre : +${GAME_RULES.pointsPerWordFound}.`,
  },
];

const COMMON_RULES: Rule[] = [
  {
    icon: '🎟️',
    color: colors.gold,
    title: "Seul l'hôte a besoin du pack",
    text: 'Les packs payants et le Pass Hôte VIP ne concernent que la personne qui crée le salon. Les autres rejoignent gratuitement avec le code ou le QR code.',
  },
];

function RuleRow({ rule }: { rule: Rule }): ReactElement {
  return (
    <View style={styles.rule}>
      <View style={[styles.icon, { backgroundColor: rule.color }]}>
        <Text style={styles.iconText}>{rule.icon}</Text>
      </View>
      <View style={styles.body}>
        <DisplayText size={16}>{rule.title}</DisplayText>
        <Text style={textStyles.muted}>{rule.text}</Text>
      </View>
    </View>
  );
}

export function RulesContent(): ReactElement {
  return (
    <View style={styles.list}>
      <Text style={textStyles.label}>MODE PRINCIPAL · MOT À PLACER</Text>
      {PLACER_RULES.map((rule) => (
        <RuleRow key={rule.title} rule={rule} />
      ))}
      <Text style={[textStyles.label, styles.section]}>AUTRE VARIANTE</Text>
      {INTERDITS_RULES.map((rule) => (
        <RuleRow key={rule.title} rule={rule} />
      ))}
      {COMMON_RULES.map((rule) => (
        <RuleRow key={rule.title} rule={rule} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  section: { marginTop: spacing.sm },
  rule: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: panelBackground,
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: colors.ink,
    padding: spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { fontSize: 22 },
  body: { flex: 1, gap: 2 },
});
