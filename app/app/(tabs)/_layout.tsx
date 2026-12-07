import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import {
  faCamera,
  faClockRotateLeft,
  faGear,
  faRobot,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';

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
        tabBarStyle: {
          height: 68,
          paddingTop: 8,
          paddingBottom: 8,
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.subtleBorder,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.mutedText,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color }) => <FontAwesomeIcon icon={faClockRotateLeft} size={19} color={typeof color === 'string' ? color : theme.colors.mutedText} />,
        }}
      />
      <Tabs.Screen
        name="new-chat"
        options={{
          title: 'Chat',
          tabBarIcon: ({ color }) => <FontAwesomeIcon icon={faRobot} size={19} color={typeof color === 'string' ? color : theme.colors.mutedText} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Scan',
          tabBarIcon: () => (
            <View
              style={{
                width: 58,
                height: 58,
                marginTop: -27,
                borderRadius: 30,
                borderWidth: 4,
                borderColor: theme.colors.surface,
                backgroundColor: theme.colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FontAwesomeIcon icon={faCamera} size={23} color={theme.colors.onPrimary} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <FontAwesomeIcon icon={faUser} size={19} color={typeof color === 'string' ? color : theme.colors.mutedText} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <FontAwesomeIcon icon={faGear} size={19} color={typeof color === 'string' ? color : theme.colors.mutedText} />,
        }}
      />
    </Tabs>
  );
}
