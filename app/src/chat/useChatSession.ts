import { useCallback, useEffect, useRef, useState } from 'react';

import type { ApiClient } from '@/api/client';
import { sendChatMessage } from './api';
import type { ChatMessage } from './schemas';

function createId(prefix: string): string {
  const randomUuid = globalThis.crypto?.randomUUID?.();
  if (randomUuid) return `${prefix}-${randomUuid}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useChatSession(api: ApiClient) {
  const [sessionId, setSessionId] = useState(() => createId('chat'));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [plantFilter, setPlantFilter] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setSending(false);
    setMessages((prev) =>
      prev.map((msg) => (msg.streaming ? { ...msg, streaming: false } : msg)),
    );
  }, []);

  const resetChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setSending(false);
    setMessages([]);
    setError(null);
    setSessionId(createId('chat'));
  }, []);

  const sendMessage = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? input).trim();
      if (!text || sendingRef.current) return;

      const userMsg: ChatMessage = {
        id: createId('user'),
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      };
      const assistantId = createId('assistant');
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        sources: [],
        streaming: true,
        createdAt: new Date().toISOString(),
      };

      if (!overrideText) setInput('');
      setError(null);
      sendingRef.current = true;
      setSending(true);
      setMessages((prev) => [...prev, userMsg, assistantMsg]);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await sendChatMessage(
          api,
          { sessionId, message: text, plantFilter },
          {
            signal: controller.signal,
            onToken: (delta) => {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId ? { ...msg, content: msg.content + delta } : msg,
                ),
              );
            },
            onSources: (sources) => {
              setMessages((prev) =>
                prev.map((msg) => (msg.id === assistantId ? { ...msg, sources } : msg)),
              );
            },
          },
        );

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? {
                  ...msg,
                  streaming: false,
                  content:
                    msg.content.trim().length > 0
                      ? msg.content
                      : 'No response was returned for this query.',
                }
              : msg,
          ),
        );
      } catch (caught) {
        if (caught instanceof Error && caught.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((msg) => (msg.id === assistantId ? { ...msg, streaming: false } : msg)),
          );
          return;
        }
        const message =
          caught instanceof Error ? caught.message : 'Unable to reach the assistant.';
        setError(message);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantId
              ? { ...msg, streaming: false, error: message }
              : msg,
          ),
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        sendingRef.current = false;
        setSending(false);
      }
    },
    [api, input, plantFilter, sessionId],
  );

  return {
    sessionId,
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
  };
}
