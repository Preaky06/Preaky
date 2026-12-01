import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, stroke } from '../constants/theme';
import { DisplayText } from './typography';

/** Logo « MINE DE RIEN » : « DE RIEN » surligné au feutre jaune, comme le mot qu'on glisse en douce. */
export function Logo({ size = 44 }: { size?: number }): ReactElement {
  return (
    <View style={styles.logo} accessibilityRole="header" accessibilityLabel="Mine de rien">
      <DisplayText size={Math.round(size * 0.95)} color={colors.white} outline shadow align="center">
        Mine
      </DisplayText>
      <View style={styles.highlight}>
        <DisplayText size={Math.round(size * 0.82)} color={colors.textDark} align="center">
          de rien
        </DisplayText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { alignItems: 'center' },
  highlight: {
    marginTop: -6,
    backgroundColor: colors.primary,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingBottom: 2,
    transform: [{ rotate: '-3deg' }],
  },
});
