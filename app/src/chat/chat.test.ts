import { ApiClient } from '@/api/client';
import { sendChatMessage } from './api';
import { parseSseBuffer } from './sse';

describe('parseSseBuffer', () => {
  it('parses complete SSE blocks and keeps incomplete trailing buffer', () => {
    const chunk =
      'event: token\r\ndata: {"delta":"Hello "}\r\n\r\n' +
      'event: token\ndata: {"delta":"world"}\n\n' +
      'event: sources\ndata: {"sources":[';

    const { events, rest } = parseSseBuffer(chunk);

    expect(events).toEqual([
      { event: 'token', data: '{"delta":"Hello "}' },
      { event: 'token', data: '{"delta":"world"}' },
    ]);
    expect(rest).toBe('event: sources\ndata: {"sources":[');
  });
});

describe('sendChatMessage', () => {
  const makeClient = () =>
    new ApiClient({
      baseUrl: 'https://api.example.com',
      getAccessToken: () => 'access-token',
      setAccessToken: jest.fn(),
      getRefreshToken: async () => null,
      setRefreshToken: jest.fn(),
      clearSession: jest.fn(),
    });

  it('streams token and source events via ReadableStream', async () => {
    const encoder = new TextEncoder();
    const chunks = [
      encoder.encode('event: token\ndata: {"delta":"Prune "}\n\n'),
      encoder.encode('event: token\ndata: {"delta":"infected leaves."}\n\n'),
      encoder.encode(
        'event: sources\ndata: {"sources":[{"source_fichier":"Apple_black-rot_1.pdf","plante":"Apple","content":"Remove mummified fruit.","metadata":{"plante":"Apple"},"score":0.91}]}\n\n',
      ),
      encoder.encode('event: done\ndata: {}\n\n'),
    ];
    let idx = 0;

    global.fetch = jest.fn(async (_input, init) => {
      const body = JSON.parse(String(init?.body));
      expect(body).toEqual({
        session_id: 'chat-1',
        message: 'How to treat black rot?',
        plant_filter: 'Apple',
      });
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'Content-Type': 'text/event-stream' }),
        body: {
          getReader: () => ({
            read: async () =>
              idx < chunks.length
                ? { value: chunks[idx++], done: false }
                : { value: undefined, done: true },
            releaseLock: jest.fn(),
          }),
        },
      } as unknown as Response;
    }) as typeof fetch;

    const tokens: string[] = [];
    let receivedSources: unknown[] = [];

    await sendChatMessage(
      makeClient(),
      { sessionId: 'chat-1', message: 'How to treat black rot?', plantFilter: 'Apple' },
      {
        onToken: (delta) => tokens.push(delta),
        onSources: (sources) => {
          receivedSources = sources;
        },
      },
    );

    expect(tokens.join('')).toBe('Prune infected leaves.');
    expect(receivedSources).toHaveLength(1);
    expect(receivedSources[0]).toMatchObject({
      source_fichier: 'Apple_black-rot_1.pdf',
      plante: 'Apple',
    });
  });

  it('falls back to response.text() when ReadableStream is unavailable', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'Content-Type': 'text/event-stream' }),
      body: null,
      text: async () =>
        'event: token\ndata: {"delta":"Fallback reply"}\n\nevent: done\ndata: {}\n\n',
    })) as unknown as typeof fetch;

    const tokens: string[] = [];
    await sendChatMessage(
      makeClient(),
      { sessionId: 'chat-2', message: 'Hello', plantFilter: null },
      {
        onToken: (delta) => tokens.push(delta),
        onSources: jest.fn(),
      },
    );

    expect(tokens.join('')).toBe('Fallback reply');
  });

  it('surfaces backend 503 detail when RAG chat is unavailable', async () => {
    global.fetch = jest.fn(
      async () =>
        new Response(
          JSON.stringify({
            detail: 'RAG chat is unavailable. Configure OLLAMA_BASE_URL and the Qdrant collection.',
          }),
          { status: 503, headers: { 'Content-Type': 'application/json' } },
        ),
    ) as typeof fetch;

    await expect(
      sendChatMessage(
        makeClient(),
        { sessionId: 'chat-3', message: 'Hello', plantFilter: null },
        { onToken: jest.fn(), onSources: jest.fn() },
      ),
    ).rejects.toThrow('RAG chat is unavailable');
  });
});
