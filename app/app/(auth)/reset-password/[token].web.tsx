import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { api } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useAuthStyles();
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await api.request('/auth/password/reset', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, new_password: password }),
      }, false);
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
      <View style={styles.webRecoveryCard}>
        <ThemedText accessibilityRole="header" style={styles.title}>Choose a new password</ThemedText>
        <ThemedText style={styles.webRecoveryCopy}>Use a new password to get back into your account.</ThemedText>
        <TextInput accessibilityLabel="New password" autoComplete="new-password" onChangeText={setPassword} onSubmitEditing={() => void submit()} placeholder="New password (10+ characters)" placeholderTextColor={colors.mutedText} secureTextEntry style={styles.webInput} value={password} />
        {message ? <ThemedText accessibilityLiveRegion="polite">{message}</ThemedText> : null}
        <Pressable accessibilityRole="button" disabled={loading || password.length < 10} onPress={() => void submit()} style={styles.webRecoveryButton}>
          {loading ? <ActivityIndicator color={colors.onPrimary} /> : <ThemedText style={styles.webButtonText}>Reset password</ThemedText>}
        </Pressable>
      </View>
    </View>
  );
}
