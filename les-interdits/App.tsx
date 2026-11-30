import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingView } from './src/components/ui';
import { colors, navigationTheme } from './src/constants/theme';
import { AppStoreProvider, useAppStore } from './src/hooks/useAppStore';
import { RoomProvider } from './src/hooks/useLesInterditsRoom';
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

function RootNavigator(): ReactElement {
  const { hydrated, profile } = useAppStore();
  if (!hydrated) {
    return (
      <View style={styles.splash}>
        <LoadingView label="Chargement des Interdits…" />
      </View>
    );
  }
  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName={profile ? 'Home' : 'Onboarding'}
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: colors.background },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false, title: 'Accueil' }} />
        <Stack.Screen name="Store" component={StoreScreen} options={{ title: 'Boutique' }} />
        <Stack.Screen name="TopicsLibrary" component={TopicsLibraryScreen} options={{ title: 'Bibliothèque de sujets' }} />
        <Stack.Screen name="HostLobby" component={HostLobbyScreen} options={{ title: 'Mon salon' }} />
        <Stack.Screen name="JoinLobby" component={JoinLobbyScreen} options={{ title: 'Rejoindre' }} />
        <Stack.Screen
          name="DuelGame"
          component={DuelGameScreen}
          options={{ headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="RoundResult"
          component={RoundResultScreen}
          options={{ headerShown: false, gestureEnabled: false }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App(): ReactElement {
  return (
    <SafeAreaProvider>
      <AppStoreProvider>
        <RoomProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </RoomProvider>
      </AppStoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: colors.background },
});
