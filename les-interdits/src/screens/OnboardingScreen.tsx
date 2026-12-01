import { useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Logo } from '../components/Logo';
import { Mascot } from '../components/Mascot';
import { RulesContent } from '../components/RulesContent';
import { DisplayText, textStyles } from '../components/typography';
import { AppButton, Screen, TextField } from '../components/ui';
import { NICKNAME_MAX_LENGTH } from '../constants/game';
import { spacing } from '../constants/theme';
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
        footer={
          <AppButton label="J'ai compris !" size="lg" onPress={() => setStep('nickname')} testID="onboarding-next" />
        }
      >
        <View style={styles.hero}>
          <Logo size={48} />
          <Mascot size={140} mood="happy" />
          <Text style={[textStyles.bodyStrong, styles.center]}>
            Un sujet de discussion, un mot secret tiré du sujet. Glisse-le au moins 3 fois dans la conversation, l'air
            de rien… et grille les autres avant qu'ils ne te grillent.
          </Text>
        </View>
        <RulesContent />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          <AppButton label="C'est parti !" size="lg" onPress={() => void submit()} loading={saving} testID="onboarding-submit" />
          <AppButton label="Revoir les règles" variant="ghost" size="sm" onPress={() => setStep('rules')} />
        </>
      }
    >
      <View style={styles.hero}>
        <Mascot size={150} mood="suspicious" />
        <DisplayText size={34} outline shadow align="center">
          Ton pseudo
        </DisplayText>
        <Text style={[textStyles.muted, styles.center]}>
          Il s'affiche dans le salon et au classement. Tu pourras le changer depuis ton profil.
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
  hero: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.md },
  center: { textAlign: 'center' },
});
