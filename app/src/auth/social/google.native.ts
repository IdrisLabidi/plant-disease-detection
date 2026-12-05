import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { loadConfig } from '@/config';
import type { SocialCredentials, SocialProvider } from './types';
import { SocialLoginCancelledError } from './types';

export class GoogleProvider implements SocialProvider {
  async signIn(): Promise<SocialCredentials> {
    const config = loadConfig();
    if (!config.googleWebClientId) throw new Error('Google sign-in is not configured');
    GoogleSignin.configure({
      webClientId: config.googleWebClientId,
      ...(config.googleIosClientId ? { iosClientId: config.googleIosClientId } : {}),
    });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();
    if (result.type === 'cancelled') throw new SocialLoginCancelledError();
    const idToken = result.data.idToken;
    if (!idToken) throw new Error('Google did not return an ID token');
    return { provider: 'google', idToken };
  }
}

