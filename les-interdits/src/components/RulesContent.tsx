import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GAME_RULES } from '../constants/game';
import { colors, radius, spacing, panelBackground } from '../constants/theme';
import { DisplayText, textStyles } from './typography';

const RULES: { icon: string; color: string; title: string; text: string }[] = [
  {
    icon: '🗣️',
    color: colors.cream,
    title: 'Un sujet, une conversation',
    text: 'Chaque manche démarre sur un sujet. Discutez à voix haute, naturellement, chacun sur son téléphone.',
  },
  {
    icon: '🤫',
    color: colors.red,
    title: 'Des mots interdits secrets',
    text: 'Tu vois tes propres mots interdits, jamais ceux des autres. Tu commences avec 1 mot, chacun a une liste différente.',
  },
  {
    icon: '⏫',
    color: colors.orange,
    title: "L'escalade",
    text: `Toutes les 20, 25 ou 35 s (réglage de l'hôte), un nouveau mot s'ajoute, jusqu'à ${GAME_RULES.maxWordsPerPlayer}. Puis ${GAME_RULES.suddenDeathSec} s de mort subite avant l'égalité.`,
  },
  {
    icon: '💥',
    color: colors.red,
    title: 'Le faux pas',
    text: `Tu dis un de tes mots ? Déclare-le. Tu entends un adversaire craquer ? Accuse-le : il confirme ou conteste. Le perdant marque 0, les survivants +${GAME_RULES.pointsSurvival}.`,
  },
  {
    icon: '🔍',
    color: colors.green,
    title: "J'ai deviné son mot !",
    text: `Observe comment l'autre tourne autour du pot et devine un de ses mots affichés : +${GAME_RULES.pointsPerWordFound} point par mot percé, ${GAME_RULES.guessErrorsPerRound} erreurs autorisées par manche.`,
  },
  {
    icon: '🎟️',
    color: colors.gold,
    title: "Seul l'hôte a besoin du pack",
    text: "Les packs payants et le Pass Hôte VIP ne concernent que la personne qui crée le salon. Les autres rejoignent gratuitement avec le code.",
  },
];

export function RulesContent(): ReactElement {
  return (
    <View style={styles.list}>
      {RULES.map((rule) => (
        <View key={rule.title} style={styles.rule}>
          <View style={[styles.icon, { backgroundColor: rule.color }]}>
            <Text style={styles.iconText}>{rule.icon}</Text>
          </View>
          <View style={styles.body}>
            <DisplayText size={16}>{rule.title}</DisplayText>
            <Text style={textStyles.muted}>{rule.text}</Text>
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
