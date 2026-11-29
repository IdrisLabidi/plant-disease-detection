import { ApiClient } from './client';

describe('ApiClient refresh single-flight', () => {
  it('reports an HTML API response as a configuration error', async () => {
    global.fetch = jest.fn(
      async () =>
        new Response('<!doctype html><title>Expo</title>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
    ) as typeof fetch;

    const client = new ApiClient({
      baseUrl: 'https://api.example.com',
      getAccessToken: () => null,
      setAccessToken: jest.fn(),
      getRefreshToken: async () => null,
      setRefreshToken: jest.fn(),
      clearSession: jest.fn(),
    });

    await expect(client.request('/auth/login', { method: 'POST' }, false)).rejects.toThrow(
      'EXPO_PUBLIC_API_URL',
    );
  });

  it('runs only one refresh for concurrent calls', async () => {
    let refreshToken = 'old-refresh-token-123456789';
    let accessToken: string | null = 'old-access';
    let fetchCalls = 0;
    const clearSession = jest.fn(async () => {
      refreshToken = '';
      accessToken = null;
    });

    global.fetch = jest.fn(async (input) => {
      const url = String(input);
      fetchCalls += 1;
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({
            access_token: 'new-access',
            refresh_token: 'new-refresh-token-123456789',
            expires_in: 900,
            user: {
              id: '00000000-0000-0000-0000-000000000001',
              email: 'user@example.com',
              email_verified: true,
              display_name: 'User',
              created_at: '2026-01-01T00:00:00Z',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const client = new ApiClient({
      baseUrl: 'https://api.example.com',
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token;
      },
      getRefreshToken: async () => refreshToken,
      setRefreshToken: async (token) => {
        refreshToken = token;
      },
      clearSession,
    });

    const [first, second] = await Promise.all([client.refresh(), client.refresh()]);

    expect(first.access_token).toBe('new-access');
    expect(second.access_token).toBe('new-access');
    expect(fetchCalls).toBe(1);
  });

  it('clears the session when refresh fails', async () => {
    const clearSession = jest.fn(async () => {});
    global.fetch = jest.fn(
      async () =>
        new Response(JSON.stringify({ detail: 'Invalid refresh token' }), { status: 401 }),
    ) as typeof fetch;

    const client = new ApiClient({
      baseUrl: 'https://api.example.com',
      getAccessToken: () => 'access',
      setAccessToken: jest.fn(),
      getRefreshToken: async () => 'old-refresh-token-123456789',
      setRefreshToken: jest.fn(),
      clearSession,
    });

    await expect(client.refresh()).rejects.toMatchObject({ status: 401 });
    expect(clearSession).toHaveBeenCalledTimes(1);
  });

  it('refreshes through the HttpOnly cookie without reading or sending a refresh token', async () => {
    const fetchMock: jest.MockedFunction<typeof fetch> = jest.fn(async (_input, _init) =>
      new Response(
        JSON.stringify({
          access_token: 'cookie-access',
          expires_in: 900,
          user: {
            id: '00000000-0000-0000-0000-000000000001',
            email: 'user@example.com',
            email_verified: true,
            display_name: 'User',
            created_at: '2026-01-01T00:00:00Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    global.fetch = fetchMock as typeof fetch;
    const setRefreshToken = jest.fn();
    const client = new ApiClient({
      baseUrl: 'https://api.example.com',
      getAccessToken: () => null,
      setAccessToken: jest.fn(),
      getRefreshToken: async () => null,
      setRefreshToken,
      clearSession: jest.fn(),
      refreshTokenMode: 'cookie',
    });

    await client.refresh();

    const [, init] = fetchMock.mock.calls[0];
    expect(init?.credentials).toBe('include');
    expect(new Headers(init?.headers).get('X-Client-Platform')).toBe('web');
    expect(init?.body).toBeUndefined();
    expect(setRefreshToken).not.toHaveBeenCalled();
  });

  it('uses cookie refresh and a single retry for binary requests', async () => {
    let imageRequests = 0;
    const fetchMock: jest.MockedFunction<typeof fetch> = jest.fn(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return new Response(
          JSON.stringify({
            access_token: 'cookie-access',
            expires_in: 900,
            user: {
              id: '00000000-0000-0000-0000-000000000001',
              email: 'user@example.com',
              email_verified: true,
              display_name: 'User',
              created_at: '2026-01-01T00:00:00Z',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      imageRequests += 1;
      return imageRequests === 1
        ? new Response(null, { status: 401 })
        : new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    });
    global.fetch = fetchMock as typeof fetch;
    const client = new ApiClient({
      baseUrl: 'https://api.example.com',
      getAccessToken: () => 'old-access',
      setAccessToken: jest.fn(),
      getRefreshToken: async () => null,
      setRefreshToken: jest.fn(),
      clearSession: jest.fn(),
      refreshTokenMode: 'cookie',
    });

    await expect(client.requestBinary('/scan/image')).resolves.toEqual(new Uint8Array([1, 2, 3]).buffer);
    expect(imageRequests).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [url, init] of fetchMock.mock.calls) {
      expect(init?.credentials).toBe('include');
      expect(new Headers(init?.headers).get('X-Client-Platform')).toBe('web');
      if (String(url).endsWith('/auth/refresh')) expect(init?.body).toBeUndefined();
    }
  });
});
