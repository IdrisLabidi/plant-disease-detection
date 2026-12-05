# OAuth app setup

## Expo values

- `EXPO_PUBLIC_APP_SCHEME`: custom app scheme, default `plant-disease`.
- `EXPO_PUBLIC_IOS_BUNDLE_ID`: iOS bundle identifier.
- `EXPO_PUBLIC_ANDROID_PACKAGE`: Android application/package name.
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: Google OAuth web client ID.
- `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`: Google OAuth Android client ID.
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`: Google OAuth iOS client ID.
- `EXPO_PUBLIC_GOOGLE_IOS_REVERSED_CLIENT_ID`: iOS reversed client ID used by the native
  Google plugin.
- `EXPO_PUBLIC_FACEBOOK_APP_ID`: public Facebook application ID.
- `EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN`: Meta client token used by the native Facebook SDK config plugin.

Never put a Facebook app secret or backend secret in `EXPO_PUBLIC_*` variables. The Facebook client
token is public app configuration, not the app secret.

## Google

Configure one web OAuth client and, for native builds, Android and iOS clients.

- Add the Expo web redirect origin/redirect URI to the Google web client.
  - For local web testing, add `http://127.0.0.1:8081` and `http://localhost:8081`
    as authorized JavaScript origins.
  - Add the exact OAuth callback URI `http://127.0.0.1:8081/oauth/callback` or
    `http://localhost:8081/oauth/callback` as an authorized redirect URI.
- Android: add the app package and signing certificate SHA-1/SHA-256 fingerprints.
- iOS: add the bundle identifier and put the reversed iOS client ID in
  `EXPO_PUBLIC_GOOGLE_IOS_REVERSED_CLIENT_ID`.
- Set all public client IDs in the app and include all accepted IDs in backend
  `GOOGLE_CLIENT_IDS`.
- Configure `GOOGLE_CLIENT_SECRET` on the backend for the same Web OAuth client. Keep it in the
  backend environment only; the browser sends its PKCE code and verifier to the backend exchange
  endpoint, which redeems the code and validates the returned ID token.

Native sign-in uses `@react-native-google-signin/google-signin` and requires a development build.
Web sign-in uses authorization code with PKCE through `expo-auth-session`.

## Facebook

- Set `EXPO_PUBLIC_FACEBOOK_APP_ID` to the public app ID used by backend `FACEBOOK_APP_ID`.
- Set `EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN` to the Meta client token from the app's advanced settings.
- Android: configure the package name and key hashes in Meta's Android settings.
- iOS: configure the bundle identifier and `fb<APP_ID>` URL scheme.
- Web: configure the Expo web redirect origin in Meta's valid OAuth redirect URIs.

Native sign-in uses `react-native-fbsdk-next` and requires a development build.
The Expo config plugin enables native SDK auto-initialization; rebuild the development app after
changing Facebook plugin settings.
Web sign-in uses `expo-auth-session`.

## Web refresh cookies

Set `FRONTEND_URL` and `CORS_ORIGINS` on the backend to explicit web origins. Do not use `*` with
credentialed CORS. Production cookie sessions use `Secure`, `HttpOnly`, `SameSite=None`, and the
`/auth` path; browser refresh and logout requests also require a matching `Origin` header.

## Deep links

The app uses Expo Router routes:

- `/(auth)/reset-password/[token]`
- `/(auth)/verify-email/[token]`

The custom scheme is `plant-disease://` by default. Public universal/app link domains
could not be verified and must be supplied before associating domains.
