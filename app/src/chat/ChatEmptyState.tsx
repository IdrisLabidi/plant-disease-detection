import { faRobot, faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';
import { STARTER_PROMPTS } from './schemas';

export function ChatEmptyState({
  onSelectPrompt,
  compact = false,
}: {
  onSelectPrompt: (prompt: string) => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  const styles = useThemeStyles((current) =>
    StyleSheet.create({
      wrap: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: compact ? 16 : 28,
        gap: current.spacing.md,
      },
      iconTile: {
        width: 72,
        height: 72,
        borderRadius: 24,
        backgroundColor: current.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      },
      title: {
        fontSize: compact ? 19 : 22,
        fontWeight: '800',
        textAlign: 'center',
        color: current.colors.text,
      },
      copy: {
        maxWidth: 480,
        textAlign: 'center',
        color: current.colors.mutedText,
        lineHeight: 21,
        fontSize: 14,
      },
      promptList: {
        width: '100%',
        maxWidth: 560,
        gap: current.spacing.xs,
        marginTop: current.spacing.xs,
      },
      promptCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        backgroundColor: current.colors.background,
      },
      promptText: {
        flex: 1,
        color: current.colors.text,
        fontSize: 14,
        fontWeight: '600',
      },
    }),
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.iconTile}>
        <FontAwesomeIcon icon={faRobot} size={30} color={theme.colors.primary} />
      </View>
      <Text style={styles.title}>Ask FloraScan Assistant</Text>
      <Text style={styles.copy}>
        Answers are grounded in your ingested plant-disease reference documents with citations
        attached whenever sources match.
      </Text>
      <View style={styles.promptList}>
        {STARTER_PROMPTS.map((prompt) => (
          <Pressable
            key={prompt}
            accessibilityRole="button"
            onPress={() => onSelectPrompt(prompt)}
            style={({ pressed }) => [styles.promptCard, pressed && { opacity: 0.75 }]}
          >
            <FontAwesomeIcon icon={faWandMagicSparkles} size={14} color={theme.colors.primary} />
            <Text style={styles.promptText}>{prompt}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
