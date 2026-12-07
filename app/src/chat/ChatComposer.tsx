import { faPaperPlane, faStop } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputKeyPressEvent,
} from 'react-native';

import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';
import { MAX_CHAT_MESSAGE_LENGTH } from './schemas';

type ChatComposerProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
  sending: boolean;
  plantFilter: string | null;
  submitOnEnter?: boolean;
  compact?: boolean;
};

export function ChatComposer({
  value,
  onChangeText,
  onSend,
  onStop,
  sending,
  plantFilter,
  submitOnEnter = false,
  compact = false,
}: ChatComposerProps) {
  const theme = useTheme();
  const canSend = value.trim().length > 0 && !sending;

  const styles = useThemeStyles((current) =>
    StyleSheet.create({
      wrap: {
        borderTopWidth: 1,
        borderTopColor: current.colors.subtleBorder,
        padding: compact ? current.spacing.sm : 16,
        backgroundColor: current.colors.surface,
        gap: 8,
      },
      row: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: current.spacing.sm,
      },
      input: {
        flex: 1,
        minHeight: 46,
        maxHeight: 140,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        backgroundColor: current.colors.background,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 11,
        color: current.colors.text,
        fontSize: 15,
        ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : {}),
      },
      sendButton: {
        width: 46,
        height: 46,
        borderRadius: 14,
        backgroundColor: current.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      },
      sendButtonDisabled: {
        opacity: 0.45,
      },
      stopButton: {
        width: 46,
        height: 46,
        borderRadius: 14,
        backgroundColor: current.colors.danger,
        alignItems: 'center',
        justifyContent: 'center',
      },
      disclaimer: {
        color: current.colors.mutedText,
        fontSize: 11,
        textAlign: 'center',
      },
    }),
  );

  const handleKeyPress = (event: TextInputKeyPressEvent) => {
    if (!submitOnEnter || Platform.OS !== 'web') return;
    const nativeEvent = event.nativeEvent as TextInputKeyPressEvent['nativeEvent'] & {
      shiftKey?: boolean;
    };
    if (nativeEvent.key === 'Enter' && !nativeEvent.shiftKey) {
      event.preventDefault();
      onSend();
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Chat message"
          maxLength={MAX_CHAT_MESSAGE_LENGTH}
          multiline
          placeholder={
            plantFilter
              ? `Ask about ${plantFilter} diseases or care...`
              : 'Ask about plant symptoms, treatments, or prevention...'
          }
          placeholderTextColor={theme.colors.mutedText}
          value={value}
          onChangeText={onChangeText}
          onKeyPress={handleKeyPress}
          editable={!sending}
          style={styles.input}
        />
        {sending ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Stop generating"
            onPress={onStop}
            style={({ pressed }) => [styles.stopButton, pressed && { opacity: 0.8 }]}
          >
            <FontAwesomeIcon icon={faStop} size={16} color={theme.colors.onPrimary} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send message"
            disabled={!canSend}
            onPress={onSend}
            style={({ pressed }) => [
              styles.sendButton,
              !canSend && styles.sendButtonDisabled,
              pressed && canSend && { opacity: 0.8 },
            ]}
          >
            <FontAwesomeIcon icon={faPaperPlane} size={16} color={theme.colors.onPrimary} />
          </Pressable>
        )}
      </View>
      <Text style={styles.disclaimer}>
        Guidance supports decision-making and does not replace a qualified agronomist.
      </Text>
    </View>
  );
}
