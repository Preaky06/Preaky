import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, radius, spacing, panelBackground } from '../constants/theme';
import { DisplayText, textStyles } from './typography';

type Rule = { icon: string; color: string; title: string; text: string };

const RULES: Rule[] = [
  {
    icon: '🎤',
    color: colors.primary,
    title: "Un orateur, un mot secret",
    text: "À chaque manche, un joueur devient l'orateur : son écran lui montre un mot, tiré du thème de la manche (« valise » pour « Les pires vacances »…). Lui seul le voit. Le rôle tourne à chaque manche.",
  },
  {
    icon: '🗣️',
    color: colors.cream,
    title: 'Fais-le deviner, sans le dire',
    text: "Décris, mime, donne des exemples… mais ne prononce jamais le mot, ni un mot de sa famille. Si ça t'échappe, touche « Passer ».",
  },
  {
    icon: '🔎',
    color: colors.sky,
    title: 'Devine',
    text: "Les autres connaissent le thème. Réponds à voix haute (l'orateur touche « Trouvé ! ») ou tape ta proposition : un mot juste est validé tout seul.",
  },
  {
    icon: '⏱',
    color: colors.green,
    title: 'Plus vite, plus de points',
    text: `Trouvé dans le premier tiers du chrono : +${GAME_RULES.pointsByThird[0]} pts pour celui qui trouve et +${GAME_RULES.pointsByThird[0]} pour l'orateur ; deuxième tiers : +${GAME_RULES.pointsByThird[1]} ; dernier tiers : +${GAME_RULES.pointsByThird[2]}. Pas trouvé ou passé : 0.`,
  },
  {
    icon: '🎟️',
    color: colors.gold,
    title: 'Débloque des collections en jouant',
    text: "Rien n'est payant : chaque point gagné compte, et de nouvelles collections de thèmes s'ouvrent au fil des parties (Nature, Entre potes, Culture pop…). Ce sont celles de l'hôte qui comptent ; les autres rejoignent avec le code ou le QR code. Tu peux aussi créer tes propres thèmes.",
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
