import * as SecureStore from 'expo-secure-store';
import { userSchema } from '@/api/schemas';

const USER_KEY = 'saved_user';

export async function getSavedUser() {
  try {
    const value = await SecureStore.getItemAsync(USER_KEY);
    if (!value) return null;
    const parsed = userSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function setSavedUser(user: unknown): Promise<void> {
  try {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
  } catch {
    // A storage failure should not prevent sign-in.
  }
}

export async function clearSavedUser(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch {
    // A storage failure should not prevent sign-out.
  }
}
