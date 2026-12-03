import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { Provider as ReduxProvider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { store } from './src/store';
import { queryClient, setupReactQueryManagers } from './src/lib/queryClient';
import { linking } from './src/navigation/linking';
import { navigationRef } from './src/navigation/navigationRef';
import RootNavigator from './src/navigation/RootNavigator';
import { setupSocketAutoReconnect, connectSockets, disconnectSockets } from './src/lib/socket';
import { AppToast, ErrorBoundary, OfflineBanner } from './src/components';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    JetBrainsMono_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    const cleanupQueryManagers = setupReactQueryManagers();
    const cleanupSockets = setupSocketAutoReconnect(queryClient);

    connectSockets().catch((err) => {
      console.warn('[App] Initial socket connection error:', err);
    });

    return () => {
      cleanupQueryManagers();
      cleanupSockets();
      disconnectSockets();
    };
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <ReduxProvider store={store}>
          <QueryClientProvider client={queryClient}>
            <OfflineBanner />
            <NavigationContainer ref={navigationRef} linking={linking}>
              <RootNavigator />
              <StatusBar style="dark" />
            </NavigationContainer>
            <AppToast />
          </QueryClientProvider>
        </ReduxProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
