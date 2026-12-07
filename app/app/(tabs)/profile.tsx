import { faArrowRightFromBracket, faGear, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText as Text, useThemeStyles } from '@/theme';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const styles = useThemeStyles((theme) => StyleSheet.create({
    page: { flexGrow: 1, padding: theme.spacing.lg, gap: theme.spacing.lg, backgroundColor: theme.colors.background },
    title: { fontSize: theme.typography.display, fontWeight: '700', color: theme.colors.text },
    card: { alignItems: 'center', gap: theme.spacing.sm, padding: theme.spacing.xl, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface },
    avatar: { width: 84, height: 84, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primarySoft },
    avatarLetter: { color: theme.colors.primary, fontSize: 34, fontWeight: '800' },
    name: { color: theme.colors.text, fontSize: theme.typography.heading, fontWeight: '700', textAlign: 'center' },
    email: { color: theme.colors.mutedText, textAlign: 'center' },
    infoCard: { gap: theme.spacing.md, padding: theme.spacing.lg, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.subtleBorder, backgroundColor: theme.colors.surface },
    section: { color: theme.colors.text, fontWeight: '700' },
    info: { color: theme.colors.mutedText },
    action: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderRadius: theme.radius.sm, backgroundColor: theme.colors.surface },
    actionText: { color: theme.colors.text, fontWeight: '700' },
    logout: { color: theme.colors.danger, fontWeight: '700' },
  }));
  const displayName = user?.display_name || 'Plant lover';

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>Profile</Text>
      <View style={styles.card}>
        <View style={styles.avatar}>
          {displayName ? <Text style={styles.avatarLetter}>{displayName.trim().charAt(0).toUpperCase()}</Text> : <FontAwesomeIcon icon={faUser} />}
        </View>
        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.email}>{user?.email || 'No email on file'}</Text>
      </View>
      <View style={styles.infoCard}>
        <Text style={styles.section}>Account</Text>
        <Text style={styles.info}>Email status: {user?.email_verified ? 'Verified' : 'Not verified'}</Text>
        {user?.created_at ? <Text style={styles.info}>Member since {new Date(user.created_at).toLocaleDateString()}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/settings')} style={styles.action}>
        <FontAwesomeIcon icon={faGear} size={18} color="#718078" />
        <Text style={styles.actionText}>Account and security settings</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void logout()} style={styles.action}>
        <FontAwesomeIcon icon={faArrowRightFromBracket} size={18} color="#b7443f" />
        <Text style={styles.logout}>Log out</Text>
      </Pressable>
    </ScrollView>
  );
}
