export type SseEvent = {
  event: string;
  data: string;
};

/**
 * Splits an accumulated SSE text buffer into complete events and the trailing incomplete buffer.
 */
export function parseSseBuffer(buffer: string): { events: SseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: SseEvent[] = [];

  for (const block of blocks) {
    if (!block.trim()) continue;
    let event = 'message';
    const dataLines: string[] = [];

    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      const colonIdx = line.indexOf(':');
      const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
      const rawValue = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
      const value = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;

      if (field === 'event') event = value;
      else if (field === 'data') dataLines.push(value);
    }

    events.push({ event, data: dataLines.join('\n') });
  }

  return { events, rest };
}
