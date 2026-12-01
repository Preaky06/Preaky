import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { JOIN_LINK_PATH } from '../logic/gameRules';

/**
 * Adresse publique de la version web (facultative, ex. https://les-interdits.onrender.com).
 * Quand elle est définie, le QR code ouvre le site sur tous les appareils : un ami sans l'app joue
 * depuis son navigateur. Sans elle, la version web utilise l'adresse de la page courante.
 */
const WEB_APP_URL = (process.env.EXPO_PUBLIC_WEB_APP_URL ?? '').trim();

/**
 * Lien d'invitation encodé dans le QR code du salon.
 * - Site public configuré : `https://…#LI-7KQ`, quel que soit l'appareil de l'hôte.
 * - Web : adresse de la page avec le code en fragment (`…#LI-7KQ`).
 * - Mobile sans site public : lien profond (`exp://…/--/rejoindre/LI-7KQ` dans Expo Go,
 *   `lesinterdits://rejoindre/LI-7KQ` dans un build), ouvert directement dans l'app.
 */
export function buildJoinLink(code: string): string {
  if (WEB_APP_URL) return `${WEB_APP_URL.replace(/#.*$/, '')}#${code}`;
  if (Platform.OS === 'web') {
    const base = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    return `${base.replace(/#.*$/, '')}#${code}`;
  }
  return Linking.createURL(`${JOIN_LINK_PATH}/${code}`);
}
