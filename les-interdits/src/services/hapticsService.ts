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

/** Mot à faire deviner reçu en début de manche, ou alerte importante. */
export function triggerAlertHaptic(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

/** Dernières secondes du chrono : intensité croissante à l'approche de la fin. */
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

/** Mot d'un adversaire deviné, achat réussi, action validée. */
export function triggerSuccessHaptic(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** Mauvaise réponse ou action refusée. */
export function triggerFailureHaptic(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}
