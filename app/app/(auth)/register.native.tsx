import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { SocialButtons } from '@/auth/components/SocialButtons';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const styles = useAuthStyles();
  const { colors } = useTheme();

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await register(email.trim(), password, displayName || undefined);
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <ThemedText accessibilityRole="header" style={styles.title}>
          Create account
        </ThemedText>
        <TextInput
          accessibilityLabel="Display name"
          onChangeText={setDisplayName}
          placeholder="Display name"
          placeholderTextColor={colors.mutedText}
          style={styles.input}
          value={displayName}
        />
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
        <TextInput
          accessibilityLabel="Password"
          onChangeText={setPassword}
          placeholder="Password (10+ characters)"
          placeholderTextColor={colors.mutedText}
          secureTextEntry
          style={styles.input}
          value={password}
        />
        {error ? (
          <ThemedText accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </ThemedText>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={submit}
          style={styles.button}
        >
          {loading ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <ThemedText style={styles.buttonText}>Create account</ThemedText>
          )}
        </Pressable>
        <Link href="/(auth)/login" style={styles.link}>
          Already have an account?
        </Link>
        <SocialButtons />
      </View>
    </View>
  );
}

