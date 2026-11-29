import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { loadConfig } from '@/config';
import type { SocialCredentials, SocialProvider } from './types';
import { SocialLoginCancelledError } from './types';

const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://www.facebook.com/v22.0/dialog/oauth',
};

WebBrowser.maybeCompleteAuthSession();

export class FacebookProvider implements SocialProvider {
  async signIn(): Promise<SocialCredentials> {
    const clientId = loadConfig().facebookAppId;
    if (!clientId) throw new Error('Facebook sign-in is not configured');
    const request = new AuthSession.AuthRequest({
      clientId,
      redirectUri: AuthSession.makeRedirectUri({ path: 'oauth/callback' }),
      scopes: ['public_profile', 'email'],
      responseType: AuthSession.ResponseType.Token,
    });
    const result = await request.promptAsync(discovery);
    if (result.type !== 'success') throw new SocialLoginCancelledError();
    const accessToken = result.authentication?.accessToken;
    if (!accessToken) throw new Error('Facebook did not return an access token');
    return { provider: 'facebook', accessToken };
  }
}
