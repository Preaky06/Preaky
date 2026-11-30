import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, fontSize, radius, spacing } from '../constants/theme';

const RULES: { icon: string; title: string; text: string }[] = [
  {
    icon: '🗣️',
    title: 'Un sujet, une conversation',
    text: 'Chaque manche démarre sur un sujet. Discutez à voix haute, naturellement, chacun sur son téléphone.',
  },
  {
    icon: '🤫',
    title: 'Des mots interdits secrets',
    text: "Tu vois tes propres mots interdits, jamais ceux des autres. Tu commences avec 1 mot, chacun a une liste différente.",
  },
  {
    icon: '⏫',
    title: "L'escalade",
    text: `Toutes les 20, 25 ou 35 s (réglage de l'hôte), un nouveau mot s'ajoute, jusqu'à ${GAME_RULES.maxWordsPerPlayer}. Puis ${GAME_RULES.suddenDeathSec} s de mort subite avant l'égalité.`,
  },
  {
    icon: '💥',
    title: 'Le faux pas',
    text: `Tu dis un de tes mots ? Déclare-le. Tu entends un adversaire craquer ? Accuse-le : il confirme ou conteste. Le perdant marque 0, les survivants +${GAME_RULES.pointsSurvival}.`,
  },
  {
    icon: '🔍',
    title: "J'ai deviné son mot !",
    text: `Observe comment l'autre tourne autour du pot et devine un de ses mots affichés : +${GAME_RULES.pointsPerWordFound} point par mot percé, ${GAME_RULES.guessErrorsPerRound} erreurs autorisées par manche.`,
  },
  {
    icon: '🎟️',
    title: "Seul l'hôte a besoin du pack",
    text: "Les packs payants et le Pass Hôte VIP ne concernent que la personne qui crée le salon. Les autres rejoignent gratuitement avec le code.",
  },
];

export function RulesContent(): ReactElement {
  return (
    <View style={styles.list}>
      {RULES.map((rule) => (
        <View key={rule.title} style={styles.rule}>
          <Text style={styles.icon}>{rule.icon}</Text>
          <View style={styles.body}>
            <Text style={styles.title}>{rule.title}</Text>
            <Text style={styles.text}>{rule.text}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  rule: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  icon: { fontSize: 24 },
  body: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.body, fontWeight: '800' },
  text: { color: colors.textMuted, fontSize: fontSize.small, lineHeight: 20 },
});
