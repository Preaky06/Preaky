import type { ReactElement } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { colors, fonts, fontSize } from '../constants/theme';

interface DisplayTextProps {
  children: string;
  size?: number;
  color?: string;
  /** Contour encre autour des lettres (texte clair sur fond coloré). */
  outline?: boolean;
  /** Relief sous les lettres. */
  shadow?: boolean;
  align?: TextStyle['textAlign'];
  numberOfLines?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Copies décalées dessinant le contour (RN ne gère pas text-stroke). */
function outlineOffsets(size: number): [number, number][] {
  const w = size >= 30 ? 3 : size >= 18 ? 2 : 1.5;
  return [
    [-w, -w],
    [0, -w],
    [w, -w],
    [-w, 0],
    [w, 0],
    [-w, w],
    [0, w],
    [w, w],
  ];
}

/** Titre en police cartoon (majuscules), avec contour et relief optionnels. */
export function DisplayText({
  children,
  size = fontSize.title,
  color = colors.text,
  outline = false,
  shadow = false,
  align = 'left',
  numberOfLines,
  style,
  testID,
}: DisplayTextProps): ReactElement {
  const label = children.toUpperCase();
  const textStyle: TextStyle = {
    fontFamily: fonts.display,
    fontSize: size,
    lineHeight: Math.round(size * 1.18),
    textAlign: align,
    paddingTop: Math.round(size * 0.12),
  };
  return (
    <View style={style}>
      {outline ? (
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {outlineOffsets(size).map(([dx, dy]) => (
            <Text
              key={`${dx}:${dy}`}
              numberOfLines={numberOfLines}
              style={[
                textStyle,
                styles.copy,
                { left: dx, right: -dx, top: dy + (shadow ? 2 : 0), color: colors.ink },
              ]}
            >
              {label}
            </Text>
          ))}
        </View>
      ) : null}
      <Text
        testID={testID}
        numberOfLines={numberOfLines}
        style={[textStyle, { color }, shadow && !outline ? styles.dropShadow : null]}
      >
        {label}
      </Text>
    </View>
  );
}

/** Styles de texte courant (Nunito). */
export const textStyles = StyleSheet.create({
  body: { fontFamily: fonts.body, fontSize: fontSize.body, lineHeight: 22, color: colors.text },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: fontSize.body, lineHeight: 22, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: fontSize.small, lineHeight: 20, color: colors.textMuted },
  small: { fontFamily: fonts.bodyBold, fontSize: fontSize.small, lineHeight: 19, color: colors.text },
  tiny: { fontFamily: fonts.bodyBold, fontSize: fontSize.tiny, lineHeight: 16, color: colors.textMuted },
  dark: { fontFamily: fonts.bodyBold, fontSize: fontSize.body, lineHeight: 22, color: colors.textDark },
  darkMuted: { fontFamily: fonts.body, fontSize: fontSize.small, lineHeight: 20, color: colors.textDarkMuted },
  label: { fontFamily: fonts.display, fontSize: fontSize.small, letterSpacing: 0.6, color: colors.textMuted },
});

const styles = StyleSheet.create({
  copy: { position: 'absolute' },
  dropShadow: {
    textShadowColor: colors.ink,
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 1,
  },
});
