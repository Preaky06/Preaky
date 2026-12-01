import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, radius, spacing, panelBackground } from '../constants/theme';
import { DisplayText, textStyles } from './typography';

type Rule = { icon: string; color: string; title: string; text: string };

const RULES: Rule[] = [
  {
    icon: '🗣️',
    color: colors.cream,
    title: 'Un sujet de discussion',
    text: 'Chaque manche démarre sur un sujet (« Les pires vacances », « La cuisine du dimanche »…). Discutez à voix haute, naturellement, chacun avec son téléphone.',
  },
  {
    icon: '🤫',
    color: colors.primary,
    title: 'Un mot secret, tiré du sujet',
    text: "Ton écran t'affiche un mot lié au sujet (« valise », « moustique »…), différent pour chacun. Toi seul le vois.",
  },
  {
    icon: '🎯',
    color: colors.green,
    title: 'Ta mission',
    text: `Place ton mot au moins ${GAME_RULES.minPlacements} fois : l'hôte peut exiger plus (jusqu'à ${GAME_RULES.maxQuota}) ou « le plus possible ». Touche « Je l'ai placé ! » à chaque fois. Mission réussie : 1 point par placement.`,
  },
  {
    icon: '🚨',
    color: colors.danger,
    title: "Je l'ai grillé !",
    text: `Un mot revient un peu trop souvent ? Tape-le. Juste : +${GAME_RULES.pointsCatch} pts et l'autre est grillé, sa mission échoue. ${GAME_RULES.guessErrorsPerRound} erreurs permises par manche.`,
  },
  {
    icon: '⏱',
    color: colors.lavender,
    title: 'Fin de la manche',
    text: 'Au bout du chrono (2, 3 ou 5 min), ou dès que tout le monde est grillé. Les mots de chacun sont alors révélés.',
  },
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
      {RULES.map((rule) => (
        <RuleRow key={rule.title} rule={rule} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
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
