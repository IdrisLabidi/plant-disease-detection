import { userSchema } from '@/api/schemas';

const USER_KEY = 'saved_user';

export async function getSavedUser() {
  try {
    const value = globalThis.localStorage?.getItem(USER_KEY);
    if (!value) return null;
    const parsed = userSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function setSavedUser(user: unknown): Promise<void> {
  try {
    globalThis.localStorage?.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // A storage failure should not prevent sign-in.
  }
}

export async function clearSavedUser(): Promise<void> {
  try {
    globalThis.localStorage?.removeItem(USER_KEY);
  } catch {
    // A storage failure should not prevent sign-out.
  }
}
