import {
  faBookOpen,
  faChevronDown,
  faChevronUp,
  faRobot,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';
import { MarkdownText } from './MarkdownText';
import type { ChatMessage, ChatSource } from './schemas';

function formatScore(score: number | null | undefined): string | null {
  if (typeof score !== 'number' || Number.isNaN(score)) return null;
  return `${Math.round(Math.max(0, Math.min(1, score)) * 100)}% match`;
}

function SourceList({ sources }: { sources: ChatSource[] }) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const styles = useThemeStyles((current) =>
    StyleSheet.create({
      wrap: {
        marginTop: current.spacing.sm,
        paddingTop: current.spacing.sm,
        borderTopWidth: 1,
        borderTopColor: current.colors.subtleBorder,
        gap: current.spacing.xs,
      },
      toggle: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 4,
      },
      toggleLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      },
      toggleText: {
        color: current.colors.primary,
        fontSize: 12,
        fontWeight: '700',
      },
      list: {
        gap: current.spacing.xs,
        marginTop: 4,
      },
      item: {
        backgroundColor: current.colors.surface,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        borderRadius: 12,
        padding: 10,
        gap: 6,
      },
      itemHeader: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
      },
      sourceBadge: {
        borderRadius: current.radius.pill,
        backgroundColor: current.colors.primarySoft,
        paddingHorizontal: 8,
        paddingVertical: 3,
      },
      sourceBadgeText: {
        color: current.colors.primary,
        fontSize: 11,
        fontWeight: '700',
      },
      metaBadge: {
        borderRadius: current.radius.pill,
        backgroundColor: current.colors.background,
        paddingHorizontal: 8,
        paddingVertical: 3,
      },
      metaBadgeText: {
        color: current.colors.mutedText,
        fontSize: 11,
        fontWeight: '600',
      },
      excerpt: {
        color: current.colors.mutedText,
        fontSize: 12,
        lineHeight: 18,
      },
    }),
  );

  if (sources.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.toggle}
      >
        <View style={styles.toggleLeft}>
          <FontAwesomeIcon icon={faBookOpen} size={12} color={theme.colors.primary} />
          <Text style={styles.toggleText}>Sources ({sources.length})</Text>
        </View>
        <FontAwesomeIcon
          icon={expanded ? faChevronUp : faChevronDown}
          size={12}
          color={theme.colors.primary}
        />
      </Pressable>
      {expanded ? (
        <View style={styles.list}>
          {sources.map((source, index) => {
            const matchLabel = formatScore(source.score);
            return (
              <View key={`${source.source_fichier ?? 'source'}-${index}`} style={styles.item}>
                <View style={styles.itemHeader}>
                  <View style={styles.sourceBadge}>
                    <Text style={styles.sourceBadgeText}>
                      {source.source_fichier || `Document ${index + 1}`}
                    </Text>
                  </View>
                  {source.plante ? (
                    <View style={styles.metaBadge}>
                      <Text style={styles.metaBadgeText}>{source.plante}</Text>
                    </View>
                  ) : null}
                  {matchLabel ? (
                    <View style={styles.metaBadge}>
                      <Text style={styles.metaBadgeText}>{matchLabel}</Text>
                    </View>
                  ) : null}
                </View>
                <Text numberOfLines={4} style={styles.excerpt}>
                  {source.content}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

export function MessageBubble({
  message,
  compact = false,
}: {
  message: ChatMessage;
  compact?: boolean;
}) {
  const theme = useTheme();
  const isUser = message.role === 'user';
  const styles = useThemeStyles((current) =>
    StyleSheet.create({
      row: {
        width: '100%',
        alignItems: isUser ? 'flex-end' : 'flex-start',
      },
      userBubble: {
        maxWidth: compact ? '86%' : '76%',
        backgroundColor: current.colors.primary,
        borderRadius: 18,
        borderBottomRightRadius: 4,
        paddingHorizontal: 16,
        paddingVertical: 12,
      },
      userText: {
        color: current.colors.onPrimary,
        fontSize: 15,
        lineHeight: 22,
      },
      assistantBubble: {
        maxWidth: compact ? '94%' : '86%',
        backgroundColor: current.colors.background,
        borderWidth: 1,
        borderColor: message.error ? current.colors.danger : current.colors.subtleBorder,
        borderRadius: 18,
        borderBottomLeftRadius: 4,
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 6,
      },
      assistantHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      },
      assistantIcon: {
        width: 24,
        height: 24,
        borderRadius: 8,
        backgroundColor: current.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      },
      assistantLabel: {
        fontSize: 12,
        fontWeight: '700',
        color: current.colors.primary,
      },
      typingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 2,
      },
      typingText: {
        color: current.colors.mutedText,
        fontSize: 13,
      },
      inlineError: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: current.colors.dangerSoft,
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 8,
      },
      inlineErrorText: {
        flex: 1,
        color: current.colors.danger,
        fontSize: 13,
        lineHeight: 18,
      },
    }),
  );

  if (isUser) {
    return (
      <View style={styles.row}>
        <View style={styles.userBubble}>
          <Text selectable style={styles.userText}>
            {message.content}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={styles.assistantBubble}>
        <View style={styles.assistantHeader}>
          <View style={styles.assistantIcon}>
            <FontAwesomeIcon icon={faRobot} size={12} color={theme.colors.primary} />
          </View>
          <Text style={styles.assistantLabel}>FloraScan Assistant</Text>
          {message.streaming && message.content.length > 0 ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : null}
        </View>

        {message.streaming && message.content.length === 0 ? (
          <View style={styles.typingRow}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.typingText}>Searching agronomic references...</Text>
          </View>
        ) : null}

        {message.content.length > 0 ? <MarkdownText content={message.content} /> : null}

        {message.error ? (
          <View style={styles.inlineError}>
            <FontAwesomeIcon icon={faTriangleExclamation} size={13} color={theme.colors.danger} />
            <Text style={styles.inlineErrorText}>{message.error}</Text>
          </View>
        ) : null}

        {message.sources && message.sources.length > 0 ? (
          <SourceList sources={message.sources} />
        ) : null}
      </View>
    </View>
  );
}
