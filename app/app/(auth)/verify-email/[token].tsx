import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { api } = useAuth();
  const router = useRouter();
  const [message, setMessage] = useState('Verifying...');
  const theme = useTheme();
  const styles = useThemeStyles((current) => StyleSheet.create({
    page: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: current.spacing.lg,
      padding: current.spacing.lg,
      backgroundColor: current.colors.background,
    },
    message: { fontSize: current.typography.heading, textAlign: 'center', color: current.colors.text },
    button: {
      backgroundColor: current.colors.primary,
      minHeight: 48,
      borderRadius: current.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: current.spacing.xl,
    },
    buttonText: { color: current.colors.onPrimary, fontWeight: '700' },
  }));

  useEffect(() => {
    void api
      .request(
        '/auth/email/verify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        },
        false,
      )
      .then(() => setMessage('Email verified.'))
      .catch(() => setMessage('The verification link is invalid or expired.'));
  }, [api, token]);

  return (
    <View style={styles.page}>
      {message === 'Verifying...' ? <ActivityIndicator color={theme.colors.primary} /> : null}
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {message}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace('/(auth)/login')}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Continue</Text>
      </Pressable>
    </View>
  );
}

