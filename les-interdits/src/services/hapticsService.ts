import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Les retours haptiques n'existent que sur iOS/Android ; ailleurs (web) ils sont ignorés. */
const HAPTICS_SUPPORTED = Platform.OS === 'ios' || Platform.OS === 'android';

function fire(effect: () => Promise<void>): void {
  if (!HAPTICS_SUPPORTED) return;
  effect().catch((error: unknown) => {
    // Simulateur sans moteur haptique ou appareil sans vibreur : le jeu continue sans retour tactile.
    if (__DEV__) console.info('[haptics] indisponible :', error);
  });
}

/** Nouveau mot interdit ajouté à l'écran. */
export function triggerNewWordHaptic(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

/** Dernières secondes avant l'escalade : intensité croissante à l'approche du nouveau mot. */
export function triggerTickWarningHaptic(secondsLeft: number): void {
  const style = secondsLeft <= 1 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light;
  fire(() => Haptics.impactAsync(style));
}

export type RoundEndOutcome = 'victory' | 'defeat' | 'draw';

export function triggerRoundEndHaptic(outcome: RoundEndOutcome): void {
  const type =
    outcome === 'defeat'
      ? Haptics.NotificationFeedbackType.Error
      : outcome === 'victory'
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Warning;
  fire(() => Haptics.notificationAsync(type));
}

/** Mot de l'adversaire deviné, achat réussi, action validée. */
export function triggerSuccessHaptic(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** Mauvaise réponse ou action refusée. */
export function triggerFailureHaptic(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}
