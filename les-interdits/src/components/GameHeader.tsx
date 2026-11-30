import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, spacing } from '../constants/theme';
import { DisplayText } from './typography';
import { RoundButton } from './ui';

function BackArrow(): ReactElement {
  return (
    <Svg width={20} height={22} viewBox="0 0 20 22">
      <Path d="M 14 3 L 5 11 L 14 19" stroke={colors.textDark} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** En-tête de jeu : bouton retour rond, titre cartoon contouré, action optionnelle à droite. */
export function GameHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}): ReactElement {
  return (
    <View style={styles.header}>
      {onBack ? <RoundButton label="Retour" glyph={<BackArrow />} onPress={onBack} testID="header-back" /> : null}
      <DisplayText size={24} outline shadow numberOfLines={1} style={styles.title}>
        {title}
      </DisplayText>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  title: { flex: 1 },
});
