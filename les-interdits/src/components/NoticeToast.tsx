import { useEffect, useRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing, stroke } from '../constants/theme';
import type { NoticeTone, RoomNotice } from '../types/game';

const DISPLAY_MS = 3_600;
/** Quand d'autres notifications attendent, la courante s'efface plus vite pour rattraper le retard. */
const BACKLOG_DISPLAY_MS = 1_400;
/** Une notification plus ancienne que ce délai n'est plus d'actualité : elle est retirée sans s'afficher. */
const STALE_MS = 15_000;

const TONE_COLORS: Record<NoticeTone, string> = {
  info: colors.cream,
  success: colors.green,
  warning: colors.gold,
  danger: colors.danger,
};

/**
 * Affiche la plus ancienne notification non lue du salon, puis la retire automatiquement ; accélère quand
 * d'autres attendent et saute celles qui sont périmées (manches enchaînées rapidement).
 */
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
  const createdAt = notice?.createdAt ?? 0;
  const hasBacklog = notices.length > 1;
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  // Le minuteur ne dépend que de la notification affichée : les re-rendus du salon ne le relancent pas.
  useEffect(() => {
    if (!noticeId) return undefined;
    const stale = Date.now() - createdAt > STALE_MS;
    const delay = stale ? 0 : hasBacklog ? BACKLOG_DISPLAY_MS : DISPLAY_MS;
    const timer = setTimeout(() => dismissRef.current(noticeId), delay);
    return () => clearTimeout(timer);
  }, [noticeId, createdAt, hasBacklog]);

  if (!notice || Date.now() - notice.createdAt > STALE_MS) return null;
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
