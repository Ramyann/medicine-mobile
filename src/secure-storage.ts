import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

function browserStorage() {
  return typeof window === 'undefined' ? null : window.localStorage;
}

/**
 * Native builds keep credentials in the device secure enclave. Expo Go's web
 * target has no SecureStore implementation, so it uses browser storage only
 * for local browser development.
 */
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return browserStorage()?.getItem(key) ?? null;
    return SecureStore.getItemAsync(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      browserStorage()?.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },

  async deleteItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      browserStorage()?.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};
