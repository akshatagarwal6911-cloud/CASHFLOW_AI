import * as SecureStore from 'expo-secure-store';
import type { TokenCache } from '@clerk/clerk-expo';
import { Platform } from 'react-native';

/**
 * Cross-platform Clerk token cache:
 * - Native (iOS / Android): encrypted storage via expo-secure-store
 * - Desktop / Mobile Web: handled natively by Clerk web SDK (returns undefined)
 */
const createTokenCache = (): TokenCache => {
  return {
    getToken: async (key: string) => {
      try {
        return await SecureStore.getItemAsync(key);
      } catch {
        await SecureStore.deleteItemAsync(key);
        return null;
      }
    },
    saveToken: async (key: string, token: string) => {
      try {
        await SecureStore.setItemAsync(key, token);
      } catch {
        // Ignore storage write errors
      }
    },
  };
};

export const tokenCache = Platform.OS !== 'web' ? createTokenCache() : undefined;
