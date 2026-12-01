import type { ReactElement, ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts, fontSize, panelBackground, radius, spacing, stroke } from '../constants/theme';
import { GameBackground } from './GameBackground';
import { Mascot } from './Mascot';
import { DisplayText, textStyles } from './typography';

// ─── Écran ──────────────────────────────────────────────────────────────────────

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  edges?: readonly Edge[];
  header?: ReactNode;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Écran de jeu : fond sarcelle, en-tête fixe optionnel, contenu défilant et pied d'actions. */
export function Screen({
  children,
  scroll = true,
  edges = ['top', 'bottom', 'left', 'right'],
  header,
  footer,
  contentStyle,
}: ScreenProps): ReactElement {
  return (
    <View style={styles.root}>
      <GameBackground />
      <SafeAreaView style={styles.flex} edges={edges}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {header}
          {scroll ? (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={[styles.screenContent, contentStyle]}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.flex, styles.screenContent, contentStyle]}>{children}</View>
          )}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

// ─── Bouton 3D ──────────────────────────────────────────────────────────────────

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'vip' | 'warning' | 'success';

/** Jaune surligneur pour l'action principale ; plaque claire à texte rose pour les actions risquées. */
const BUTTON_PALETTE: Record<ButtonVariant, { face: string; depth: string; text: string; outline: boolean }> = {
  primary: { face: colors.primary, depth: colors.primaryShade, text: colors.textDark, outline: false },
  success: { face: colors.green, depth: colors.greenShade, text: colors.white, outline: true },
  secondary: { face: colors.cream, depth: colors.creamShade, text: colors.textDark, outline: false },
  ghost: { face: colors.panelRaised, depth: colors.bgDeep, text: colors.text, outline: false },
  danger: { face: colors.paper, depth: colors.creamShade, text: colors.dangerShade, outline: false },
  vip: { face: colors.gold, depth: colors.goldShade, text: colors.textDark, outline: false },
  warning: { face: colors.orange, depth: colors.orangeShade, text: colors.white, outline: true },
};

const BUTTON_SIZES = {
  sm: { minHeight: 40, font: 14, radius: radius.sm, paddingX: spacing.md },
  md: { minHeight: 52, font: 18, radius: radius.md, paddingX: spacing.lg },
  lg: { minHeight: 64, font: 23, radius: radius.lg, paddingX: spacing.lg },
} as const;

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  size?: 'md' | 'lg' | 'sm';
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityHint?: string;
  /** Queue de bulle de dialogue sous le bouton, côté gauche ou droit. */
  tail?: 'left' | 'right';
}

const TAIL_WIDTH = 32;
const TAIL_HEIGHT = 24;

/** Queue de bulle : triangle cerné d'encre, dont le haut passe sous la bordure du bouton. */
function BubbleTail({ side, fill }: { side: 'left' | 'right'; fill: string }): ReactElement {
  const tip = side === 'left' ? 2 : TAIL_WIDTH - 2;
  return (
    <View style={[styles.tail, side === 'left' ? styles.tailLeft : styles.tailRight]} pointerEvents="none">
      <Svg width={TAIL_WIDTH} height={TAIL_HEIGHT} viewBox={`0 0 ${TAIL_WIDTH} ${TAIL_HEIGHT}`}>
        <Path d={`M 3 0 L ${tip} ${TAIL_HEIGHT - 2} L ${TAIL_WIDTH - 3} 0 Z`} fill={fill} />
        <Path
          d={`M 3 0 L ${tip} ${TAIL_HEIGHT - 2} L ${TAIL_WIDTH - 3} 0`}
          fill="none"
          stroke={colors.ink}
          strokeWidth={stroke.border}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  size = 'md',
  style,
  testID,
  accessibilityHint,
  tail,
}: AppButtonProps): ReactElement {
  const palette = BUTTON_PALETTE[variant];
  const dims = BUTTON_SIZES[size];
  const inactive = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={[inactive && styles.disabled, tail && styles.withTail, style]}
    >
      {({ pressed }) => (
        <View>
          {tail ? <BubbleTail side={tail} fill={palette.depth} /> : null}
          <View
            style={[
              styles.buttonOuter,
              {
                backgroundColor: palette.depth,
                borderRadius: dims.radius,
                paddingBottom: pressed ? 2 : stroke.depth,
              },
            ]}
          >
            <View
              style={[
                styles.buttonFace,
                {
                  backgroundColor: palette.face,
                  borderRadius: dims.radius - 3,
                  minHeight: dims.minHeight - stroke.depth,
                  paddingHorizontal: dims.paddingX,
                  marginTop: pressed ? stroke.depth - 2 : 0,
                },
              ]}
            >
              {loading ? (
                <ActivityIndicator color={palette.text} />
              ) : (
                <DisplayText
                  size={dims.font}
                  color={palette.text}
                  outline={palette.outline}
                  align="center"
                  numberOfLines={2}
                >
                  {icon ? `${icon} ${label}` : label}
                </DisplayText>
              )}
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** Bouton rond (retour, fermer, aide). */
export function RoundButton({
  label,
  glyph,
  onPress,
  variant = 'secondary',
  size = 44,
  disabled = false,
  testID,
}: {
  label: string;
  /** Caractère, ou dessin (SVG) déjà dimensionné. */
  glyph: string | ReactElement;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: number;
  disabled?: boolean;
  testID?: string;
}): ReactElement {
  const palette = BUTTON_PALETTE[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
      hitSlop={6}
      style={disabled ? styles.disabled : undefined}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.roundOuter,
            {
              width: size,
              height: size + stroke.depth,
              borderRadius: size / 2,
              backgroundColor: palette.depth,
              paddingBottom: pressed ? 2 : stroke.depth,
            },
          ]}
        >
          <View
            style={[
              styles.roundFace,
              {
                borderRadius: size / 2,
                backgroundColor: palette.face,
                marginTop: pressed ? stroke.depth - 2 : 0,
              },
            ]}
          >
            {typeof glyph === 'string' ? (
              <Text style={[styles.roundGlyph, { color: palette.text, fontSize: size * 0.48 }]}>{glyph}</Text>
            ) : (
              glyph
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}

// ─── Panneaux ───────────────────────────────────────────────────────────────────

export type CardTone = 'default' | 'vip' | 'primary' | 'danger' | 'success' | 'paper';

const TONE_RING: Record<Exclude<CardTone, 'default' | 'paper'>, string> = {
  vip: colors.gold,
  primary: colors.primary,
  danger: colors.danger,
  success: colors.green,
};

export function Card({
  children,
  style,
  tone = 'default',
  testID,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: CardTone;
  testID?: string;
}): ReactElement {
  const ring = tone === 'default' || tone === 'paper' ? null : TONE_RING[tone];
  return (
    <View style={[styles.card, tone === 'paper' && styles.cardPaper, style]} testID={testID}>
      {ring ? <View style={[styles.cardRing, { borderColor: ring }]} pointerEvents="none" /> : null}
      {children}
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  right,
  dark = false,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  dark?: boolean;
}): ReactElement {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.flex}>
        <DisplayText size={fontSize.subtitle} color={dark ? colors.textDark : colors.text} shadow={!dark}>
          {title}
        </DisplayText>
        {subtitle ? <Text style={dark ? textStyles.darkMuted : textStyles.muted}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  color = colors.primary,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string;
  testID?: string;
}): ReactElement {
  const filled = selected || !onPress;
  const content = (
    <Text style={[styles.chipLabel, { color: filled ? colors.textDark : color }]} numberOfLines={1}>
      {label.toUpperCase()}
    </Text>
  );
  const chipStyle = [styles.chip, { backgroundColor: filled ? color : colors.panelRaised }];
  if (!onPress) return <View style={chipStyle}>{content}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [chipStyle, pressed && styles.chipPressed]}
    >
      {content}
    </Pressable>
  );
}

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

const BANNER_COLORS: Record<BannerTone, { bg: string; text: string }> = {
  info: { bg: colors.cream, text: colors.textDark },
  success: { bg: colors.green, text: colors.textDark },
  warning: { bg: colors.gold, text: colors.textDark },
  danger: { bg: colors.danger, text: colors.textDark },
};

export function Banner({
  tone,
  message,
  actionLabel,
  onAction,
  testID,
}: {
  tone: BannerTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}): ReactElement {
  return (
    <View
      testID={testID}
      style={[styles.banner, { backgroundColor: BANNER_COLORS[tone].bg }]}
      accessibilityRole="alert"
    >
      <Text style={[styles.bannerText, { color: BANNER_COLORS[tone].text }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} style={styles.bannerAction}>
          <Text style={styles.bannerActionText}>{actionLabel.toUpperCase()}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Badge({ label, color }: { label: string; color: string }): ReactElement {
  return (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <Text style={styles.badgeLabel}>{label}</Text>
    </View>
  );
}

// ─── Saisie ─────────────────────────────────────────────────────────────────────

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  hint?: string;
}

export function TextField({ label, error, hint, ...inputProps }: TextFieldProps): ReactElement {
  return (
    <View style={styles.field}>
      <Text style={textStyles.label}>{label.toUpperCase()}</Text>
      <TextInput
        placeholderTextColor="#8A84A8"
        selectionColor={colors.primary}
        style={[styles.input, error ? styles.inputError : null]}
        accessibilityLabel={label}
        {...inputProps}
      />
      {error ? (
        <Text style={styles.fieldError} accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text style={textStyles.tiny}>{hint}</Text>
      ) : null}
    </View>
  );
}

// ─── Fenêtres modales ───────────────────────────────────────────────────────────

export function Sheet({
  visible,
  title,
  onClose,
  dismissable = true,
  children,
  testID,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  dismissable?: boolean;
  children: ReactNode;
  testID?: string;
}): ReactElement {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={dismissable ? onClose : () => undefined}>
      <KeyboardAvoidingView style={styles.sheetOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismissable ? onClose : undefined} accessibilityLabel="Fermer" />
        <SafeAreaView edges={['bottom']} style={styles.sheet} testID={testID}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <DisplayText size={22} shadow style={styles.flex}>
              {title}
            </DisplayText>
            {dismissable ? <RoundButton label="Fermer" glyph="✕" onPress={onClose} size={38} /> : null}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Annuler',
  tone = 'primary',
  busy = false,
  onConfirm,
  onCancel,
  testID,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: ButtonVariant;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  testID?: string;
}): ReactElement {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.dialogOverlay}>
        <View style={styles.dialog} testID={testID} accessibilityRole="alert">
          <DisplayText size={22} color={colors.textDark} align="center">
            {title}
          </DisplayText>
          <Text style={[textStyles.dark, styles.dialogMessage]}>{message}</Text>
          <View style={styles.dialogActions}>
            <AppButton label={cancelLabel} variant="ghost" onPress={onCancel} style={styles.flex} disabled={busy} />
            <AppButton
              label={confirmLabel}
              variant={tone}
              onPress={onConfirm}
              style={styles.flex}
              loading={busy}
              testID={testID ? `${testID}-confirm` : undefined}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function LoadingView({ label }: { label: string }): ReactElement {
  return (
    <View style={styles.root}>
      <GameBackground />
      <View style={styles.loading}>
        <Mascot size={150} mood="suspicious" />
        <ActivityIndicator color={colors.primary} size="large" />
        <DisplayText size={18} shadow align="center">
          {label}
        </DisplayText>
      </View>
    </View>
  );
}

export const uiStyles = StyleSheet.create({
  muted: textStyles.muted,
  body: textStyles.body,
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  flex: { flex: 1 },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.bgDeep },
  screenContent: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    backgroundColor: 'rgba(8, 1, 2, 0.82)',
    borderTopWidth: stroke.border,
    borderTopColor: colors.ink,
  },
  disabled: { opacity: 0.45 },
  withTail: { marginBottom: TAIL_HEIGHT - 6 },
  tail: { position: 'absolute', bottom: -(TAIL_HEIGHT - 6) },
  tailLeft: { left: 22 },
  tailRight: { right: 22 },
  buttonOuter: {
    borderWidth: stroke.border,
    borderColor: colors.ink,
  },
  buttonFace: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
  },
  roundOuter: { borderWidth: stroke.border, borderColor: colors.ink },
  roundFace: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  roundGlyph: { fontFamily: fonts.bodyBlack, includeFontPadding: false },
  card: {
    backgroundColor: panelBackground,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardPaper: { backgroundColor: colors.paper },
  cardRing: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: 3,
    bottom: 3,
    borderRadius: radius.lg - 5,
    borderWidth: 2,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  chip: {
    borderWidth: 2.5,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  chipPressed: { transform: [{ translateY: 2 }] },
  chipLabel: { fontFamily: fonts.display, fontSize: 13, paddingTop: 2, letterSpacing: 0.4 },
  banner: {
    borderWidth: stroke.border,
    borderBottomWidth: 6,
    borderColor: colors.ink,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bannerText: { flex: 1, fontFamily: fonts.bodyBlack, fontSize: fontSize.small, lineHeight: 20, color: colors.textDark },
  bannerAction: {
    backgroundColor: colors.cream,
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  bannerActionText: { fontFamily: fonts.display, fontSize: 13, paddingTop: 2, color: colors.textDark },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.ink,
    paddingHorizontal: 6,
    paddingVertical: 1,
    transform: [{ rotate: '-3deg' }],
  },
  badgeLabel: { fontFamily: fonts.display, fontSize: 11, paddingTop: 2, color: colors.textDark, letterSpacing: 0.5 },
  field: { gap: 6 },
  input: {
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: stroke.border,
    borderBottomWidth: 6,
    borderColor: colors.ink,
    color: colors.textDark,
    fontFamily: fonts.bodyBlack,
    fontSize: 17,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 54,
  },
  inputError: { backgroundColor: '#FFE3EF' },
  fieldError: { fontFamily: fonts.bodyBlack, fontSize: fontSize.small, color: colors.danger },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: stroke.border,
    borderBottomWidth: 0,
    borderColor: colors.ink,
    maxHeight: '90%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 52,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.cream,
    borderWidth: 2,
    borderColor: colors.ink,
    marginTop: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  sheetContent: { padding: spacing.lg, gap: spacing.md },
  dialogOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.paper,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderBottomWidth: 8,
    borderColor: colors.ink,
    padding: spacing.xl,
    gap: spacing.md,
    transform: [{ rotate: '-1deg' }],
  },
  dialogMessage: { textAlign: 'center' },
  dialogActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
});
