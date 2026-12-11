import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { SocialButtons } from '@/auth/components/SocialButtons.web';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const router = useRouter();
  const { colors, mode } = useTheme();
  const styles = useAuthStyles();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await register(email.trim(), password, displayName.trim() || undefined);
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.webPage}>
      <View style={styles.webPanel}>
        <View style={styles.webForm}>
          <ThemedText accessibilityRole="header" style={styles.webTitle}>Create your account</ThemedText>
          <ThemedText style={styles.webSubtitle}>Start identifying plant health issues with FloraScan.</ThemedText>
          <TextInput accessibilityLabel="Display name" autoComplete="name" onChangeText={setDisplayName} placeholder="Display name (optional)" placeholderTextColor={colors.mutedText} style={styles.webInput} value={displayName} />
          <TextInput accessibilityLabel="Email" autoComplete="email" autoCapitalize="none" keyboardType="email-address" onChangeText={setEmail} placeholder="Email address" placeholderTextColor={colors.mutedText} style={styles.webInput} value={email} />
          <TextInput accessibilityLabel="Password" autoComplete="new-password" onChangeText={setPassword} placeholder="Password (10+ characters)" placeholderTextColor={colors.mutedText} secureTextEntry style={styles.webInput} value={password} />
          <TextInput accessibilityLabel="Confirm password" autoComplete="new-password" onChangeText={setConfirmPassword} onSubmitEditing={() => void submit()} placeholder="Confirm password" placeholderTextColor={colors.mutedText} secureTextEntry style={styles.webInput} value={confirmPassword} />
          {error ? <ThemedText accessibilityLiveRegion="polite" style={styles.error}>{error}</ThemedText> : null}
          <Pressable accessibilityRole="button" disabled={loading} onPress={() => void submit()} style={styles.webButton}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <ThemedText style={styles.webButtonText}>Create account</ThemedText>}
          </Pressable>
          <SocialButtons />
          <Link href="/(auth)/login" style={styles.link}>Already have an account? Sign in</Link>
        </View>
      </View>
      <View style={styles.webBrandPanel}>
        <Image source={mode === 'dark' ? require('../../assets/florascan-logo-dark.png') : require('../../assets/florascan-logo.png')} resizeMode="contain" style={styles.webLogo} />
        <ThemedText style={styles.webBrandTitle}>A healthier garden starts here.</ThemedText>
        <ThemedText style={styles.webBrandCopy}>Get helpful plant health insights in one simple place.</ThemedText>
      </View>
    </View>
  );
}
