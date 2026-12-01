import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GameHeader } from '../components/GameHeader';
import { PackArt } from '../components/PackArt';
import { Polaroid } from '../components/Polaroid';
import { DisplayText, textStyles } from '../components/typography';
import { AppButton, Badge, Banner, Card, Chip, SectionTitle, Screen, TextField, uiStyles } from '../components/ui';
import { colors, difficultyMeta, fonts, radius, spacing, stroke, panelBackground } from '../constants/theme';
import {
  CUSTOM_THEME_MAX_LENGTH,
  CUSTOM_THEME_MIN_LENGTH,
  generateCustomTopic,
  getTopicsByPack,
  TOPIC_PACKS,
} from '../data/topics';
import { useAppStore } from '../hooks/useAppStore';
import { useLesInterditsRoom } from '../hooks/useLesInterditsRoom';
import type { Topic, TopicChoice } from '../types/game';
import type { RootStackScreenProps } from '../types/navigation';

function TopicRow({
  topic,
  locked,
  selected,
  onPress,
}: {
  topic: Topic;
  locked: boolean;
  selected: boolean;
  onPress?: () => void;
}): ReactElement {
  const difficulty = difficultyMeta[topic.difficulty];
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected, disabled: locked }}
      testID={`topic-${topic.id}`}
      style={({ pressed }) => [
        styles.topicRow,
        selected && styles.topicRowSelected,
        locked && styles.topicRowLocked,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.topicHeader}>
        <DisplayText size={16} style={uiStyles.flex}>
          {`${locked ? '🔒 ' : ''}${topic.title}`}
        </DisplayText>
        <Chip label={difficulty.label} color={difficulty.color} />
      </View>
      <Text style={textStyles.muted}>{topic.description}</Text>
      <Text style={textStyles.tiny}>
        {topic.wordPool.length} mots à faire deviner · un par manche
        {selected ? ' · ✔ sélectionné' : ''}
      </Text>
    </Pressable>
  );
}

export function TopicsLibraryScreen({ navigation, route }: RootStackScreenProps<'TopicsLibrary'>): ReactElement {
  const app = useAppStore();
  const room = useLesInterditsRoom();
  const picking = route.params.mode === 'pick' && room.isHost && room.isActive;
  const currentChoice = room.hostSettings?.topicChoice ?? null;
  const [theme, setTheme] = useState('');
  const [generated, setGenerated] = useState<Topic | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [revealWords, setRevealWords] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isSelected = (topic: Topic): boolean =>
    currentChoice !== null &&
    ((currentChoice.kind === 'fixed' && currentChoice.topicId === topic.id) ||
      (currentChoice.kind === 'custom' && currentChoice.topic.id === topic.id));

  const choose = (choice: TopicChoice) => {
    const result = room.setTopicChoice(choice);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    navigation.goBack();
  };

  const generate = async () => {
    setGenerationError(null);
    try {
      const topic = generateCustomTopic(theme);
      setGenerated(topic);
      setRevealWords(false);
      const saved = await app.saveCustomTopic(topic);
      if (!saved.ok) setGenerationError(saved.error);
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : String(error));
    }
  };


  return (
    <Screen header={<GameHeader title={picking ? 'Choisir un thème' : 'Thèmes'} onBack={() => navigation.goBack()} />}>
      {picking ? (
        <Banner tone="info" message="Choisis le thème de la prochaine manche. Tes amis le découvriront au lancement." />
      ) : null}

      <Card testID="progress-card">
        <View style={styles.progressRow}>
          <DisplayText size={26} color={colors.primary} outline testID="progress-points">
            {`${app.progress.points} pts`}
          </DisplayText>
          <Text style={[textStyles.muted, uiStyles.flex, styles.progressText]}>
            {app.nextUnlock
              ? `« ${app.nextUnlock.shortName} » s’ouvre à ${app.nextUnlock.unlockAt} pts`
              : 'Toutes les collections sont ouvertes !'}
          </Text>
        </View>
        {app.nextUnlock ? (
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.min(100, (app.progress.points / app.nextUnlock.unlockAt) * 100)}%` },
              ]}
            />
          </View>
        ) : null}
        <Text style={textStyles.tiny}>
          Chaque point gagné en partie compte, que tu devines ou que tu fasses deviner. Ce sont les collections de
          l'hôte qui comptent : tes amis n'ont rien à débloquer pour rejoindre.
        </Text>
      </Card>
      {actionError ? <Banner tone="danger" message={actionError} actionLabel="OK" onAction={() => setActionError(null)} /> : null}

      {picking ? (
        <Pressable
          onPress={() => choose({ kind: 'random' })}
          accessibilityRole="button"
          testID="topic-random"
          style={({ pressed }) => [
            styles.topicRow,
            currentChoice?.kind === 'random' && styles.topicRowSelected,
            pressed && styles.pressed,
          ]}
        >
          <DisplayText size={18}>🎲 Thème aléatoire</DisplayText>
          <Text style={textStyles.muted}>
            Tiré parmi tes collections ouvertes, sans répéter un thème déjà joué dans ce salon.
            {currentChoice?.kind === 'random' ? ' ✔ sélectionné' : ''}
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.packHeader}>
        <Polaroid caption="Perso" width={96} rotate={-4} fastenerColor={colors.gold}>
          <PackArt origin="custom" width={69} />
        </Polaroid>
        <View style={uiStyles.flex}>
          <SectionTitle title="Thèmes personnalisés" subtitle="Crée ton propre thème, gratuitement" />
        </View>
      </View>
      <Card tone="vip">
          <TextField
            label="Ton thème libre"
            value={theme}
            onChangeText={(value) => {
              setTheme(value);
              setGenerationError(null);
            }}
            placeholder="Ex. Road trip en voiture, Soirée raclette…"
            maxLength={CUSTOM_THEME_MAX_LENGTH}
            autoCapitalize="sentences"
            returnKeyType="done"
            onSubmitEditing={() => void generate()}
            error={generationError}
            hint="Le thème est affiché à tous comme indice ; chaque manche tire dans son vivier un mot à faire deviner."
            testID="custom-theme-input"
          />
          <AppButton
            label="Générer le thème"
            variant="vip"
            onPress={() => void generate()}
            disabled={theme.trim().length < CUSTOM_THEME_MIN_LENGTH}
            testID="custom-generate"
          />
          {generated ? (
            <View style={styles.generated} testID="custom-generated">
              <View style={styles.topicHeader}>
                <DisplayText size={18} color={colors.textDark} style={uiStyles.flex}>
                  {generated.title}
                </DisplayText>
                <Chip
                  label={difficultyMeta[generated.difficulty].label}
                  color={difficultyMeta[generated.difficulty].color}
                />
              </View>
              <Text style={textStyles.darkMuted}>{generated.description}</Text>
              <Text style={styles.generatedMeta}>
                Vivier de {generated.wordPool.length} mots · enregistré dans « Mes thèmes »
              </Text>
              <AppButton
                label={revealWords ? 'Masquer les mots' : 'Voir les mots (spoiler)'}
                variant="ghost"
                size="sm"
                onPress={() => setRevealWords((value) => !value)}
              />
              {revealWords ? (
                <View style={uiStyles.wrapRow}>
                  {generated.wordPool.map((word) => (
                    <Chip key={word} label={word} color={colors.danger} />
                  ))}
                </View>
              ) : null}
              {picking ? (
                <AppButton
                  label="Utiliser ce thème"
                  variant="primary"
                  onPress={() => choose({ kind: 'custom', topic: generated })}
                  testID="custom-use"
                />
              ) : null}
            </View>
          ) : null}
          {app.customTopics.length > 0 ? (
            <View style={styles.customList}>
              <DisplayText size={16}>Mes thèmes</DisplayText>
              {app.customTopics.map((topic) => (
                <View key={topic.id} style={styles.customRow}>
                  <Text style={styles.customTitle} numberOfLines={1}>
                    {topic.title}
                    {isSelected(topic) ? ' ✔' : ''}
                  </Text>
                  {picking ? (
                    <AppButton label="Choisir" size="sm" variant="primary" onPress={() => choose({ kind: 'custom', topic })} />
                  ) : null}
                  <AppButton label="✕" size="sm" variant="ghost" onPress={() => void app.deleteCustomTopic(topic.id)} />
                </View>
              ))}
            </View>
          ) : null}
        </Card>

      {TOPIC_PACKS.map((pack, index) => {
        const status = app.packStatus(pack.id);
        const unlocked = status.unlocked;
        return (
          <View key={pack.id} style={styles.packSection}>
            <View style={styles.packHeader}>
              <Polaroid caption={pack.shortName} width={96} rotate={index % 2 === 0 ? 3 : -3} fastenerColor={colors.danger}>
                <PackArt origin={pack.id} width={69} locked={!unlocked} />
              </Polaroid>
              <View style={styles.packInfo}>
                <Badge label={unlocked ? 'OUVERT' : `🔒 ${status.unlockAt} PTS`} color={unlocked ? colors.green : colors.cream} />
                <DisplayText size={18} shadow>
                  {pack.name}
                </DisplayText>
                <Text style={textStyles.muted}>{pack.tagline}</Text>
                {!unlocked ? (
                  <Text style={styles.lockHint} testID={`locked-${pack.id}`}>
                    Encore {status.missing} pt{status.missing > 1 ? 's' : ''} à gagner en jouant
                  </Text>
                ) : null}
              </View>
            </View>
            {getTopicsByPack(pack.id).map((topic) => (
              <TopicRow
                key={topic.id}
                topic={topic}
                locked={!unlocked}
                selected={isSelected(topic)}
                onPress={picking && unlocked ? () => choose({ kind: 'fixed', topicId: topic.id }) : undefined}
              />
            ))}
          </View>
        );
      })}
      <Text style={[textStyles.tiny, styles.center]}>Les mots restent secrets : seul l'orateur découvre le sien, en jeu.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.98 }] },
  center: { textAlign: 'center' },
  packSection: { gap: spacing.sm },
  packHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.md },
  packInfo: { flex: 1, gap: spacing.xs },
  topicRow: {
    backgroundColor: panelBackground,
    borderRadius: radius.md,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: colors.ink,
    padding: spacing.md,
    gap: spacing.xs,
  },
  topicRowSelected: { backgroundColor: '#322C82', borderColor: colors.ink },
  topicRowLocked: { opacity: 0.6 },
  topicHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  generated: {
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: stroke.border,
    borderBottomWidth: 6,
    borderColor: colors.ink,
    padding: spacing.md,
    gap: spacing.sm,
  },
  generatedMeta: { fontFamily: fonts.bodyBlack, fontSize: 12, color: colors.textDarkMuted },
  customList: { gap: spacing.sm },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  customTitle: { fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.text, flex: 1 },
  lockHint: { fontFamily: fonts.bodyBlack, fontSize: 13, color: colors.primary },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  progressText: { textAlign: 'right' },
  track: {
    height: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.bgDeep,
    borderWidth: stroke.border,
    borderColor: colors.ink,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.primary },
});
