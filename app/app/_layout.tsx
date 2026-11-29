import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import * as WebBrowser from 'expo-web-browser';

import { AuthProvider } from '@/auth/AuthProvider';
import { ThemeProvider, useTheme } from '@/theme';

WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <ThemeProvider>
      <AuthProvider>
        <QueryClientProvider client={queryClient}>
          <RootNavigator />
        </QueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      />
    </>
  );
}
