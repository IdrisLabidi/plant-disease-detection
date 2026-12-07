import { useCallback, useEffect, useState } from 'react';
import {
  faArrowRightFromBracket,
  faLink,
  faLock,
  faMoon,
  faShieldHalved,
  faSun,
  faTriangleExclamation,
  faUserSlash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { FacebookProvider } from '@/auth/social/facebook';
import { GoogleProvider } from '@/auth/social/google';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

type Identity = { provider: string; email_at_link: string };

export default function SettingsScreen() {
  const { api, logout, logoutAll, linkIdentity, unlinkIdentity, changePassword, deleteAccount } =
    useAuth();
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loadingIdentities, setLoadingIdentities] = useState(true);
  const theme = useTheme();
  const { colors } = theme;
  const styles = useThemeStyles((theme) =>
    StyleSheet.create({
      page: {
        alignItems: 'stretch',
        gap: theme.spacing.md,
        width: '100%',
        maxWidth: 1000,
        alignSelf: 'center',
      },
      title: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
      subtitle: { color: theme.colors.mutedText, marginTop: 5 },
      card: {
        padding: 22,
        gap: theme.spacing.md,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        backgroundColor: theme.colors.surface,
      },
      cardTitle: { fontSize: 17, fontWeight: '800' },
      cardCopy: { color: theme.colors.mutedText, lineHeight: 20, marginTop: 4 },
      appearanceOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
      appearanceOption: { minHeight: 44, minWidth: 112, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.subtleBorder, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14 },
      appearanceOptionActive: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
      appearanceOptionText: { color: theme.colors.text, fontWeight: '700', fontSize: 13 },
      cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
      iconTile: {
        width: 42,
        height: 42,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primarySoft,
      },
      identityRow: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingVertical: 5,
      },
      identityName: { flex: 1, fontWeight: '700', textTransform: 'capitalize' },
      secondary: {
        minHeight: 40,
        paddingHorizontal: 13,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
      },
      secondaryText: { color: theme.colors.text, fontWeight: '700', fontSize: 13 },
      formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
      input: {
        flex: 1,
        minWidth: 220,
        color: theme.colors.text,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 10,
        minHeight: 48,
        paddingHorizontal: theme.spacing.md,
      },
      button: {
        minWidth: 180,
        minHeight: 48,
        borderRadius: 10,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.md,
        flexDirection: 'row',
        gap: 9,
      },
      buttonText: { color: theme.colors.onPrimary, fontWeight: '700' },
      danger: {
        minWidth: 180,
        minHeight: 48,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.md,
        flexDirection: 'row',
        gap: 9,
        backgroundColor: theme.colors.dangerSoft,
      },
      dangerText: { color: theme.colors.danger, fontWeight: '700' },
      message: { color: theme.colors.primary, fontWeight: '600' },
      warning: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        padding: 13,
        borderRadius: 12,
        backgroundColor: theme.colors.warningSoft,
      },
      warningCopy: { flex: 1, color: theme.colors.warning, lineHeight: 20, fontSize: 13 },
    }),
  );

  const loadIdentities = useCallback(async () => {
    setLoadingIdentities(true);
    try {
      const result = await api.request<Identity[]>('/me/identities');
      setIdentities(result);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Unable to load linked accounts');
    } finally {
      setLoadingIdentities(false);
    }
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
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          Account settings
        </Text>
        <Text style={styles.subtitle}>Manage sign-in methods and keep your account secure.</Text>
      </View>

      <View style={styles.card}>
        <View>
          <Text style={styles.cardTitle}>Appearance</Text>
          <Text style={styles.cardCopy}>Choose light or dark mode for FoliaScan.</Text>
        </View>
        <View style={styles.appearanceOptions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: theme.mode === 'light' }}
            onPress={() => theme.setMode('light')}
            style={[styles.appearanceOption, theme.mode === 'light' && styles.appearanceOptionActive]}
          >
            <FontAwesomeIcon icon={faSun} size={14} color={theme.mode === 'light' ? colors.primary : colors.mutedText} />
            <Text style={styles.appearanceOptionText}>Light</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: theme.mode === 'dark' }}
            onPress={() => theme.setMode('dark')}
            style={[styles.appearanceOption, theme.mode === 'dark' && styles.appearanceOptionActive]}
          >
            <FontAwesomeIcon icon={faMoon} size={14} color={theme.mode === 'dark' ? colors.primary : colors.mutedText} />
            <Text style={styles.appearanceOptionText}>Dark</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconTile}>
            <FontAwesomeIcon icon={faLink} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Linked accounts</Text>
            <Text style={styles.cardCopy}>Connect a provider for another way to sign in.</Text>
          </View>
        </View>
        {loadingIdentities ? (
          <ActivityIndicator accessibilityLabel="Loading linked accounts" />
        ) : null}
        {identities.map((identity) => (
          <View key={identity.provider} style={styles.identityRow}>
            <Text style={styles.identityName}>{identity.provider}</Text>
            <Text numberOfLines={1} style={styles.cardCopy}>
              {identity.email_at_link}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void unlink(identity.provider as 'google' | 'facebook')}
              style={styles.secondary}
            >
              <Text style={styles.secondaryText}>Unlink</Text>
            </Pressable>
          </View>
        ))}
        <View style={styles.formRow}>
          {(['google', 'facebook'] as const).map((provider) =>
            identities.some((identity) => identity.provider === provider) ? null : (
              <Pressable
                accessibilityRole="button"
                key={provider}
                onPress={() => void link(provider)}
                style={styles.secondary}
              >
                <Text style={styles.secondaryText}>Link {provider}</Text>
              </Pressable>
            ),
          )}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconTile}>
            <FontAwesomeIcon icon={faLock} color={colors.primary} />
          </View>
          <View>
            <Text style={styles.cardTitle}>Change password</Text>
            <Text style={styles.cardCopy}>Use a strong password you don’t use elsewhere.</Text>
          </View>
        </View>
        <View style={styles.formRow}>
          <TextInput
            accessibilityLabel="Current password"
            autoComplete="current-password"
            onChangeText={setCurrentPassword}
            placeholder="Current password"
            placeholderTextColor={colors.mutedText}
            secureTextEntry
            style={styles.input}
            value={currentPassword}
          />
          <TextInput
            accessibilityLabel="New password"
            autoComplete="new-password"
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
            <Text style={styles.buttonText}>Update password</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconTile}>
            <FontAwesomeIcon icon={faShieldHalved} color={colors.primary} />
          </View>
          <View>
            <Text style={styles.cardTitle}>Session controls</Text>
            <Text style={styles.cardCopy}>
              Sign out here or end sessions on your other devices.
            </Text>
          </View>
        </View>
        <View style={styles.formRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => void logout()}
            style={styles.secondary}
          >
            <FontAwesomeIcon icon={faArrowRightFromBracket} color={colors.text} size={14} />
            <Text style={styles.secondaryText}>Log out</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => void logoutAll()}
            style={styles.secondary}
          >
            <FontAwesomeIcon icon={faShieldHalved} color={colors.text} size={14} />
            <Text style={styles.secondaryText}>Log out everywhere</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.iconTile, { backgroundColor: colors.dangerSoft }]}>
            <FontAwesomeIcon icon={faTriangleExclamation} color={colors.danger} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Delete account</Text>
            <Text style={styles.cardCopy}>
              This permanently removes your account and saved data.
            </Text>
          </View>
        </View>
        <View style={styles.warning}>
          <FontAwesomeIcon icon={faTriangleExclamation} color={colors.warning} size={14} />
          <Text style={styles.warningCopy}>
            Choose the sign-in method connected to your account to confirm deletion.
          </Text>
        </View>
        <View style={styles.formRow}>
          <TextInput
            accessibilityLabel="Current password for account deletion"
            autoComplete="current-password"
            onChangeText={setCurrentPassword}
            placeholder="Confirm with password"
            placeholderTextColor={colors.mutedText}
            secureTextEntry
            style={styles.input}
            value={currentPassword}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => void removeAccount()}
            style={styles.danger}
          >
            <FontAwesomeIcon icon={faUserSlash} color={colors.danger} size={14} />
            <Text style={styles.dangerText}>Delete with password</Text>
          </Pressable>
          {(['google', 'facebook'] as const)
            .filter((provider) => identities.some((identity) => identity.provider === provider))
            .map((provider) => (
              <Pressable
                accessibilityRole="button"
                key={provider}
                onPress={() => void removeAccount(provider)}
                style={styles.danger}
              >
                <FontAwesomeIcon icon={faUserSlash} color={colors.danger} size={14} />
                <Text style={styles.dangerText}>Delete using {provider}</Text>
              </Pressable>
            ))}
        </View>
      </View>

      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
      ) : null}
    </ScrollView>
  );
}
