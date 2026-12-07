import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';

import { useAuth } from '@/auth/AuthProvider';
import { FacebookProvider } from '@/auth/social/facebook';
import { GoogleProvider } from '@/auth/social/google';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

type Identity = { provider: string; email_at_link: string };

export default function SettingsScreen() {
  //TODO: Refactor this component for better looks on mobile devices. This is a placeholder for now.;

  const { api, logout, logoutAll, linkIdentity, unlinkIdentity, changePassword, deleteAccount } =
    useAuth();
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const theme = useTheme();
  const { colors } = theme;
  const styles = useThemeStyles((theme) => StyleSheet.create({
    page: {
      alignItems: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.lg,
      width: '100%',
      maxWidth: theme.layout.contentMaxWidth,
      alignSelf: 'center',
      backgroundColor: theme.colors.background,
    },
    title: { fontSize: theme.typography.title, fontWeight: '700', marginBottom: theme.spacing.sm },
    heading: { fontSize: theme.typography.heading, fontWeight: '700', marginTop: theme.spacing.md },
    input: {
      width: '100%',
      color: theme.colors.text,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.sm,
      minHeight: 48,
      paddingHorizontal: theme.spacing.md,
    },
    button: {
      minWidth: 220,
      minHeight: 48,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonText: { color: theme.colors.onPrimary, fontWeight: '700' },
    appearance: { width: '100%', gap: theme.spacing.sm, padding: theme.spacing.md, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.subtleBorder, backgroundColor: theme.colors.surface },
    appearanceTitle: { fontSize: theme.typography.heading, fontWeight: '700', color: theme.colors.text },
    appearanceCopy: { color: theme.colors.mutedText },
    modeRow: { flexDirection: 'row', gap: theme.spacing.sm },
    modeOption: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.sm, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.sm, backgroundColor: theme.colors.background },
    modeOptionActive: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
    modeLabel: { color: theme.colors.text, fontWeight: '700' },
    danger: {
      minWidth: 220,
      minHeight: 48,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }));

  const loadIdentities = useCallback(async () => {
    const result = await api.request<Identity[]>('/me/identities');
    setIdentities(result);
  }, [api]);

  useEffect(() => {
    void Promise.resolve().then(loadIdentities);
  }, [loadIdentities]);

  const link = async (provider: 'google' | 'facebook') => {
    setMessage(null);
    try {
      await linkIdentity(provider);
      await loadIdentities();
      setMessage(`${provider} linked`);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Unable to link account');
    }
  };

  const unlink = async (provider: 'google' | 'facebook') => {
    setMessage(null);
    try {
      await unlinkIdentity(provider);
      await loadIdentities();
      setMessage(`${provider} unlinked`);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Unable to unlink account');
    }
  };

  const setPassword = async () => {
    setMessage(null);
    try {
      await changePassword(currentPassword || null, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Password changed');
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Unable to change password');
    }
  };

  const removeAccount = async (provider?: 'google' | 'facebook') => {
    setMessage(null);
    try {
      if (provider) {
        const credentials =
          provider === 'google'
            ? await new GoogleProvider().signIn()
            : await new FacebookProvider().signIn();
        const token =
          credentials.provider === 'google' ? credentials.idToken : credentials.accessToken;
        await deleteAccount({ provider, providerToken: token });
      } else {
        await deleteAccount({ currentPassword });
      }
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Unable to delete account');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        Settings
      </Text>
      <View style={styles.appearance}>
        <Text style={styles.appearanceTitle}>Appearance</Text>
        <Text style={styles.appearanceCopy}>Choose how FoliaScan looks on this device.</Text>
        <View style={styles.modeRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: theme.mode === 'light' }}
            onPress={() => theme.setMode('light')}
            style={[styles.modeOption, theme.mode === 'light' && styles.modeOptionActive]}
          >
            <FontAwesomeIcon icon={faSun} size={16} color={theme.mode === 'light' ? colors.primary : colors.mutedText} />
            <Text style={styles.modeLabel}>Light</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: theme.mode === 'dark' }}
            onPress={() => theme.setMode('dark')}
            style={[styles.modeOption, theme.mode === 'dark' && styles.modeOptionActive]}
          >
            <FontAwesomeIcon icon={faMoon} size={16} color={theme.mode === 'dark' ? colors.primary : colors.mutedText} />
            <Text style={styles.modeLabel}>Dark</Text>
          </Pressable>
        </View>
      </View>
      <Text accessibilityRole="header" style={styles.heading}>
        Linked accounts
      </Text>
      {identities.map((identity) => (
        <Pressable
          accessibilityRole="button"
          key={identity.provider}
          onPress={() => void unlink(identity.provider as 'google' | 'facebook')}
          style={styles.button}
        >
          <Text style={styles.buttonText}>Unlink {identity.provider}</Text>
        </Pressable>
      ))}
      {['google', 'facebook'].map((provider) =>
        identities.some((identity) => identity.provider === provider) ? null : (
          <Pressable
            accessibilityRole="button"
            key={provider}
            onPress={() => void link(provider as 'google' | 'facebook')}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Link {provider}</Text>
          </Pressable>
        ),
      )}
      <Text accessibilityRole="header" style={styles.heading}>
        Password
      </Text>
      <TextInput
        accessibilityLabel="Current password"
        onChangeText={setCurrentPassword}
        placeholder="Current password"
        placeholderTextColor={colors.mutedText}
        secureTextEntry
        style={styles.input}
        value={currentPassword}
      />
      <TextInput
        accessibilityLabel="New password"
        onChangeText={setNewPassword}
        placeholder="New password"
        placeholderTextColor={colors.mutedText}
        secureTextEntry
        style={styles.input}
        value={newPassword}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => void setPassword()}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Change password</Text>
      </Pressable>
      {message ? <Text accessibilityLiveRegion="polite">{message}</Text> : null}
      <Text accessibilityRole="header" style={styles.heading}>
        Delete account
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void removeAccount()}
        style={styles.danger}
      >
        <Text style={styles.buttonText}>Delete with password</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => void removeAccount('google')}
        style={styles.danger}
      >
        <Text style={styles.buttonText}>Delete after Google re-authentication</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => void removeAccount('facebook')}
        style={styles.danger}
      >
        <Text style={styles.buttonText}>Delete after Facebook re-authentication</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={logout} style={styles.button}>
        <Text style={styles.buttonText}>Log out</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={logoutAll} style={styles.button}>
        <Text style={styles.buttonText}>Log out everywhere</Text>
      </Pressable>
    </ScrollView>
  );
}

