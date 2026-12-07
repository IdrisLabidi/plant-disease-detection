import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useSegments } from 'expo-router';
import { useNetworkState } from 'expo-network';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Platform, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as ImagePicker from 'expo-image-picker';

import { AuthProvider } from '@/auth/AuthProvider';
import { ThemeProvider, useTheme } from '@/theme';

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void (async () => {
      try {
        const camera = await ImagePicker.getCameraPermissionsAsync();
        if (!camera.granted && camera.canAskAgain) {
          await ImagePicker.requestCameraPermissionsAsync();
        }
        const photos = await ImagePicker.getMediaLibraryPermissionsAsync();
        if (!photos.granted && photos.canAskAgain) {
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        }
      } catch (error) {
        console.warn('Unable to request photo permissions at startup:', error);
      }
    })();
  }, []);
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <RootNavigator />
          </QueryClientProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const theme = useTheme();
  const segments = useSegments();
  const { isConnected, isInternetReachable } = useNetworkState();
  const offline = isConnected === false || isInternetReachable === false;

  return (
    <SafeAreaView
      edges={segments[0] === '(tabs)' ? ['top', 'left', 'right'] : ['top', 'right', 'bottom', 'left']}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    >
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      {offline ? (
        <View
          accessibilityRole="alert"
          style={{ backgroundColor: theme.colors.warningSoft, padding: 8, alignItems: 'center' }}
        >
          <Text style={{ color: theme.colors.warning }}>You are offline</Text>
        </View>
      ) : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      />
    </SafeAreaView>
  );
}
