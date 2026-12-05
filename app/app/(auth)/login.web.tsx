import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, TextInput, View } from 'react-native';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { SocialButtons } from '@/auth/components/SocialButtons.web';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function LoginScreen() {
  const { login } = useAuth();
  const router = useRouter();
  const { colors, mode } = useTheme();
  const styles = useAuthStyles();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password);
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.webPage}>
      <View style={styles.webPanel}>
        <View style={styles.webForm}>
          <ThemedText accessibilityRole="header" style={styles.webTitle}>Welcome back</ThemedText>
          <ThemedText style={styles.webSubtitle}>Sign in to continue to FloraScan.</ThemedText>
          <TextInput accessibilityLabel="Email" autoComplete="email" autoCapitalize="none" keyboardType="email-address" onChangeText={setEmail} placeholder="Email address" placeholderTextColor={colors.mutedText} style={styles.webInput} value={email} />
          <TextInput accessibilityLabel="Password" autoComplete="current-password" onChangeText={setPassword} onSubmitEditing={() => void submit()} placeholder="Password" placeholderTextColor={colors.mutedText} secureTextEntry style={styles.webInput} value={password} />
          {error ? <ThemedText accessibilityLiveRegion="polite" style={styles.error}>{error}</ThemedText> : null}
          <Pressable accessibilityRole="button" disabled={loading} onPress={() => void submit()} style={styles.webButton}>
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <ThemedText style={styles.webButtonText}>Sign in</ThemedText>}
          </Pressable>
          <View style={styles.webLinks}>
            <Link href="/(auth)/forgot-password" style={styles.link}>Forgot password?</Link>
            <Link href="/(auth)/register" style={styles.link}>Create account</Link>
          </View>
          <SocialButtons />
        </View>
      </View>
      <View style={styles.webBrandPanel}>
        <Image source={mode === 'dark' ? require('../../assets/florascan-logo-dark.png') : require('../../assets/florascan-logo.png')} resizeMode="contain" style={styles.webLogo} />
        <ThemedText style={styles.webBrandTitle}>Know your plants better.</ThemedText>
        <ThemedText style={styles.webBrandCopy}>Identify plant diseases and get back to caring for a healthier garden.</ThemedText>
      </View>
    </View>
  );
}
