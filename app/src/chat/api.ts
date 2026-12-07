import type { ApiClient } from '@/api/client';
import {
  chatSourcesEventSchema,
  chatTokenEventSchema,
  type ChatSource,
} from './schemas';
import { parseSseBuffer, type SseEvent } from './sse';

export type SendChatParams = {
  sessionId: string;
  message: string;
  plantFilter: string | null;
};

export type SendChatCallbacks = {
  onToken: (delta: string) => void;
  onSources: (sources: ChatSource[]) => void;
  signal?: AbortSignal;
};

function handleSseEvent(event: SseEvent, callbacks: SendChatCallbacks): boolean {
  if (event.event === 'token' && event.data) {
    const parsed = chatTokenEventSchema.safeParse(JSON.parse(event.data));
    if (parsed.success && parsed.data.delta) {
      callbacks.onToken(parsed.data.delta);
    }
    return false;
  }

  if (event.event === 'sources' && event.data) {
    const parsed = chatSourcesEventSchema.safeParse(JSON.parse(event.data));
    if (parsed.success) {
      callbacks.onSources(parsed.data.sources);
    }
    return false;
  }

  return event.event === 'done';
}

export async function sendChatMessage(
  api: ApiClient,
  params: SendChatParams,
  callbacks: SendChatCallbacks,
): Promise<void> {
  const payload = JSON.stringify({
    session_id: params.sessionId,
    message: params.message,
    ...(params.plantFilter ? { plant_filter: params.plantFilter } : {}),
  });

  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    signal: callbacks.signal,
  };

  const response = await api.requestStream('/chat/stream', init, true);
  const reader = response.body?.getReader?.();

  if (!reader) {
    // Runtimes without ReadableStream (e.g. React Native) receive the full SSE body in response.text().
    const rawText = await response.text();
    const { events } = parseSseBuffer(`${rawText.trimEnd()}\n\n`);
    for (const event of events) {
      if (handleSseEvent(event, callbacks)) return;
    }
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = parseSseBuffer(buffer);
      buffer = rest;

      for (const event of events) {
        if (handleSseEvent(event, callbacks)) return;
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const { events } = parseSseBuffer(`${buffer}\n\n`);
      for (const event of events) {
        if (handleSseEvent(event, callbacks)) return;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
