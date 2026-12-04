import { Redirect, Tabs } from 'expo-router';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { faClockRotateLeft, faGear, faLeaf, faRobot } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '@/auth/AuthProvider';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const { user, restoring } = useAuth();
  const theme = useTheme();
  if (restoring) return null;
  if (!user) return <Redirect href="/(auth)/login" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.subtleBorder,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.mutedText,
      }}
    >
      <Tabs.Screen name="index" options={{
        title: 'Scan', tabBarIcon({ color }) {
          return <FontAwesomeIcon icon={faLeaf} size={20} color={typeof color === 'string' ? color : theme.colors.mutedText} />
        },
      }} />
      <Tabs.Screen name="new-chat" options={{
        title: 'Chat', tabBarIcon({ color }) {
          return <FontAwesomeIcon icon={faRobot} size={20} color={typeof color === 'string' ? color : theme.colors.mutedText} />
        },
      }} />
      <Tabs.Screen name="history" options={{
        title: 'History', tabBarIcon({ color }) {
          return <FontAwesomeIcon icon={faClockRotateLeft} size={20} color={typeof color === 'string' ? color : theme.colors.mutedText} />
        }
      }} />
      <Tabs.Screen name="settings" options={{
        title: 'Settings', tabBarIcon({ color }) {
          return <FontAwesomeIcon icon={faGear} size={20} color={typeof color === 'string' ? color : theme.colors.mutedText} />
        }
      }} />
    </Tabs>
  );
}
