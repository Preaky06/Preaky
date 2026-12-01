import { useEffect, useRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing, stroke } from '../constants/theme';
import type { NoticeTone, RoomNotice } from '../types/game';

const DISPLAY_MS = 3_600;

const TONE_COLORS: Record<NoticeTone, string> = {
  info: colors.cream,
  success: colors.green,
  warning: colors.gold,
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
  return (
    <Pressable
      testID="notice-toast"
      onPress={() => onDismiss(notice.id)}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.toast, { top: insets.top + spacing.sm }]}
    >
      <View style={[styles.stripe, { backgroundColor: TONE_COLORS[notice.tone] }]} />
      <Text style={styles.text}>{notice.message}</Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.paper,
    borderWidth: stroke.border,
    borderBottomWidth: 7,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    transform: [{ rotate: '-1deg' }],
  },
  stripe: { width: 10, alignSelf: 'stretch', borderRadius: 5, borderWidth: 2, borderColor: colors.ink },
  text: { flex: 1, fontFamily: fonts.bodyBlack, fontSize: 14, lineHeight: 19, color: colors.textDark },
});
