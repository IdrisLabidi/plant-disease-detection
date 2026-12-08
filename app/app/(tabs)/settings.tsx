import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {
  faArrowRightFromBracket,
  faChevronRight,
  faLink,
  faLock,
  faMoon,
  faShieldHalved,
  faSun,
  faTriangleExclamation,
  faUserSlash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { FacebookProvider } from '@/auth/social/facebook';
import { GoogleProvider } from '@/auth/social/google';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

type Identity = { provider: string; email_at_link: string };

export default function SettingsScreen() {
  const { api, user, logout, logoutAll, linkIdentity, unlinkIdentity, changePassword, deleteAccount } =
    useAuth();
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [loadingIdentities, setLoadingIdentities] = useState(true);
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const theme = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const styles = useThemeStyles((theme) =>
    StyleSheet.create({
      page: {
        flexGrow: 1,
        padding: theme.spacing.lg,
        paddingTop: theme.spacing.xl,
        paddingBottom: Math.max(theme.spacing.xl, insets.bottom + theme.spacing.lg),
        backgroundColor: theme.colors.background,
      },
      content: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: theme.spacing.md },
      profileRow: {
        minHeight: 68,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        padding: theme.spacing.md,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        backgroundColor: theme.colors.surface,
      },
      profileAvatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: theme.colors.primarySoft,
      },
      profileAvatarImage: { width: '100%', height: '100%' },
      profileInitial: { color: theme.colors.primary, fontSize: 17, fontWeight: '800' },
      profileCopy: { flex: 1 },
      profileName: { color: theme.colors.text, fontWeight: '800' },
      profileEmail: { color: theme.colors.mutedText, fontSize: 12, marginTop: 3 },
      card: {
        gap: theme.spacing.md,
        padding: theme.spacing.lg,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        backgroundColor: theme.colors.surface,
      },
      cardHeading: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
      iconTile: {
        width: 40,
        height: 40,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primarySoft,
      },
      iconTileDanger: { backgroundColor: theme.colors.dangerSoft },
      cardTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '800' },
      cardCopy: { color: theme.colors.mutedText, fontSize: 13, lineHeight: 19, marginTop: 3 },
      appearanceOptions: { flexDirection: 'row', gap: theme.spacing.sm },
      appearanceOption: {
        flex: 1,
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.background,
      },
      appearanceOptionActive: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.primarySoft,
      },
      optionText: { color: theme.colors.text, fontWeight: '700' },
      identityRow: {
        minHeight: 54,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingVertical: theme.spacing.xs,
        borderTopWidth: 1,
        borderTopColor: theme.colors.subtleBorder,
      },
      providerMark: {
        width: 34,
        height: 34,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.background,
      },
      providerLetter: { color: theme.colors.text, fontWeight: '800' },
      identityCopy: { flex: 1 },
      identityName: { color: theme.colors.text, fontWeight: '700', textTransform: 'capitalize' },
      identityEmail: { color: theme.colors.mutedText, fontSize: 11, marginTop: 2 },
      secondaryButton: {
        minHeight: 42,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        borderRadius: theme.radius.md,
      },
      secondaryText: { color: theme.colors.text, fontSize: 13, fontWeight: '700' },
      providerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
      input: {
        minHeight: 50,
        flex: 1,
        color: theme.colors.text,
        backgroundColor: theme.colors.background,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.md,
        paddingHorizontal: theme.spacing.md,
      },
      primaryButton: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.primary,
      },
      primaryButtonText: { color: theme.colors.onPrimary, fontWeight: '800' },
      actionButton: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.background,
      },
      actionText: { color: theme.colors.text, fontWeight: '700' },
      dangerButton: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.dangerSoft,
      },
      dangerText: { color: theme.colors.danger, fontWeight: '800' },
      warning: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: theme.spacing.sm,
        padding: theme.spacing.md,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.warningSoft,
      },
      warningCopy: { flex: 1, color: theme.colors.warning, fontSize: 12, lineHeight: 18 },
      notice: { textAlign: 'center', fontWeight: '600' },
      noticeError: { color: theme.colors.danger },
      noticeSuccess: { color: theme.colors.primary },
      pressed: { opacity: 0.72 },
    }),
  );

  const loadIdentities = useCallback(async () => {
    setLoadingIdentities(true);
    try {
      const result = await api.request<Identity[]>('/me/identities');
      setIdentities(result);
    } catch (caught) {
      setMessage({
        text: caught instanceof Error ? caught.message : 'Unable to load linked accounts.',
        error: true,
      });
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
      setMessage({ text: `${provider} account linked.`, error: false });
    } catch (caught) {
      setMessage({
        text: caught instanceof Error ? caught.message : 'Unable to link account.',
        error: true,
      });
    }
  };

  const unlink = async (provider: 'google' | 'facebook') => {
    setMessage(null);
    try {
      await unlinkIdentity(provider);
      await loadIdentities();
      setMessage({ text: `${provider} account unlinked.`, error: false });
    } catch (caught) {
      setMessage({
        text: caught instanceof Error ? caught.message : 'Unable to unlink account.',
        error: true,
      });
    }
  };

  const setPassword = async () => {
    setMessage(null);
    setSavingPassword(true);
    try {
      await changePassword(currentPassword || null, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setMessage({ text: 'Your password has been changed.', error: false });
    } catch (caught) {
      setMessage({
        text: caught instanceof Error ? caught.message : 'Unable to change password.',
        error: true,
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const removeAccount = async (provider?: 'google' | 'facebook') => {
    setMessage(null);
    setDeleting(true);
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
      setMessage({
        text: caught instanceof Error ? caught.message : 'Unable to delete account.',
        error: true,
      });
    } finally {
      setDeleting(false);
    }
  };

  const confirmDelete = (provider?: 'google' | 'facebook') => {
    Alert.alert('Delete your account?', 'This permanently removes your account and saved data.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete account',
        style: 'destructive',
        onPress: () => void removeAccount(provider),
      },
    ]);
  };

  const availableProviders = (['google', 'facebook'] as const).filter(
    (provider) => !identities.some((identity) => identity.provider === provider),
  );

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        <ScreenHeader
          eyebrow="Preferences"
          title="Settings"
        />

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/profile')}
          style={({ pressed }) => [styles.profileRow, pressed && styles.pressed]}
        >
          <View style={styles.profileAvatar}>
            {user?.avatar_url ? (
              <Image
                source={api.imageSource(user.avatar_url)}
                resizeMode="cover"
                style={styles.profileAvatarImage}
              />
            ) : (
              <Text style={styles.profileInitial}>
                {(user?.display_name || user?.email || 'P').charAt(0).toUpperCase()}
              </Text>
            )}
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName}>{user?.display_name || 'Plant lover'}</Text>
            <Text numberOfLines={1} style={styles.profileEmail}>{user?.email || 'Manage your profile'}</Text>
          </View>
          <FontAwesomeIcon icon={faChevronRight} color={theme.colors.mutedText} size={14} />
        </Pressable>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.iconTile}>
              <FontAwesomeIcon icon={faSun} color={colors.primary} size={17} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Appearance</Text>
              <Text style={styles.cardCopy}>Choose how FoliaScan looks on this device.</Text>
            </View>
          </View>
          <View style={styles.appearanceOptions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: theme.mode === 'light' }}
              onPress={() => theme.setMode('light')}
              style={({ pressed }) => [
                styles.appearanceOption,
                theme.mode === 'light' && styles.appearanceOptionActive,
                pressed && styles.pressed,
              ]}
            >
              <FontAwesomeIcon icon={faSun} size={15} color={theme.mode === 'light' ? colors.primary : colors.mutedText} />
              <Text style={styles.optionText}>Light</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: theme.mode === 'dark' }}
              onPress={() => theme.setMode('dark')}
              style={({ pressed }) => [
                styles.appearanceOption,
                theme.mode === 'dark' && styles.appearanceOptionActive,
                pressed && styles.pressed,
              ]}
            >
              <FontAwesomeIcon icon={faMoon} size={15} color={theme.mode === 'dark' ? colors.primary : colors.mutedText} />
              <Text style={styles.optionText}>Dark</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.iconTile}>
              <FontAwesomeIcon icon={faLink} color={colors.primary} size={17} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Linked accounts</Text>
              <Text style={styles.cardCopy}>Connect another way to sign in.</Text>
            </View>
          </View>
          {loadingIdentities ? <ActivityIndicator accessibilityLabel="Loading linked accounts" /> : null}
          {identities.map((identity) => (
            <View key={identity.provider} style={styles.identityRow}>
              <View style={styles.providerMark}>
                <Text style={styles.providerLetter}>{identity.provider.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.identityCopy}>
                <Text style={styles.identityName}>{identity.provider}</Text>
                <Text numberOfLines={1} style={styles.identityEmail}>{identity.email_at_link}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => void unlink(identity.provider as 'google' | 'facebook')}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryText}>Unlink</Text>
              </Pressable>
            </View>
          ))}
          {availableProviders.length > 0 ? (
            <View style={styles.providerActions}>
              {availableProviders.map((provider) => (
                <Pressable
                  accessibilityRole="button"
                  key={provider}
                  onPress={() => void link(provider)}
                  style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
                >
                  <Text style={styles.secondaryText}>Connect {provider}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.iconTile}>
              <FontAwesomeIcon icon={faLock} color={colors.primary} size={17} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Change password</Text>
              <Text style={styles.cardCopy}>Choose a strong password you don’t use elsewhere.</Text>
            </View>
          </View>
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
            disabled={savingPassword || !newPassword}
            onPress={() => void setPassword()}
            style={({ pressed }) => [
              styles.primaryButton,
              (!newPassword || savingPassword) && { opacity: 0.55 },
              pressed && styles.pressed,
            ]}
          >
            {savingPassword ? <ActivityIndicator color={colors.onPrimary} /> : null}
            <Text style={styles.primaryButtonText}>{savingPassword ? 'Updating…' : 'Update password'}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.iconTile}>
              <FontAwesomeIcon icon={faShieldHalved} color={colors.primary} size={17} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Your sessions</Text>
              <Text style={styles.cardCopy}>Sign out here or end sessions on your other devices.</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => void logout()}
            style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
          >
            <FontAwesomeIcon icon={faArrowRightFromBracket} color={colors.text} size={15} />
            <Text style={styles.actionText}>Log out</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => void logoutAll()}
            style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
          >
            <FontAwesomeIcon icon={faShieldHalved} color={colors.text} size={15} />
            <Text style={styles.actionText}>Log out everywhere</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={[styles.iconTile, styles.iconTileDanger]}>
              <FontAwesomeIcon icon={faTriangleExclamation} color={colors.danger} size={17} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Delete account</Text>
              <Text style={styles.cardCopy}>Permanently remove your account and saved data.</Text>
            </View>
          </View>
          <View style={styles.warning}>
            <FontAwesomeIcon icon={faTriangleExclamation} color={colors.warning} size={14} />
            <Text style={styles.warningCopy}>
              Confirm with your password or a linked sign-in provider. This can’t be undone.
            </Text>
          </View>
          {user?.has_password ? (
            <>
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
                disabled={deleting || !currentPassword}
                onPress={() => confirmDelete()}
                style={({ pressed }) => [
                  styles.dangerButton,
                  (!currentPassword || deleting) && { opacity: 0.55 },
                  pressed && styles.pressed,
                ]}
              >
                <FontAwesomeIcon icon={faUserSlash} color={colors.danger} size={15} />
                <Text style={styles.dangerText}>Delete with password</Text>
              </Pressable>
            </>
          ) : null}
          {identities
            .filter((identity) => identity.provider === 'google' || identity.provider === 'facebook')
            .map((identity) => (
              <Pressable
                accessibilityRole="button"
                disabled={deleting}
                key={identity.provider}
                onPress={() => confirmDelete(identity.provider as 'google' | 'facebook')}
                style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}
              >
                <FontAwesomeIcon icon={faUserSlash} color={colors.danger} size={15} />
                <Text style={styles.dangerText}>Delete using {identity.provider}</Text>
              </Pressable>
            ))}
        </View>

        {message ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.notice, message.error ? styles.noticeError : styles.noticeSuccess]}
          >
            {message.text}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}
