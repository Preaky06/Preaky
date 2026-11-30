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
import { colors, fontSize, radius, spacing } from '../constants/theme';

// ─── Écran ──────────────────────────────────────────────────────────────────────

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  edges?: readonly Edge[];
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

export function Screen({
  children,
  scroll = true,
  edges = ['bottom', 'left', 'right'],
  footer,
  contentStyle,
}: ScreenProps): ReactElement {
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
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
  );
}

// ─── Bouton ─────────────────────────────────────────────────────────────────────

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'vip' | 'warning' | 'success';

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
}

const BUTTON_COLORS: Record<ButtonVariant, { bg: string; pressed: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.onPrimary, border: colors.primary },
  secondary: { bg: colors.surfaceRaised, pressed: colors.border, fg: colors.text, border: colors.border },
  ghost: { bg: 'transparent', pressed: colors.surfaceRaised, fg: colors.text, border: colors.border },
  danger: { bg: colors.dangerSoft, pressed: colors.surfaceRaised, fg: colors.danger, border: colors.danger },
  vip: { bg: colors.vip, pressed: colors.vipPressed, fg: colors.onVip, border: colors.vip },
  warning: { bg: colors.warningSoft, pressed: colors.surfaceRaised, fg: colors.warning, border: colors.warning },
  success: { bg: colors.successSoft, pressed: colors.surfaceRaised, fg: colors.success, border: colors.success },
};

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
}: AppButtonProps): ReactElement {
  const palette = BUTTON_COLORS[variant];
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
      style={({ pressed }) => [
        styles.button,
        size === 'lg' && styles.buttonLarge,
        size === 'sm' && styles.buttonSmall,
        { backgroundColor: pressed ? palette.pressed : palette.bg, borderColor: palette.border },
        inactive && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            size === 'lg' && styles.buttonLabelLarge,
            size === 'sm' && styles.buttonLabelSmall,
            { color: palette.fg },
          ]}
          numberOfLines={2}
        >
          {icon ? `${icon}  ${label}` : label}
        </Text>
      )}
    </Pressable>
  );
}

// ─── Blocs ──────────────────────────────────────────────────────────────────────

export function Card({
  children,
  style,
  tone,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'default' | 'vip' | 'primary' | 'danger' | 'success';
}): ReactElement {
  const toneStyle =
    tone === 'vip'
      ? styles.cardVip
      : tone === 'primary'
        ? styles.cardPrimary
        : tone === 'danger'
          ? styles.cardDanger
          : tone === 'success'
            ? styles.cardSuccess
            : null;
  return <View style={[styles.card, toneStyle, style]}>{children}</View>;
}

export function SectionTitle({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}): ReactElement {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.flex}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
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
  const content = (
    <Text style={[styles.chipLabel, { color: selected ? colors.background : color }]}>{label}</Text>
  );
  const chipStyle = [styles.chip, { borderColor: color }, selected && { backgroundColor: color }];
  if (!onPress) return <View style={chipStyle}>{content}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [chipStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

const BANNER_COLORS: Record<BannerTone, { bg: string; fg: string }> = {
  info: { bg: colors.infoSoft, fg: colors.info },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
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
  const palette = BANNER_COLORS[tone];
  return (
    <View
      testID={testID}
      style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.fg }]}
      accessibilityRole="alert"
    >
      <Text style={[styles.bannerText, { color: palette.fg }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.bannerAction, { color: palette.fg }]}>{actionLabel}</Text>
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
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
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
        <Text style={styles.fieldHint}>{hint}</Text>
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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={dismissable ? onClose : () => undefined}
    >
      <KeyboardAvoidingView
        style={styles.sheetOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={dismissable ? onClose : undefined}
          accessibilityLabel="Fermer"
        />
        <SafeAreaView edges={['bottom']} style={styles.sheet} testID={testID}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle} accessibilityRole="header">
              {title}
            </Text>
            {dismissable ? (
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={12}>
                <Text style={styles.sheetClose}>✕</Text>
              </Pressable>
            ) : null}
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
          <Text style={styles.dialogTitle}>{title}</Text>
          <Text style={styles.dialogMessage}>{message}</Text>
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
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.loadingLabel}>{label}</Text>
    </View>
  );
}

export const uiStyles = StyleSheet.create({
  muted: { color: colors.textMuted, fontSize: fontSize.small, lineHeight: 20 },
  body: { color: colors.text, fontSize: fontSize.body, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gap: { gap: spacing.md },
  flex: { flex: 1 },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  screen: { flex: 1, backgroundColor: colors.background },
  screenContent: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLarge: { minHeight: 58, borderRadius: radius.lg },
  buttonSmall: { minHeight: 38, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  buttonDisabled: { opacity: 0.45 },
  buttonLabel: { fontSize: fontSize.body, fontWeight: '700', textAlign: 'center' },
  buttonLabelLarge: { fontSize: fontSize.subtitle },
  buttonLabelSmall: { fontSize: fontSize.small },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardVip: { borderColor: colors.vip, backgroundColor: '#1C1708' },
  cardPrimary: { borderColor: colors.primary },
  cardDanger: { borderColor: colors.danger, backgroundColor: '#1F0F12' },
  cardSuccess: { borderColor: colors.success, backgroundColor: '#0D1C15' },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  sectionTitle: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '800' },
  sectionSubtitle: { color: colors.textMuted, fontSize: fontSize.small, marginTop: 2 },
  chip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  chipLabel: { fontSize: fontSize.small, fontWeight: '700' },
  banner: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bannerText: { flex: 1, fontSize: fontSize.small, fontWeight: '600', lineHeight: 20 },
  bannerAction: { fontSize: fontSize.small, fontWeight: '800', textDecorationLine: 'underline' },
  badge: { borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  badgeLabel: { color: colors.background, fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  field: { gap: 6 },
  fieldLabel: { color: colors.textMuted, fontSize: fontSize.small, fontWeight: '700' },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 48,
  },
  inputError: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: fontSize.small, fontWeight: '600' },
  fieldHint: { color: colors.textFaint, fontSize: fontSize.tiny },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '88%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginTop: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sheetTitle: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '800', flex: 1 },
  sheetClose: { color: colors.textMuted, fontSize: fontSize.subtitle, fontWeight: '700' },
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
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  dialogTitle: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '800' },
  dialogMessage: { color: colors.textMuted, fontSize: fontSize.body, lineHeight: 22 },
  dialogActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  loadingLabel: { color: colors.textMuted, fontSize: fontSize.body, textAlign: 'center' },
});
