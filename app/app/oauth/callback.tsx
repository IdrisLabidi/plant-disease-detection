import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { ThemedText as Text, useThemeStyles } from '@/theme';

export default function OAuthCallbackScreen() {
  const styles = useThemeStyles((theme) => StyleSheet.create({
    page: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.md,
      backgroundColor: theme.colors.background,
    },
  }));

  useEffect(() => {
    if (typeof window !== 'undefined') {
      WebBrowser.maybeCompleteAuthSession();
    }
  }, []);

  return (
    <View style={styles.page}>
      <ActivityIndicator accessibilityLabel="Completing sign-in" />
      <Text>Completing sign-in...</Text>
    </View>
  );
}

