import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { TopicPackId } from './game';

export type TopicsLibraryMode = 'browse' | 'pick';

export type RootStackParamList = {
  Onboarding: undefined;
  Home: undefined;
  Store: { highlightPackId?: TopicPackId } | undefined;
  TopicsLibrary: { mode: TopicsLibraryMode };
  HostLobby: undefined;
  /** autoJoin : rejoindre immédiatement (invitation par QR code ou lien). */
  JoinLobby: { initialCode?: string; autoJoin?: boolean } | undefined;
  DuelGame: undefined;
  RoundResult: { roundId: string };
};

export type RootStackScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
