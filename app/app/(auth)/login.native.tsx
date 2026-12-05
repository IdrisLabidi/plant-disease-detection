import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View, Image } from 'react-native';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { faEye, faEyeSlash } from '@fortawesome/free-regular-svg-icons';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { SocialButtons } from '@/auth/components/SocialButtons';
import { ThemedText, useAuthStyles, useTheme } from '@/theme';

export default function LoginScreen() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const styles = useAuthStyles();
  const { colors, mode } = useTheme();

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
    <View style={styles.page}>
      <View style={styles.card}>
         <Image source={mode === 'dark' ? require('../../assets/florascan-logo-dark.png') : require('../../assets/florascan-logo.png')} 
            resizeMode='contain' 
            style={{ height: 100, width:320, marginBottom: 20 }}
          />
        <ThemedText accessibilityRole="header" style={styles.title}>
          Sign in
        </ThemedText>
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
        <View>
          <TextInput
            accessibilityLabel="Password"
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={colors.mutedText}
            secureTextEntry={!showPassword}
            style={styles.input}
            value={password}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowPassword(!showPassword)}
            style={{ position: 'absolute', right: 16, top: 12 }}
          >
            <FontAwesomeIcon
              icon={showPassword ? faEyeSlash : faEye}
              size={20}
              color={colors.mutedText}
            />
          </Pressable>

        </View>
        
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
            <ThemedText style={styles.buttonText}>Sign in</ThemedText>
          )}
        </Pressable>
        <Link href="/(auth)/forgot-password" style={styles.link}>
          Forgot password?
        </Link>
        <Link href="/(auth)/register" style={styles.link}>
          Create an account
        </Link>
        <SocialButtons />
      </View>
    </View>
  );
}
