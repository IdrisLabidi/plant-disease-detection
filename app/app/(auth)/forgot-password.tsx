import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function ForgotPasswordScreen() {
  const { api } = useAuth();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const styles = useAuthStyles();
  const { colors } = useTheme();

  const submit = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await api.request<{ message: string }>(
        '/auth/password/forgot',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        },
        false,
      );
      setMessage('If an account exists, reset instructions were sent.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <ThemedText accessibilityRole="header" style={styles.title}>
          Reset password
        </ThemedText>
        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={colors.mutedText}
          style={styles.input}
          value={email}
        />
        {message ? <ThemedText accessibilityLiveRegion="polite">{message}</ThemedText> : null}
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={submit}
          style={styles.button}
        >
          {loading ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <ThemedText style={styles.buttonText}>Send reset link</ThemedText>
          )}
        </Pressable>
        <Link href="/(auth)/login" style={styles.link}>
          Back to sign in
        </Link>
      </View>
    </View>
  );
}

