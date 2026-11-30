import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, stroke } from '../constants/theme';
import { DisplayText } from './typography';

/** Logo « LES INTERDITS » : le mot principal posé sur une barre rouge de panneau, cernée d'encre. */
export function Logo({ size = 44 }: { size?: number }): ReactElement {
  return (
    <View style={styles.logo} accessibilityRole="header" accessibilityLabel="Les Interdits">
      <DisplayText size={Math.round(size * 0.45)} color={colors.white} outline align="center">
        Les
      </DisplayText>
      <View style={styles.wordWrap}>
        <View style={[styles.bar, { height: size * 0.95, top: size * 0.1 }]} />
        <DisplayText size={size} color={colors.white} outline shadow align="center">
          Interdits
        </DisplayText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { alignItems: 'center' },
  wordWrap: { alignItems: 'center', justifyContent: 'center', marginTop: -4, paddingHorizontal: 18 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: colors.red,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    borderRadius: 10,
    transform: [{ rotate: '-3deg' }],
  },
});
