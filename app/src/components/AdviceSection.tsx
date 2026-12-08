import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import type { AdviceEntry } from '@/content/adviceSchema';
import { ThemedText as Text, useThemeStyles } from '@/theme';

type AdviceSectionProps = {
  advice: AdviceEntry;
};

async function openSource(url: string) {
  try {
    await Linking.openURL(url);
  } catch (error) {
    Alert.alert(
      'Unable to open source',
      error instanceof Error ? error.message : 'Please try again later.',
    );
  }
}

export function AdviceSection({ advice }: AdviceSectionProps) {
  const styles = useThemeStyles((theme) =>
    StyleSheet.create({
      card: {
        gap: theme.spacing.sm,
        padding: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.surface,
      },
      title: { color: theme.colors.text, fontSize: theme.typography.heading, fontWeight: '700' },
      status: { color: theme.colors.warning, fontSize: 13, fontWeight: '700' },
      summary: { color: theme.colors.text, lineHeight: 21 },
      sectionTitle: {
        color: theme.colors.text,
        fontSize: 14,
        fontWeight: '700',
        marginTop: theme.spacing.xs,
      },
      item: { color: theme.colors.text, lineHeight: 21 },
      caution: {
        color: theme.colors.warning,
        lineHeight: 20,
        padding: theme.spacing.sm,
        borderRadius: theme.radius.sm,
        backgroundColor: theme.colors.warningSoft,
      },
      sourceList: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md },
      sourceLink: {
        minHeight: 40,
        justifyContent: 'center',
        paddingVertical: theme.spacing.xs,
      },
      sourceText: { color: theme.colors.link, fontWeight: '600', textDecorationLine: 'underline' },
    }),
  );

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Advice
      </Text>
      {advice.status === 'general' && advice.sources.length === 0 ? (
        <Text style={styles.status}>General guidance</Text>
      ) : null}
      <Text style={styles.summary}>{advice.summary}</Text>
      {advice.actions.length > 0 ? (
        <>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Next steps
          </Text>
          {advice.actions.map((action) => (
            <Text key={action} style={styles.item}>
              • {action}
            </Text>
          ))}
        </>
      ) : null}
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        Prevention
      </Text>
      <Text style={styles.item}>{advice.prevention}</Text>
      {advice.caution ? <Text style={styles.caution}>{advice.caution}</Text> : null}
      {advice.sources.length > 0 ? (
        <View>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Sources
          </Text>
          <View style={styles.sourceList}>
            {advice.sources.map((source) => (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Open source: ${source.title}`}
                key={source.url}
                onPress={() => void openSource(source.url)}
                style={styles.sourceLink}
              >
                <Text style={styles.sourceText}>{source.title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
