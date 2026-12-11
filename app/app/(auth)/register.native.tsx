import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { SocialButtons } from '@/auth/components/SocialButtons';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const styles = useAuthStyles();
  const { colors, mode } = useTheme();

  const submit = async () => {
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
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
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={[styles.page, { flex: 0, flexGrow: 1 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Image
            source={mode === 'dark'
              ? require('../../assets/florascan-logo-dark.png')
              : require('../../assets/florascan-logo.png')}
            resizeMode="contain"
            style={{ height: 100, width: 320, marginBottom: 20 }}
          />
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
          <TextInput
            accessibilityLabel="Confirm password"
            onChangeText={setConfirmPassword}
            onSubmitEditing={() => void submit()}
            placeholder="Confirm password"
            placeholderTextColor={colors.mutedText}
            returnKeyType="done"
            secureTextEntry
            style={styles.input}
            value={confirmPassword}
          />
          {error ? (
            <ThemedText accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </ThemedText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => void submit()}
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

