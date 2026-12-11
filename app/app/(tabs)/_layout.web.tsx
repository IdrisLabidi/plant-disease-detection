import {
  faArrowRightFromBracket,
  faClockRotateLeft,
  faGear,
  faLeaf,
  faRobot,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Link, Redirect, Slot, usePathname, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View, Image, useWindowDimensions } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useTheme } from '@/theme';

const NAV_ITEMS = [
  { label: 'Overview', href: '/(tabs)' as const, icon: faLeaf },
  { label: 'Chat', href: '/(tabs)/new-chat' as const, icon: faRobot },
  { label: 'History', href: '/(tabs)/history' as const, icon: faClockRotateLeft },
  { label: 'Profile', href: '/(tabs)/profile' as const, icon: faUser },
  { label: 'Settings', href: '/(tabs)/settings' as const, icon: faGear },
];

export default function WebSidebarLayout() {
  const { user, restoring, logout } = useAuth();
  const theme = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 760;

  if (restoring) return null;
  if (!user) return <Redirect href="/(auth)/login" />;

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <View
      style={[
        styles.shell,
        { backgroundColor: theme.colors.background },
        compact && styles.shellCompact,
      ]}
    >
      <View
        style={[
          styles.sidebar,
          {
            backgroundColor: theme.colors.surface,
            borderRightColor: theme.colors.subtleBorder,
            borderBottomColor: theme.colors.subtleBorder,
          },
          compact && styles.sidebarCompact,
        ]}
      >
        <View style={styles.sidebarTop}>
        
          <Image
            style={[styles.brand, { width: 200, height: 50 }]}
            resizeMode="contain"
            source={
              theme.mode === 'dark'
                ? require('../../assets/florascan-logo-dark.png')
                : require('../../assets/florascan-logo.png')
            }
          />

          <Text style={[styles.sectionLabel, { color: theme.colors.mutedText }]}>WORKSPACE</Text>
          <ScrollView horizontal={compact} showsHorizontalScrollIndicator={false}>
            <View style={[styles.navList, compact && styles.navListCompact]}>
              {NAV_ITEMS.map((item) => {
                const route = item.href === '/(tabs)' ? '/' : item.href.replace('/(tabs)', '');
                const isActive =
                  item.href === '/(tabs)' ? pathname === '/' : pathname.startsWith(route);

                return (
                  <Link key={item.href} href={item.href} asChild>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityState={{ selected: isActive }}
                      style={({ hovered, pressed }) => [
                        styles.navItem,
                        isActive && { backgroundColor: theme.colors.primarySoft },
                        hovered && !isActive && { backgroundColor: theme.colors.background },
                        pressed && styles.pressed,
                        compact && styles.navItemCompact,
                        { paddingVertical: compact ? 8 : 10, marginHorizontal: 8 ,marginVertical: 4 },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <FontAwesomeIcon
                        icon={item.icon}
                        size={16}
                        color={isActive ? theme.colors.primary : theme.colors.mutedText}
                        />
                        <Text
                          style={[
                            styles.navLabel,
                            { color: isActive ? theme.colors.primary : theme.colors.text },
                          ]}
                        >
                          {item.label}
                        </Text>
                      </View>
                  
                    </Pressable>
                  </Link>
                );
              })}
            </View>
          </ScrollView>
        </View>

        <View
          style={[
            styles.account,
            { borderTopColor: theme.colors.subtleBorder },
            compact && styles.accountCompact,
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: theme.colors.primarySoft }]}>
            <Text style={[styles.avatarText, { color: theme.colors.primary }]}>
              {(user.display_name || user.email || 'F').trim().charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.accountCopy}>
            <Text numberOfLines={1} style={[styles.accountName, { color: theme.colors.text }]}>
              {user.display_name || 'Plant lover'}
            </Text>
            <Text numberOfLines={1} style={[styles.userEmail, { color: theme.colors.mutedText }]}>
              {user.email || 'Signed in'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={() => void handleLogout()}
            style={({ hovered, pressed }) => [
              styles.logoutButton,
              hovered && { backgroundColor: theme.colors.dangerSoft },
              pressed && styles.pressed,
            ]}
          >
            <FontAwesomeIcon icon={faArrowRightFromBracket} size={15} color={theme.colors.danger} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.mainWrapper, compact && styles.mainWrapperCompact]}>
        <View
          style={[
            styles.topbar,
            { borderBottomColor: theme.colors.subtleBorder },
            compact && styles.topbarCompact,
          ]}
        >
          <Text style={[styles.breadcrumb, { color: theme.colors.mutedText }]}>
            FLORASCAN / YOUR WORKSPACE
          </Text>
          <View style={[styles.status, { backgroundColor: theme.colors.primarySoft }]}>
            <View style={[styles.statusDot, { backgroundColor: theme.colors.primary }]} />
            <Text style={[styles.statusText, { color: theme.colors.primary }]}>READY TO SCAN</Text>
          </View>
        </View>
        <View style={[styles.content, compact && styles.contentCompact]}>
          <Slot />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row', minHeight: '100vh' as unknown as number },
  shellCompact: { flexDirection: 'column' },
  sidebar: {
    width: 252,
    justifyContent: 'space-between',
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 22,
  },
  sidebarCompact: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderRightWidth: 0,
    borderBottomWidth: 1,
  },
  sidebarTop: { gap: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 8 },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontSize: 18, fontWeight: '800', letterSpacing: -0.4 },
  brandCaption: { fontSize: 9, fontWeight: '700', letterSpacing: 1.5, marginTop: 3 },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    paddingHorizontal: 12,
    marginBottom: -14,
  },
  navList: { gap: 5 },
  navListCompact: { flexDirection: 'row', alignItems: 'center' },
  navItem: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navItemCompact: { minHeight: 42, paddingHorizontal: 12 },
  navLabel: { fontSize: 14, fontWeight: '600' },
  account: {
    minHeight: 78,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 5,
    marginTop: 16,
  },
  accountCompact: { minHeight: 58, borderTopWidth: 0, marginTop: 0, paddingHorizontal: 0 },
  avatar: {
    width: 37,
    height: 37,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800' },
  accountCopy: { flex: 1, minWidth: 0 },
  accountName: { fontSize: 13, fontWeight: '700' },
  userEmail: { fontSize: 11, marginTop: 3 },
  logoutButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  mainWrapper: { flex: 1, minWidth: 0 },
  mainWrapperCompact: { flex: 1 },
  topbar: {
    minHeight: 58,
    paddingHorizontal: 34,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topbarCompact: { paddingHorizontal: 16 },
  breadcrumb: { fontSize: 10, fontWeight: '700', letterSpacing: 1.1 },
  status: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  content: { flex: 1, minHeight: 0, padding: 34, paddingBottom: 50 },
  contentCompact: { padding: 16, paddingBottom: 28 },
});
