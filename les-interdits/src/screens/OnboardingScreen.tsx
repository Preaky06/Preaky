import { useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RulesContent } from '../components/RulesContent';
import { AppButton, Screen, TextField } from '../components/ui';
import { NICKNAME_MAX_LENGTH } from '../constants/game';
import { colors, fontSize, spacing } from '../constants/theme';
import { useAppStore } from '../hooks/useAppStore';
import type { RootStackScreenProps } from '../types/navigation';

export function OnboardingScreen({ navigation }: RootStackScreenProps<'Onboarding'>): ReactElement {
  const { saveNickname, profile } = useAppStore();
  const [step, setStep] = useState<'rules' | 'nickname'>('rules');
  const [nickname, setNickname] = useState(profile?.nickname ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    const result = await saveNickname(nickname);
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  if (step === 'rules') {
    return (
      <Screen
        edges={['top', 'bottom', 'left', 'right']}
        footer={
          <AppButton
            label="J'ai compris, je choisis mon pseudo"
            size="lg"
            onPress={() => setStep('nickname')}
            testID="onboarding-next"
          />
        }
      >
        <View style={styles.hero}>
          <Text style={styles.kicker}>JEU DE DUEL PSYCHOLOGIQUE</Text>
          <Text style={styles.title}>Les Interdits</Text>
          <Text style={styles.tagline}>
            Parle librement… sans jamais prononcer tes mots interdits. Et démasque ceux de tes adversaires.
          </Text>
        </View>
        <RulesContent />
      </Screen>
    );
  }

  return (
    <Screen
      edges={['top', 'bottom', 'left', 'right']}
      footer={
        <>
          <AppButton
            label="C'est parti !"
            size="lg"
            onPress={() => void submit()}
            loading={saving}
            testID="onboarding-submit"
          />
          <AppButton label="Revoir les règles" variant="ghost" onPress={() => setStep('rules')} />
        </>
      }
    >
      <View style={styles.hero}>
        <Text style={styles.title}>Ton pseudo</Text>
        <Text style={styles.tagline}>
          Il s'affiche dans le salon et au classement. Tu pourras le changer depuis l'accueil.
        </Text>
      </View>
      <TextField
        label="Pseudo"
        value={nickname}
        onChangeText={(value) => {
          setNickname(value);
          setError(null);
        }}
        placeholder="Ex. Léa, Max, La Fouine…"
        maxLength={NICKNAME_MAX_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        error={error}
        hint={`${nickname.trim().length}/${NICKNAME_MAX_LENGTH} caractères`}
        testID="onboarding-nickname"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm, paddingTop: spacing.xl },
  kicker: { color: colors.primary, fontSize: fontSize.tiny, fontWeight: '900', letterSpacing: 2 },
  title: { color: colors.text, fontSize: fontSize.hero, fontWeight: '900' },
  tagline: { color: colors.textMuted, fontSize: fontSize.body, lineHeight: 24 },
});
