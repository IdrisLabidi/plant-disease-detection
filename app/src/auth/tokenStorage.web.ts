export async function getRefreshToken(): Promise<string | null> {
  // Refresh cookies are HttpOnly and intentionally unavailable to JavaScript.
  globalThis.localStorage?.removeItem('refresh_token');
  return null;
}

export async function setRefreshToken(_token: string): Promise<void> {
  // The backend owns cookie creation and rotation.
}

export async function clearRefreshToken(): Promise<void> {
  // Cookie deletion is performed by the backend logout endpoint.
  globalThis.localStorage?.removeItem('refresh_token');
}
