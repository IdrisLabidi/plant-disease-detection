import type { z } from 'zod';
import { tokenResponseSchema } from './schemas';

export type TokenResponse = z.infer<typeof tokenResponseSchema>;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type ApiClientOptions = {
  baseUrl: string;
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  getRefreshToken: () => Promise<string | null>;
  setRefreshToken: (token: string) => Promise<void>;
  clearSession: () => Promise<void>;
  refreshTokenMode?: 'body' | 'cookie';
};

export class ApiClient {
  private refreshPromise: Promise<TokenResponse> | null = null;

  constructor(private options: ApiClientOptions) {}

  async refresh(): Promise<TokenResponse> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.runRefresh();
    }
    try {
      return await this.refreshPromise;
    } finally {
      this.refreshPromise = null;
    }
  }

  private async runRefresh(): Promise<TokenResponse> {
    const refreshToken = await this.options.getRefreshToken();
    const mode = this.options.refreshTokenMode ?? 'body';
    if (mode === 'body' && !refreshToken) throw new ApiError(401, 'Session expired');
    const headers = new Headers({ Accept: 'application/json' });
    if (mode === 'cookie') headers.set('X-Client-Platform', 'web');
    if (mode === 'body') headers.set('Content-Type', 'application/json');
    const response = await fetch(`${this.options.baseUrl}/auth/refresh`, {
      method: 'POST',
      headers,
      ...(mode === 'body' ? { body: JSON.stringify({ refresh_token: refreshToken }) } : {}),
      ...(mode === 'cookie' ? { credentials: 'include' as const } : {}),
    });
    if (!response.ok) {
      if (response.status === 401) await this.options.clearSession();
      throw new ApiError(response.status, 'Session expired');
    }
    const json = await response.json();
    const parsed = tokenResponseSchema.parse(json);
    if (mode === 'body' && parsed.refresh_token) await this.options.setRefreshToken(parsed.refresh_token);
    this.options.setAccessToken(parsed.access_token);
    return parsed;
  }

  async request<T>(path: string, init: RequestInit = {}, authenticated = true): Promise<T> {
    const execute = async (retryUnauthorized: boolean): Promise<Response> => {
      const headers = new Headers(init.headers);
      if (!headers.has('Accept')) headers.set('Accept', 'application/json');
      if (this.options.refreshTokenMode === 'cookie') headers.set('X-Client-Platform', 'web');
      const accessToken = this.options.getAccessToken();
      if (authenticated && accessToken) {
        headers.set('Authorization', `Bearer ${accessToken}`);
      }
      const response = await fetch(`${this.options.baseUrl}${path}`, {
        ...init,
        headers,
        ...(this.options.refreshTokenMode === 'cookie' ? { credentials: 'include' } : {}),
      });
      if (response.status === 401 && authenticated && retryUnauthorized) {
        await this.refresh();
        return execute(false);
      }
      return response;
    };

    const response = await execute(true);
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('text/html')) {
      throw new ApiError(
        response.status,
        'API URL is not returning JSON. Verify EXPO_PUBLIC_API_URL points to the FastAPI server.',
      );
    }
    if (!response.ok) {
      let message = 'Request failed';
      try {
        const body = await response.json();
        if (typeof body?.detail === 'string') message = body.detail;
      } catch {}
      throw new ApiError(response.status, message);
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  }

  async requestBinary(path: string): Promise<ArrayBuffer> {
    const execute = async (retryUnauthorized: boolean): Promise<Response> => {
      const headers = new Headers({ Accept: 'image/png,image/jpeg,*/*' });
      if (this.options.refreshTokenMode === 'cookie') headers.set('X-Client-Platform', 'web');
      const accessToken = this.options.getAccessToken();
      if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
      const response = await fetch(`${this.options.baseUrl}${path}`, {
        headers,
        ...(this.options.refreshTokenMode === 'cookie' ? { credentials: 'include' } : {}),
      });
      if (response.status === 401 && retryUnauthorized) {
        await this.refresh();
        return execute(false);
      }
      return response;
    };
    const response = await execute(true);
    if (!response.ok) throw new ApiError(response.status, 'Unable to load scan image');
    return response.arrayBuffer();
  }
}
