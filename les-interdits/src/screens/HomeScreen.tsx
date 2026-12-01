import { useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameBackground } from '../components/GameBackground';
import { Logo } from '../components/Logo';
import { Mascot } from '../components/Mascot';
import { PackStrip } from '../components/PackStrip';
import { Avatar } from '../components/PlayerList';
import { RulesContent } from '../components/RulesContent';
import { DisplayText, textStyles } from '../components/typography';
import { AppButton, Banner, ConfirmDialog, RoundButton, SectionTitle, Sheet, TextField } from '../components/ui';
import { NICKNAME_MAX_LENGTH } from '../constants/game';
import { colors, fonts, radius, spacing } from '../constants/theme';
import { useAppStore } from '../hooks/useAppStore';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import { hasCrossTabChannel } from '../services/realtime';
import type { TopicOrigin } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';
import type { PackOwnership } from '../types/store';

const MASCOT_SIZE = 132;
const THREAD_WIDTH = 330;

function StatTile({ label, value, color }: { label: string; value: number; color: string }): ReactElement {
  return (
    <View style={styles.statTile}>
      <DisplayText size={32} color={color} outline align="center">
        {String(value)}
      </DisplayText>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function HomeScreen({ navigation }: RootStackScreenProps<'Home'>): ReactElement {
  const app = useAppStore();
  const room = useLesInterditsRoom();
  const [sheet, setSheet] = useState<'rules' | 'profile' | 'network' | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState(app.profile?.nickname ?? '');
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [nicknameSaved, setNicknameSaved] = useState(false);
  const [confirmResetStats, setConfirmResetStats] = useState(false);

  const { stats, entitlements, sessionStandings } = app;
  const inRoom = room.isActive && room.code !== null;
  const online = room.transportKind !== 'local';
  const nickname = app.profile?.nickname ?? 'Joueur';
  const playerId = app.profile?.playerId ?? 'local';

  const ownership = (origin: TopicOrigin): PackOwnership =>
    origin === 'custom' ? (entitlements.canUseCustomTopic ? 'vip' : 'locked') : app.packOwnership(origin);

  const openProfile = () => {
    setNicknameDraft(nickname);
    setNicknameError(null);
    setNicknameSaved(false);
    setSheet('profile');
  };

  const saveNickname = async () => {
    const result = await app.saveNickname(nicknameDraft);
    if (!result.ok) {
      setNicknameError(result.error);
      return;
    }
    setNicknameSaved(true);
  };

  const backToRoom = () => {
    if (room.role === 'host') navigation.navigate('HostLobby');
    else navigation.navigate('JoinLobby');
  };

  const openTopics = () => navigation.navigate('TopicsLibrary', { mode: 'browse' });

  return (
    <View style={styles.root}>
      <GameBackground />
      <SafeAreaView style={styles.flex} edges={['top', 'bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.topBar}>
            <Pressable
              onPress={openProfile}
              style={({ pressed }) => [styles.profileChip, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Profil de ${nickname}`}
              testID="home-edit-nickname"
            >
              <Avatar id={playerId} nickname={nickname} />
              <Text style={styles.profileName} numberOfLines={1}>
                {nickname}
              </Text>
              {entitlements.isVip ? <Text style={styles.crown}>👑</Text> : null}
            </Pressable>
            <View style={styles.topActions}>
              <Pressable
                onPress={() => setSheet('network')}
                style={[styles.statusPill, { backgroundColor: online ? colors.green : colors.gold }]}
                accessibilityRole="button"
                accessibilityLabel={online ? 'En ligne' : 'Mode local'}
                testID={online ? 'home-online-mode' : 'home-local-mode'}
              >
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>{online ? 'EN LIGNE' : 'LOCAL'}</Text>
              </Pressable>
              <RoundButton label="Règles du jeu" glyph="?" onPress={() => setSheet('rules')} size={40} />
            </View>
          </View>

          <Logo />

          {inRoom ? (
            <Banner tone="info" message={`Tu es dans le salon ${room.code}.`} actionLabel="Y retourner" onAction={backToRoom} />
          ) : null}

          {/* La mascotte siffle l'air de rien ; les actions s'enchaînent comme un fil de discussion. */}
          <View style={styles.hero}>
            <View pointerEvents="none">
              <Mascot size={MASCOT_SIZE} mood="suspicious" testID="home-mascot" />
            </View>
            <View style={styles.pitch}>
              <Text style={styles.pitchText}>
                Un mot secret s'affiche. Glisse-le dans la conversation…{' '}
                <Text style={styles.pitchStrong}>sans te faire griller.</Text>
              </Text>
            </View>
          </View>

          <View style={styles.thread}>
            <AppButton
              label="Créer un salon"
              size="lg"
              variant="primary"
              tail="left"
              onPress={() => navigation.navigate('HostLobby')}
              disabled={inRoom}
              style={styles.bubbleLeft}
              testID="home-create-room"
            />
            <AppButton
              label="Rejoindre"
              size="lg"
              variant="secondary"
              tail="right"
              onPress={() => navigation.navigate('JoinLobby')}
              disabled={inRoom}
              style={styles.bubbleRight}
              testID="home-join-room"
            />
            <AppButton
              label="Boutique"
              icon="🛍️"
              size="md"
              variant="vip"
              tail="left"
              onPress={() => navigation.navigate('Store')}
              style={styles.bubbleSmall}
              testID="home-store"
            />
          </View>

          <View>
            <SectionTitle
              title="Packs de sujets"
              subtitle="Seul l'hôte a besoin du pack"
              right={<AppButton label="Tout voir" size="sm" variant="ghost" onPress={openTopics} testID="home-topics" />}
            />
            <View style={styles.strip}>
              <PackStrip ownership={ownership} onOpen={openTopics} />
            </View>
          </View>

          {app.hydrationError ? <Banner tone="danger" message={app.hydrationError} /> : null}
        </ScrollView>
      </SafeAreaView>

      <Sheet visible={sheet === 'rules'} title="Règles du jeu" onClose={() => setSheet(null)}>
        <RulesContent />
      </Sheet>

      <Sheet visible={sheet === 'network'} title={online ? 'En ligne' : 'Mode local'} onClose={() => setSheet(null)}>
        <Text style={textStyles.body}>
          {online
            ? room.transportKind === 'relay'
              ? 'Connecté au serveur Mine de rien : tes amis rejoignent ton salon depuis leur téléphone en scannant le QR code ou avec le code.'
              : 'Supabase Realtime est configuré : tes amis rejoignent ton salon depuis leur téléphone avec le code.'
            : hasCrossTabChannel()
              ? "Supabase n'est pas configuré. Tu peux jouer contre des joueurs simulés, ou ouvrir un 2e onglet de ce navigateur pour rejoindre ton salon."
              : "Supabase n'est pas configuré : le salon reste sur cet appareil, avec des joueurs simulés. Renseigne EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY pour jouer entre téléphones."}
        </Text>
      </Sheet>

      <Sheet visible={sheet === 'profile'} title="Mon profil" onClose={() => setSheet(null)} testID="sheet-profile">
        <TextField
          label="Pseudo"
          value={nicknameDraft}
          onChangeText={(value) => {
            setNicknameDraft(value);
            setNicknameError(null);
            setNicknameSaved(false);
          }}
          maxLength={NICKNAME_MAX_LENGTH}
          autoCapitalize="words"
          autoCorrect={false}
          error={nicknameError}
          hint={
            nicknameSaved
              ? 'Pseudo enregistré ✔'
              : inRoom
                ? 'Le nouveau pseudo sera utilisé dans ton prochain salon.'
                : undefined
          }
          testID="profile-nickname-input"
        />
        <AppButton label="Enregistrer" variant="primary" size="sm" onPress={() => void saveNickname()} testID="profile-save" />

        <SectionTitle title="Mes statistiques" />
        <View style={styles.statsRow}>
          <StatTile label="Manches" value={stats.roundsPlayed} color={colors.white} />
          <StatTile label="Missions réussies" value={stats.roundsSurvived} color={colors.green} />
          <StatTile label="Fois grillé" value={stats.roundsLost} color={colors.danger} />
        </View>
        <View style={styles.statsRow}>
          <StatTile label="Joueurs grillés" value={stats.wordsFound} color={colors.orange} />
          <StatTile label="Points" value={stats.totalPoints} color={colors.gold} />
          <StatTile label="Record série" value={stats.bestStreak} color={colors.cream} />
        </View>

        {sessionStandings.length > 0 ? (
          <>
            <SectionTitle title="Classement de la session" subtitle={`${app.sessionResults.length} manche(s)`} />
            {sessionStandings.map((standing, index) => (
              <View key={standing.playerId} style={styles.standingRow}>
                <DisplayText size={18} color={index === 0 ? colors.gold : colors.textMuted}>
                  {`${index + 1}.`}
                </DisplayText>
                <Text style={styles.standingName} numberOfLines={1}>
                  {standing.nickname}
                </Text>
                <DisplayText size={18} color={colors.gold}>{`${standing.points} pts`}</DisplayText>
              </View>
            ))}
          </>
        ) : null}

        {stats.roundsPlayed > 0 ? (
          <AppButton label="Remettre les stats à zéro" size="sm" variant="ghost" onPress={() => setConfirmResetStats(true)} />
        ) : null}
      </Sheet>

      <ConfirmDialog
        visible={confirmResetStats}
        title="Remettre à zéro ?"
        message="Tes compteurs de manches, missions et points seront effacés de cet appareil."
        confirmLabel="Effacer"
        tone="danger"
        onCancel={() => setConfirmResetStats(false)}
        onConfirm={() => {
          setConfirmResetStats(false);
          void app.resetStats();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgDeep },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.lg, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(7, 6, 28, 0.6)',
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: spacing.md,
    flexShrink: 1,
  },
  profileName: { fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.text, flexShrink: 1 },
  crown: { fontSize: 18 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 2.5,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink },
  statusText: { fontFamily: fonts.display, fontSize: 12, paddingTop: 2, color: colors.textDark },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'center', maxWidth: THREAD_WIDTH + 20 },
  pitch: {
    flex: 1,
    backgroundColor: 'rgba(7, 6, 28, 0.55)',
    borderWidth: 2,
    borderColor: colors.lavender,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  pitchText: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.text },
  pitchStrong: { fontFamily: fonts.bodyBlack, color: colors.primary },
  thread: { width: '100%', maxWidth: THREAD_WIDTH, alignSelf: 'center', gap: spacing.md },
  bubbleLeft: { alignSelf: 'flex-start', width: '84%' },
  bubbleRight: { alignSelf: 'flex-end', width: '72%' },
  bubbleSmall: { alignSelf: 'flex-start', width: '58%' },
  strip: { marginHorizontal: -spacing.lg },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statTile: {
    flex: 1,
    backgroundColor: colors.panelRaised,
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: colors.ink,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  statLabel: { fontFamily: fonts.bodyBlack, fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  standingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  standingName: { fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.text, flex: 1 },
});
