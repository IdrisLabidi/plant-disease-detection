import { FacebookProvider } from './facebook.native';
import { GoogleProvider } from './google.native';
import type { SocialCredentials, SocialProvider, SocialProviderName } from './types';

export function createSocialProvider(name: SocialProviderName): SocialProvider {
  return name === 'google' ? new GoogleProvider() : new FacebookProvider();
}

export async function signInWithProvider(
  name: SocialProviderName,
  providers?: Partial<Record<SocialProviderName, SocialProvider>>,
): Promise<SocialCredentials> {
  return (providers?.[name] ?? createSocialProvider(name)).signIn();
}
