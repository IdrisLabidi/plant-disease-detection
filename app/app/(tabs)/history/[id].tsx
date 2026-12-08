import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import ScanResultScreen from '../../scan/[id]';
import { ThemedText as Text, useThemeStyles } from '@/theme';

export default function HistoryResultScreen() {
  const router = useRouter();
  const styles = useThemeStyles((theme) => StyleSheet.create({
    page: { flex: 1, backgroundColor: theme.colors.background },
    header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, paddingHorizontal: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.subtleBorder, backgroundColor: theme.colors.surface },
    backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill },
    title: { color: theme.colors.text, fontSize: theme.typography.heading, fontWeight: '700' },
  }));

  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Return to scan history"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <FontAwesomeIcon icon={faArrowLeft} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>
          Scan details
        </Text>
      </View>
      <ScanResultScreen isHistory={true}/>
    </View>
  );
}
