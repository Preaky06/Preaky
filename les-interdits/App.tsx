// Import graisse par graisse : seules les 4 polices utilisées sont embarquées dans l'app.
import { LuckiestGuy_400Regular } from '@expo-google-fonts/luckiest-guy/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingView } from './src/components/ui';
import { colors, navigationTheme } from './src/constants/theme';
import { AppStoreProvider, useAppStore } from './src/hooks/useAppStore';
import { RoomProvider } from './src/hooks/useLesInterditsRoom';
import { parseJoinLink } from './src/logic/gameRules';
import { DuelGameScreen } from './src/screens/DuelGameScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { HostLobbyScreen } from './src/screens/HostLobbyScreen';
import { JoinLobbyScreen } from './src/screens/JoinLobbyScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { RoundResultScreen } from './src/screens/RoundResultScreen';
import { StoreScreen } from './src/screens/StoreScreen';
import { TopicsLibraryScreen } from './src/screens/TopicsLibraryScreen';
import type { RootStackParamList } from './src/types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

/**
 * Invitation par QR code ou lien : ouvre l'écran Rejoindre avec le code et rejoint automatiquement.
 * Un joueur sans pseudo passe d'abord par l'onboarding ; l'invitation est conservée en attendant.
 */
function useJoinLinkNavigation(profileReady: boolean, navigationTick: number): void {
  const url = Linking.useURL();
  const handledUrl = useRef<string | null>(null);
  const [pendingCode, setPendingCode] = useState<string | null>(null);

  useEffect(() => {
    if (!url || url === handledUrl.current) return;
    handledUrl.current = url;
    const code = parseJoinLink(url);
    if (code) setPendingCode(code);
  }, [url]);

  useEffect(() => {
    if (!pendingCode || !profileReady || !navigationRef.isReady()) return;
    if (navigationRef.getCurrentRoute()?.name === 'Onboarding') return;
    navigationRef.navigate('JoinLobby', { initialCode: pendingCode, autoJoin: true });
    setPendingCode(null);
  }, [pendingCode, profileReady, navigationTick]);
}

function RootNavigator(): ReactElement {
  const { hydrated, profile } = useAppStore();
  const [navigationTick, setNavigationTick] = useState(0);
  useJoinLinkNavigation(hydrated && profile !== null, navigationTick);
  if (!hydrated) return <LoadingView label="Chargement…" />;
  const bump = () => setNavigationTick((tick) => tick + 1);
  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme}
      documentTitle={{ formatter: () => 'Mine de rien' }}
      onReady={bump}
      onStateChange={bump}
    >
      <Stack.Navigator
        initialRouteName={profile ? 'Home' : 'Onboarding'}
        screenOptions={{
          // Chaque écran dessine son propre en-tête de jeu (GameHeader) sur le fond rouge et noir.
          headerShown: false,
          contentStyle: { backgroundColor: colors.bgDeep },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Store" component={StoreScreen} />
        <Stack.Screen name="TopicsLibrary" component={TopicsLibraryScreen} />
        <Stack.Screen name="HostLobby" component={HostLobbyScreen} />
        <Stack.Screen name="JoinLobby" component={JoinLobbyScreen} />
        <Stack.Screen name="DuelGame" component={DuelGameScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="RoundResult" component={RoundResultScreen} options={{ gestureEnabled: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function FontGate(): ReactElement | null {
  const [loaded, error] = useFonts({
    LuckiestGuy_400Regular,
    Nunito_600SemiBold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  // En cas d'échec de chargement, l'app continue avec les polices système plutôt que de bloquer.
  if (!loaded && !error) return null;
  return (
    <AppStoreProvider>
      <RoomProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </RoomProvider>
    </AppStoreProvider>
  );
}

export default function App(): ReactElement {
  return (
    <SafeAreaProvider>
      <FontGate />
    </SafeAreaProvider>
  );
}
