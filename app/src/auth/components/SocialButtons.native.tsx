import { useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { faGoogle, faFacebook } from '@fortawesome/free-brands-svg-icons';

import { useAuth } from '../AuthProvider';
import { ThemedText as Text, useThemeStyles, useTheme } from '@/theme';


export function SocialButtons() {
  const { socialLogin } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { colors } = useTheme();
  const styles = useThemeStyles((theme) => StyleSheet.create({
    buttons: { gap: theme.spacing.md },
    button: {
      minHeight: 48,
      borderRadius: theme.radius.sm,
      borderWidth: 1,
      color: theme.colors.text,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: { color: theme.colors.text, fontWeight: '700' },
    error: { color: theme.colors.danger, textAlign: 'center' },
  }));

  const signIn = async (provider: 'google' | 'facebook') => {
    setLoading(provider);
    setError(null);
    try {
      await socialLogin(provider);
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Social login failed');
    } finally {
      setLoading(null);
    }
  };

  return (
    <View style={styles.buttons}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5}}>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.text}}/>
        <Text accessibilityRole="header" style={styles.label}>
          Or sign in with
        </Text>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.text}}/>
      </View>

      
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={loading !== null}
        onPress={() => void signIn('google')}
        style={styles.button}
      >
        {loading === 'google' ? (
          <ActivityIndicator />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <FontAwesomeIcon icon={faGoogle} color={colors.mutedText} />
            <Text style={styles.label}>Google</Text>
          </View>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={loading !== null}
        onPress={() => void signIn('facebook')}
        style={styles.button}
      >
        {loading === 'facebook' ? (
          <ActivityIndicator />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <FontAwesomeIcon icon={faFacebook} color={colors.mutedText} />
            <Text style={styles.label}>Facebook</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}
