import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { api } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useAuthStyles();
  const [message, setMessage] = useState('Verifying your email…');
  const [verified, setVerified] = useState(false);
  useEffect(() => {
    let active = true;
    void api.request('/auth/email/verify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
    }, false).then(() => {
      if (active) { setMessage('Email verified.'); setVerified(true); }
    }).catch(() => {
      if (active) { setMessage('The verification link is invalid or expired.'); setVerified(true); }
    });
    return () => { active = false; };
  }, [api, token]);
  return (
    <View style={styles.page}>
      <View style={styles.webVerificationCard}>
        {!verified ? <ActivityIndicator color={colors.primary} /> : null}
        <ThemedText accessibilityLiveRegion="polite" style={styles.webMessage}>{message}</ThemedText>
        {verified ? <Pressable accessibilityRole="button" onPress={() => router.replace('/(auth)/login')} style={styles.webVerificationButton}><ThemedText style={styles.webButtonText}>Continue to sign in</ThemedText></Pressable> : null}
      </View>
    </View>
  );
}
