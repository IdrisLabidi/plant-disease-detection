import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { api } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const styles = useAuthStyles();
  const { colors } = useTheme();

  const submit = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await api.request(
        '/auth/password/reset',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, new_password: password }),
        },
        false,
      );
      setMessage('Password reset. You can now sign in.');
      router.replace('/(auth)/login');
    } catch {
      setMessage('The reset link is invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <ThemedText accessibilityRole="header" style={styles.title}>
          Choose a new password
        </ThemedText>
        <TextInput
          accessibilityLabel="New password"
          onChangeText={setPassword}
          placeholder="New password"
          placeholderTextColor={colors.mutedText}
          secureTextEntry
          style={styles.input}
          value={password}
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
            <ThemedText style={styles.buttonText}>Reset password</ThemedText>
          )}
        </Pressable>
      </View>
    </View>
  );
}

