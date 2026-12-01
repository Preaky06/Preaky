import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { JOIN_LINK_PATH } from '../logic/gameRules';

/**
 * Adresse publique de la version web (facultative). Sans elle, la version web utilise l'adresse de la
 * page courante, ce qui suffit quand l'app est hébergée sur son propre domaine.
 */
const WEB_APP_URL = (process.env.EXPO_PUBLIC_WEB_APP_URL ?? '').trim();

/**
 * Lien d'invitation encodé dans le QR code du salon.
 * - Mobile : lien profond (`exp://…/--/rejoindre/LI-7KQ` dans Expo Go, `lesinterdits://rejoindre/LI-7KQ`
 *   dans un build), que l'appareil photo du téléphone ouvre directement dans l'app.
 * - Web : adresse de la page avec le code en fragment (`…#LI-7KQ`).
 */
export function buildJoinLink(code: string): string {
  if (Platform.OS === 'web') {
    const base =
      WEB_APP_URL ||
      (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '');
    return `${base.replace(/#.*$/, '')}#${code}`;
  }
  return Linking.createURL(`${JOIN_LINK_PATH}/${code}`);
}
