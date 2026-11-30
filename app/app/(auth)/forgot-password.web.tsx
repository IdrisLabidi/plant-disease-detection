import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function ForgotPasswordScreen() {
  const { api } = useAuth();
  const { colors } = useTheme();
  const styles = useAuthStyles();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await api.request<{ message: string }>('/auth/password/forgot', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }),
      }, false);
      setMessage('If an account exists, reset instructions were sent.');
    } catch {
      setMessage('Unable to request a reset link right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  return (
    <View style={styles.page}>
      <View style={styles.webRecoveryCard}>
        <ThemedText accessibilityRole="header" style={styles.title}>Reset your password</ThemedText>
        <ThemedText style={styles.webRecoveryCopy}>Enter the email address for your account and we’ll send reset instructions if it exists.</ThemedText>
        <TextInput accessibilityLabel="Email" autoComplete="email" autoCapitalize="none" keyboardType="email-address" onChangeText={setEmail} placeholder="Email address" placeholderTextColor={colors.mutedText} style={styles.webInput} value={email} />
        {message ? <ThemedText accessibilityLiveRegion="polite">{message}</ThemedText> : null}
        <Pressable accessibilityRole="button" disabled={loading || !email.trim()} onPress={() => void submit()} style={styles.webRecoveryButton}>
          {loading ? <ActivityIndicator color={colors.onPrimary} /> : <ThemedText style={styles.webButtonText}>Send reset link</ThemedText>}
        </Pressable>
        <Link href="/(auth)/login" style={styles.link}>Back to sign in</Link>
      </View>
    </View>
  );
}
