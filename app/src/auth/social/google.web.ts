import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { z } from 'zod';
import { loadConfig } from '@/config';
import type { SocialCredentials, SocialProvider } from './types';
import { SocialLoginCancelledError } from './types';

const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
};

WebBrowser.maybeCompleteAuthSession();

export class GoogleProvider implements SocialProvider {
  async signIn(): Promise<SocialCredentials> {
    const config = loadConfig();
    const clientId = config.googleWebClientId;
    if (!clientId) throw new Error('Google sign-in is not configured');
    const nonce = await Crypto.randomUUID();
    const redirectUri = AuthSession.makeRedirectUri({ path: 'oauth/callback' });
    const request = new AuthSession.AuthRequest({
      clientId,
      redirectUri,
      scopes: ['openid', 'email', 'profile'],
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
      extraParams: { nonce },
    });
    const result = await request.promptAsync(discovery);
    if (result.type !== 'success') throw new SocialLoginCancelledError();
    if (!result.params.code || !request.codeVerifier) throw new Error('Google did not return an authorization code');
    if (result.params.state !== request.state) throw new Error('Google OAuth state did not match');

    const exchangeResponse = await fetch(`${config.apiUrl}/auth/oauth/google/exchange`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Platform': 'web',
      },
      body: JSON.stringify({
        code: result.params.code,
        code_verifier: request.codeVerifier,
        redirect_uri: redirectUri,
        client_id: clientId,
        nonce,
      }),
    });
    if (!exchangeResponse.ok) {
      const contentType = exchangeResponse.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        const errorBody: unknown = await exchangeResponse.json();
        const parsedError = z.object({ detail: z.string() }).safeParse(errorBody);
        if (parsedError.success) throw new Error(parsedError.data.detail);
      }
      throw new Error('Google authorization code could not be exchanged by the server');
    }
    const responseBody: unknown = await exchangeResponse.json();
    const { id_token: idToken } = z.object({ id_token: z.string().min(1) }).parse(responseBody);
    return { provider: 'google', idToken, nonce };
  }
}
