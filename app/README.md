# FloraScan app

The app is built with Expo, React Native, and Expo Router. It can run in a web
browser or as a native Android/iOS app.

## Requirements

- Node.js and npm versions supported by Expo SDK 58
- The backend running locally for live API features (see `../backend/README.md`)
- Android Studio and an Android SDK for a local Android build
- Xcode on macOS for a local iOS build

## Install

From the app directory, install dependencies and create the local environment
file:

```bash
npm ci
cp .env.example .env.local
```

In Windows PowerShell, create the environment file with:

```powershell
Copy-Item .env.example .env.local
```

`uv sync` only installs Python dependencies. The Expo base TypeScript config
comes from the app's npm dependencies, so run `npm ci` in this directory if
VS Code reports that `expo/tsconfig.base.json` is missing.

Set `EXPO_PUBLIC_API_URL` in `.env.local` to the backend URL. For a browser on
the same computer, `http://localhost:8000` is suitable. For a physical device,
use the computer's LAN address instead of `localhost`.

The app configuration also supports:

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Backend base URL; required |
| `EXPO_PUBLIC_APP_SCHEME` | Deep-link scheme; defaults to `plant-disease` |
| `EXPO_PUBLIC_MOCK` | Set to `1` to run the UI with mock data and no backend |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Optional Google sign-in client ID for web |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Optional Google sign-in client ID for Android |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Optional Google sign-in client ID for iOS |
| `EXPO_PUBLIC_FACEBOOK_APP_ID` | Optional Facebook sign-in app ID |
| `EXPO_PUBLIC_IOS_BUNDLE_ID` | iOS bundle identifier for native builds |
| `EXPO_PUBLIC_ANDROID_PACKAGE` | Android application ID for native builds |

Mock mode still needs a valid `EXPO_PUBLIC_API_URL` value in the environment.
OAuth credentials are only needed when configuring the corresponding sign-in
provider. Native Google and Facebook sign-in require an Expo development build,
not Expo Go.

## Run

Start the web app:

```bash
npm run web
```

From the app directory, start the Expo development server and choose a target
with:

```bash
npm start
```

Run on a native device or simulator:

```bash
npm run android
npm run ios
```

For a UI-only run, set `EXPO_PUBLIC_MOCK=1` in `.env.local` before starting
Expo. You can also use `EXPO_PUBLIC_MOCK=1 npm run web` on macOS/Linux.

## Checks

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
```

Use an HTTPS `EXPO_PUBLIC_API_URL` for production builds.
