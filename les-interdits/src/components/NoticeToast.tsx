import { useEffect, useRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import type { NoticeTone, RoomNotice } from '../types/game';

const DISPLAY_MS = 3_600;

const TONE_COLORS: Record<NoticeTone, string> = {
  info: colors.info,
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
};

/** Affiche la plus ancienne notification non lue du salon, puis la retire automatiquement. */
export function NoticeToast({
  notices,
  onDismiss,
}: {
  notices: RoomNotice[];
  onDismiss: (id: string) => void;
}): ReactElement | null {
  const insets = useSafeAreaInsets();
  const notice = notices[0];
  const noticeId = notice?.id ?? null;
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  // Le minuteur ne dépend que de la notification affichée : les re-rendus du salon ne le relancent pas.
  useEffect(() => {
    if (!noticeId) return undefined;
    const timer = setTimeout(() => dismissRef.current(noticeId), DISPLAY_MS);
    return () => clearTimeout(timer);
  }, [noticeId]);

  if (!notice) return null;
  const color = TONE_COLORS[notice.tone];
  return (
    <Pressable
      testID="notice-toast"
      onPress={() => onDismiss(notice.id)}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.toast, { top: insets.top + spacing.sm, borderColor: color }]}
    >
      <Text style={[styles.text, { color }]}>{notice.message}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 50,
    elevation: 12,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  text: { fontSize: fontSize.small, fontWeight: '800', textAlign: 'center' },
});
