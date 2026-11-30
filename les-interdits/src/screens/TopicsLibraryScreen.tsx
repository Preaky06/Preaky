import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Badge, Banner, Card, Chip, SectionTitle, Screen, TextField, uiStyles } from '../components/ui';
import { colors, difficultyMeta, fontSize, radius, spacing } from '../constants/theme';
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
        <Text style={styles.topicTitle} numberOfLines={2}>
          {locked ? '🔒 ' : ''}
          {topic.title}
        </Text>
        <Chip label={difficulty.label} color={difficulty.color} />
      </View>
      <Text style={styles.topicDescription}>{topic.description}</Text>
      <Text style={styles.topicMeta}>
        {topic.wordPool.length} mots interdits possibles · tirage différent pour chaque joueur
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

  const canCustom = app.entitlements.canUseCustomTopic;

  return (
    <Screen>
      {picking ? (
        <Banner tone="info" message="Choisis le sujet de la prochaine manche. Tes amis le découvriront au lancement." />
      ) : null}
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
          <Text style={styles.topicTitle}>🎲 Sujet aléatoire</Text>
          <Text style={styles.topicDescription}>
            Tiré parmi tes packs débloqués, sans répéter un sujet déjà joué dans ce salon.
            {currentChoice?.kind === 'random' ? ' ✔ sélectionné' : ''}
          </Text>
        </Pressable>
      ) : null}

      <SectionTitle title="👑 Sujets personnalisés" subtitle="Générateur réservé au Pass Hôte VIP" />
      {canCustom ? (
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
            hint="Le générateur crée un sujet et un vivier de mots : chaque joueur en reçoit 5 progressifs (1 initial + 4 d'escalade)."
            testID="custom-theme-input"
          />
          <AppButton
            label="Générer le sujet"
            variant="vip"
            onPress={() => void generate()}
            disabled={theme.trim().length < CUSTOM_THEME_MIN_LENGTH}
            testID="custom-generate"
          />
          {generated ? (
            <View style={styles.generated} testID="custom-generated">
              <View style={styles.topicHeader}>
                <Text style={styles.topicTitle}>{generated.title}</Text>
                <Chip
                  label={difficultyMeta[generated.difficulty].label}
                  color={difficultyMeta[generated.difficulty].color}
                />
              </View>
              <Text style={styles.topicDescription}>{generated.description}</Text>
              <Text style={styles.topicMeta}>
                Vivier de {generated.wordPool.length} mots · enregistré dans « Mes sujets »
              </Text>
              <AppButton
                label={revealWords ? 'Masquer les mots' : "Voir les mots (spoiler pour l'hôte)"}
                variant="ghost"
                size="sm"
                onPress={() => setRevealWords((value) => !value)}
              />
              {revealWords ? (
                <View style={uiStyles.wrapRow}>
                  {generated.wordPool.map((word) => (
                    <Chip key={word} label={word} color={colors.primary} />
                  ))}
                </View>
              ) : null}
              {picking ? (
                <AppButton
                  label="Utiliser ce sujet"
                  variant="vip"
                  onPress={() => choose({ kind: 'custom', topic: generated })}
                  testID="custom-use"
                />
              ) : null}
            </View>
          ) : null}
          {app.customTopics.length > 0 ? (
            <View style={styles.customList}>
              <Text style={styles.packName}>Mes sujets</Text>
              {app.customTopics.map((topic) => (
                <View key={topic.id} style={styles.customRow}>
                  <Text style={styles.customTitle} numberOfLines={1}>
                    {topic.title}
                    {isSelected(topic) ? ' ✔' : ''}
                  </Text>
                  {picking ? (
                    <AppButton
                      label="Choisir"
                      size="sm"
                      variant="vip"
                      onPress={() => choose({ kind: 'custom', topic })}
                    />
                  ) : null}
                  <AppButton
                    label="Suppr."
                    size="sm"
                    variant="ghost"
                    onPress={() => void app.deleteCustomTopic(topic.id)}
                  />
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      ) : (
        <Card tone="vip">
          <Text style={uiStyles.body}>
            Entre un thème libre (« Road trip en voiture », « Soirée raclette »…) et obtiens un sujet complet avec ses
            mots interdits progressifs.
          </Text>
          <AppButton label="Débloquer avec le Pass Hôte VIP" variant="vip" onPress={() => navigation.navigate('Store')} />
        </Card>
      )}

      {TOPIC_PACKS.map((pack) => {
        const unlocked = app.canUsePack(pack.id);
        const ownership = app.packOwnership(pack.id);
        return (
          <View key={pack.id} style={styles.packSection}>
            <View style={styles.packHeader}>
              <View style={uiStyles.flex}>
                <Text style={styles.packName}>{pack.name}</Text>
                <Text style={styles.packTagline}>{pack.tagline}</Text>
              </View>
              <Badge
                label={
                  ownership === 'free'
                    ? 'GRATUIT'
                    : ownership === 'owned'
                      ? 'ACHETÉ'
                      : ownership === 'vip'
                        ? 'VIP'
                        : pack.priceLabel
                }
                color={unlocked ? colors.success : colors.textMuted}
              />
            </View>
            {!unlocked ? (
              <AppButton
                label={`Débloquer (${pack.priceLabel})`}
                size="sm"
                variant="secondary"
                onPress={() => navigation.navigate('Store', { highlightPackId: pack.id })}
                testID={`unlock-${pack.id}`}
              />
            ) : null}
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
      <Text style={styles.footnote}>
        Les mots interdits restent secrets : chacun découvre les siens en jeu.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  packSection: { gap: spacing.sm },
  packHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginTop: spacing.sm },
  packName: { color: colors.text, fontSize: fontSize.subtitle, fontWeight: '900' },
  packTagline: { color: colors.textMuted, fontSize: fontSize.small },
  topicRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  topicRowSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  topicRowLocked: { opacity: 0.6 },
  topicHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  topicTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '800', flex: 1 },
  topicDescription: { color: colors.textMuted, fontSize: fontSize.small, lineHeight: 20 },
  topicMeta: { color: colors.textFaint, fontSize: fontSize.tiny, fontWeight: '600' },
  generated: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  customList: { gap: spacing.sm },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  customTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '700', flex: 1 },
  footnote: { color: colors.textFaint, fontSize: fontSize.tiny, textAlign: 'center' },
});
