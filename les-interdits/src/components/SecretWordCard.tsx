import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, stroke } from '../constants/theme';
import { DisplayText } from './typography';
import { AppButton } from './ui';

interface SecretWordCardProps {
  word: string | null;
  topicTitle: string;
  busy: boolean;
  onFound: () => void;
  onPass: () => void;
}

/** Carte de l'orateur : le mot à faire deviner, surligné, avec « Trouvé ! » et « Passer ». */
export function SecretWordCard({ word, topicTitle, busy, onFound, onPass }: SecretWordCardProps): ReactElement {
  return (
    <View style={styles.card} testID="secret-word-card">
      <View style={styles.headerRow}>
        <Text style={styles.label}>FAIS DEVINER</Text>
        <Text style={styles.secret}>🤫 Toi seul le vois</Text>
      </View>
      <View style={styles.wordPlate}>
        <DisplayText size={word && word.length > 11 ? 30 : 38} color={colors.textDark} align="center" testID="secret-word">
          {word ?? '…'}
        </DisplayText>
      </View>
      <Text style={styles.rule}>
        Décris-le sans le dire, ni un mot de sa famille. Thème : <Text style={styles.strong}>{topicTitle}</Text>.
      </Text>
      <AppButton
        label="Trouvé !"
        icon="🎉"
        variant="success"
        size="lg"
        loading={busy}
        disabled={word === null}
        onPress={onFound}
        testID="giver-found"
      />
      <AppButton
        label="Passer ce mot"
        variant="ghost"
        size="sm"
        disabled={busy || word === null}
        onPress={onPass}
        testID="giver-pass"
      />
      <Text style={styles.hint}>
        Une proposition tapée juste est validée toute seule. Touche « Trouvé ! » si on te répond à voix haute.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderBottomWidth: 8,
    borderColor: colors.ink,
    padding: spacing.lg,
    gap: spacing.md,
  },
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
  rule: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.textDark, textAlign: 'center' },
  strong: { fontFamily: fonts.bodyBlack },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.textDarkMuted, textAlign: 'center' },
});
