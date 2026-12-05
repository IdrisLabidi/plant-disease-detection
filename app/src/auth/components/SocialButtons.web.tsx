import { faFacebook, faGoogle } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '../AuthProvider';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

export function SocialButtons() {
  const { socialLogin } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const [loading, setLoading] = useState<'google' | 'facebook' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const styles = useThemeStyles((theme) => StyleSheet.create({
    container: { gap: theme.spacing.md },
    divider: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    line: { flex: 1, height: 1, backgroundColor: theme.colors.subtleBorder },
    dividerText: { color: theme.colors.mutedText },
    button: {
      minHeight: 48,
      borderRadius: theme.radius.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonContents: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    buttonText: { color: theme.colors.text, fontWeight: '700' },
    error: { color: theme.colors.danger, textAlign: 'center' },
  }));

  const signIn = async (provider: 'google' | 'facebook') => {
    setLoading(provider);
    setError(null);
    try {
      await socialLogin(provider);
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Social sign-in failed');
    } finally {
      setLoading(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.dividerText}>Or continue with</Text>
        <View style={styles.line} />
      </View>
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
      {(['google', 'facebook'] as const).map((provider) => (
        <Pressable
          accessibilityRole="button"
          disabled={loading !== null}
          key={provider}
          onPress={() => void signIn(provider)}
          style={styles.button}
        >
          {loading === provider ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.buttonContents}>
              <FontAwesomeIcon icon={provider === 'google' ? faGoogle : faFacebook} color={colors.mutedText} />
              <Text style={styles.buttonText}>Continue with {provider === 'google' ? 'Google' : 'Facebook'}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}
