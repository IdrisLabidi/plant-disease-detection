import { faLeaf, faPlus, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ChatComposer } from '@/chat/ChatComposer';
import { ChatEmptyState } from '@/chat/ChatEmptyState';
import { MessageBubble } from '@/chat/MessageBubble';
import { PLANT_FILTER_OPTIONS } from '@/chat/schemas';
import { useChatSession } from '@/chat/useChatSession';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

export default function NewChat() {
  const { api } = useAuth();
  const theme = useTheme();
  const routeParams = useLocalSearchParams<{
    prompt?: string;
    plantFilter?: string;
    scanId?: string;
  }>();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const {
    messages,
    input,
    setInput,
    plantFilter,
    setPlantFilter,
    sending,
    error,
    sendMessage,
    stopGenerating,
    resetChat,
  } = useChatSession(api);

  useEffect(() => {
    if (!routeParams.prompt || !routeParams.scanId) return;
    resetChat();
    setInput(routeParams.prompt);
    setPlantFilter(routeParams.plantFilter || null);
  }, [
    resetChat,
    routeParams.plantFilter,
    routeParams.prompt,
    routeParams.scanId,
    setInput,
    setPlantFilter,
  ]);

  const styles = useThemeStyles((current) =>
    StyleSheet.create({
      page: {
        flex: 1,
        width: '100%',
        maxWidth: 1060,
        alignSelf: 'center',
        gap: current.spacing.md,
        minHeight: 0,
      },
      headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: current.spacing.md,
      },
      headerCopy: {
        flex: 1,
        minWidth: 0,
      },
      title: {
        fontSize: 30,
        lineHeight: 36,
        fontWeight: '800',
        letterSpacing: -0.6,
        color: current.colors.text,
      },
      newChatButton: {
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        backgroundColor: current.colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      },
      newChatText: {
        color: current.colors.text,
        fontWeight: '700',
        fontSize: 13,
      },
      filterRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: current.spacing.xs,
      },
      filterLabel: {
        color: current.colors.mutedText,
        fontSize: 12,
        fontWeight: '700',
        marginRight: 4,
      },
      chip: {
        minHeight: 34,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        backgroundColor: current.colors.surface,
        borderRadius: current.radius.pill,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        justifyContent: 'center',
      },
      chipActive: {
        backgroundColor: current.colors.primarySoft,
        borderColor: current.colors.primary,
      },
      chipText: {
        color: current.colors.mutedText,
        fontSize: 13,
        fontWeight: '600',
      },
      chipTextActive: {
        color: current.colors.primary,
        fontSize: 13,
        fontWeight: '700',
      },
      chatCard: {
        flex: 1,
        minHeight: 0,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        backgroundColor: current.colors.surface,
        overflow: 'hidden',
      },
      messagesScroll: {
        flex: 1,
        minHeight: 0,
      },
      messagesContent: {
        flexGrow: 1,
        padding: 22,
        gap: current.spacing.md,
      },
      errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginHorizontal: 22,
        marginBottom: current.spacing.sm,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: current.colors.dangerSoft,
      },
      errorBannerText: {
        flex: 1,
        color: current.colors.danger,
        fontSize: 13,
      },
    }),
  );

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  return (
    <View style={styles.page}>
      <View style={styles.headerRow}>
        <View style={styles.headerCopy}>
          <Text accessibilityRole="header" style={styles.title}>
            Agronomy Chat
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New chat"
          onPress={resetChat}
          style={({ pressed }) => [styles.newChatButton, pressed && { opacity: 0.7 }]}
        >
          <FontAwesomeIcon icon={faPlus} size={13} color={theme.colors.primary} />
          <Text style={styles.newChatText}>New chat</Text>
        </Pressable>
      </View>

      <View style={styles.filterRow}>
        <Text style={styles.filterLabel}>Crop focus:</Text>
        {PLANT_FILTER_OPTIONS.map((option) => {
          const active = plantFilter === option.value;
          return (
            <Pressable
              key={option.label}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setPlantFilter(option.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              {option.value ? (
                <FontAwesomeIcon
                  icon={faLeaf}
                  size={11}
                  color={active ? theme.colors.primary : theme.colors.mutedText}
                />
              ) : null}
              <Text style={active ? styles.chipTextActive : styles.chipText}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.chatCard}>
        <ScrollView
          ref={scrollRef}
          style={styles.messagesScroll}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 ? (
            <ChatEmptyState onSelectPrompt={(prompt) => void sendMessage(prompt)} />
          ) : (
            messages.map((message) => <MessageBubble key={message.id} message={message} />)
          )}
        </ScrollView>

        {error ? (
          <View accessibilityLiveRegion="polite" style={styles.errorBanner}>
            <FontAwesomeIcon icon={faTriangleExclamation} size={14} color={theme.colors.danger} />
            <Text style={styles.errorBannerText}>{error}</Text>
          </View>
        ) : null}

        <ChatComposer
          submitOnEnter
          value={input}
          onChangeText={setInput}
          onSend={() => void sendMessage()}
          onStop={stopGenerating}
          sending={sending}
          plantFilter={plantFilter}
        />
      </View>
    </View>
  );
}
