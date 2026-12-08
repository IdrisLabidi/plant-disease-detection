import {
  faArrowRightFromBracket,
  faCamera,
  faCheck,
  faGear,
  faImage,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

export default function ProfileScreen() {
  const { user, logout, updateProfile, uploadAvatar, removeAvatar, api } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [displayName, setDisplayName] = useState(user?.display_name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const styles = useThemeStyles((theme) =>
    StyleSheet.create({
      page: {
        flexGrow: 1,
        alignItems: 'stretch',
        gap: theme.spacing.lg,
        padding: theme.spacing.lg,
        paddingTop: theme.spacing.xl,
        paddingBottom: Math.max(theme.spacing.xl, insets.bottom + theme.spacing.lg),
        backgroundColor: theme.colors.background,
      },
      content: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: theme.spacing.lg },
      hero: {
        alignItems: 'center',
        gap: theme.spacing.sm,
        padding: theme.spacing.xl,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        backgroundColor: theme.colors.surface,
      },
      avatarWrap: { position: 'relative', marginBottom: theme.spacing.xs },
      avatar: {
        width: 104,
        height: 104,
        borderRadius: 52,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: theme.colors.primarySoft,
      },
      avatarImage: { width: '100%', height: '100%' },
      avatarLetter: { color: theme.colors.primary, fontSize: 38, fontWeight: '800' },
      cameraButton: {
        position: 'absolute',
        right: 0,
        bottom: 0,
        width: 38,
        height: 38,
        borderWidth: 3,
        borderColor: theme.colors.surface,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primary,
      },
      name: { color: theme.colors.text, fontSize: 21, fontWeight: '800', textAlign: 'center' },
      email: { color: theme.colors.mutedText, textAlign: 'center' },
      photoActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: theme.spacing.sm, marginTop: theme.spacing.sm },
      smallButton: {
        minHeight: 42,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.xs,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.primarySoft,
      },
      smallButtonText: { color: theme.colors.primary, fontWeight: '700', fontSize: 13 },
      card: {
        gap: theme.spacing.md,
        padding: theme.spacing.lg,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        backgroundColor: theme.colors.surface,
      },
      cardTitle: { color: theme.colors.text, fontSize: 17, fontWeight: '800' },
      cardCopy: { color: theme.colors.mutedText, lineHeight: 20, marginTop: 3 },
      label: { color: theme.colors.text, fontSize: 13, fontWeight: '700' },
      input: {
        minHeight: 50,
        paddingHorizontal: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.md,
        color: theme.colors.text,
        backgroundColor: theme.colors.background,
      },
      primaryButton: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        paddingHorizontal: theme.spacing.lg,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.primary,
      },
      primaryButtonText: { color: theme.colors.onPrimary, fontWeight: '800' },
      infoRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
      infoIcon: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        backgroundColor: theme.colors.primarySoft,
      },
      infoCopy: { flex: 1, gap: 2 },
      infoLabel: { color: theme.colors.mutedText, fontSize: 12 },
      infoValue: { color: theme.colors.text, fontWeight: '700' },
      action: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radius.md,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        backgroundColor: theme.colors.surface,
      },
      actionText: { flex: 1, color: theme.colors.text, fontWeight: '700' },
      logoutText: { color: theme.colors.danger, fontWeight: '700' },
      notice: { textAlign: 'center', fontWeight: '600' },
      error: { color: theme.colors.danger },
      success: { color: theme.colors.primary },
      pressed: { opacity: 0.75 },
    }),
  );
  const displayNameLabel = user?.display_name?.trim() || 'Plant lover';
  const avatarSource = user?.avatar_url ? api.imageSource(user.avatar_url) : null;

  const choosePhoto = async () => {
    setNotice(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice({ text: 'Allow photo library access to choose a profile picture.', error: true });
        return;
      }
      const selected = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (selected.canceled) return;

      setSavingAvatar(true);
      const image = await ImageManipulator.manipulateAsync(
        selected.assets[0].uri,
        [{ resize: { width: 512, height: 512 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
      );
      if (!image.base64) throw new Error('Unable to prepare the selected photo');
      await uploadAvatar(image.base64);
      setNotice({ text: 'Profile picture updated.', error: false });
    } catch (caught) {
      setNotice({
        text: caught instanceof Error ? caught.message : 'Unable to update profile picture.',
        error: true,
      });
    } finally {
      setSavingAvatar(false);
    }
  };

  const clearPhoto = async () => {
    setSavingAvatar(true);
    setNotice(null);
    try {
      await removeAvatar();
      setNotice({ text: 'Profile picture removed.', error: false });
    } catch (caught) {
      setNotice({
        text: caught instanceof Error ? caught.message : 'Unable to remove profile picture.',
        error: true,
      });
    } finally {
      setSavingAvatar(false);
    }
  };

  const saveName = async () => {
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setNotice({ text: 'Enter a name before saving.', error: true });
      return;
    }
    setSavingName(true);
    setNotice(null);
    try {
      await updateProfile(trimmedName);
      setDisplayName(trimmedName);
      setNotice({ text: 'Your profile has been updated.', error: false });
    } catch (caught) {
      setNotice({
        text: caught instanceof Error ? caught.message : 'Unable to update your profile.',
        error: true,
      });
    } finally {
      setSavingName(false);
    }
  };

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : 'Recently joined';

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        <ScreenHeader
          eyebrow="Your account"
          title="Profile"
        />

        <View style={styles.hero}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              {avatarSource ? (
                <Image source={avatarSource} resizeMode="cover" style={styles.avatarImage} />
              ) : displayNameLabel ? (
                <Text style={styles.avatarLetter}>{displayNameLabel.charAt(0).toUpperCase()}</Text>
              ) : (
                <FontAwesomeIcon icon={faUser} color={theme.colors.primary} size={34} />
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change profile picture"
              disabled={savingAvatar}
              onPress={() => void choosePhoto()}
              style={({ pressed }) => [styles.cameraButton, pressed && styles.pressed]}
            >
              {savingAvatar ? (
                <ActivityIndicator color={theme.colors.onPrimary} size="small" />
              ) : (
                <FontAwesomeIcon icon={faCamera} color={theme.colors.onPrimary} size={15} />
              )}
            </Pressable>
          </View>
          <Text style={styles.name}>{displayNameLabel}</Text>
          <Text style={styles.email}>{user?.email || 'No email on file'}</Text>
          <View style={styles.photoActions}>
            <Pressable
              accessibilityRole="button"
              disabled={savingAvatar}
              onPress={() => void choosePhoto()}
              style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
            >
              <FontAwesomeIcon icon={faImage} color={theme.colors.primary} size={14} />
              <Text style={styles.smallButtonText}>{avatarSource ? 'Change photo' : 'Add photo'}</Text>
            </Pressable>
            {avatarSource ? (
              <Pressable
                accessibilityRole="button"
                disabled={savingAvatar}
                onPress={() => void clearPhoto()}
                style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
              >
                <Text style={styles.smallButtonText}>Remove</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.card}>
          <View>
            <Text style={styles.cardTitle}>Personal details</Text>
            <Text style={styles.cardCopy}>Update the name shown on your account.</Text>
          </View>
          <Text accessibilityRole="text" style={styles.label}>Display name</Text>
          <TextInput
            accessibilityLabel="Display name"
            autoCapitalize="words"
            maxLength={120}
            onChangeText={setDisplayName}
            onSubmitEditing={() => void saveName()}
            placeholder="Your name"
            placeholderTextColor={theme.colors.mutedText}
            returnKeyType="done"
            style={styles.input}
            value={displayName}
          />
          <Pressable
            accessibilityRole="button"
            disabled={savingName || displayName.trim() === (user?.display_name ?? '')}
            onPress={() => void saveName()}
            style={({ pressed }) => [
              styles.primaryButton,
              (savingName || displayName.trim() === (user?.display_name ?? '')) && { opacity: 0.55 },
              pressed && styles.pressed,
            ]}
          >
            {savingName ? (
              <ActivityIndicator color={theme.colors.onPrimary} />
            ) : (
              <FontAwesomeIcon icon={faCheck} color={theme.colors.onPrimary} size={15} />
            )}
            <Text style={styles.primaryButtonText}>{savingName ? 'Saving…' : 'Save changes'}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account</Text>
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <FontAwesomeIcon icon={faUser} color={theme.colors.primary} size={15} />
            </View>
            <View style={styles.infoCopy}>
              <Text style={styles.infoLabel}>Email verification</Text>
              <Text style={styles.infoValue}>{user?.email_verified ? 'Verified' : 'Not verified'}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <FontAwesomeIcon icon={faCheck} color={theme.colors.primary} size={15} />
            </View>
            <View style={styles.infoCopy}>
              <Text style={styles.infoLabel}>Member since</Text>
              <Text style={styles.infoValue}>{memberSince}</Text>
            </View>
          </View>
        </View>

        {notice ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.notice, notice.error ? styles.error : styles.success]}
          >
            {notice.text}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/settings')}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <FontAwesomeIcon icon={faGear} size={18} color={theme.colors.mutedText} />
          <Text style={styles.actionText}>Settings and security</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => void logout()}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <FontAwesomeIcon icon={faArrowRightFromBracket} size={18} color={theme.colors.danger} />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
