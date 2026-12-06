import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionNativeEventMap } from 'expo-speech-recognition';

type SpeechModuleType =
  typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

let cachedModule: SpeechModuleType | null | undefined;

/**
 * Safely resolves ExpoSpeechRecognitionModule:
 * - On Web: uses expo-speech-recognition's Web Speech API adapter.
 * - On Native Development/Production builds: loads the native module.
 * - On Expo Go (where custom native modules are absent): returns null instead of crashing.
 */
export function getSpeechRecognitionModule(): SpeechModuleType | null {
  if (cachedModule !== undefined) {
    return cachedModule;
  }

  try {
    if (Platform.OS === 'web') {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require('expo-speech-recognition') as {
        ExpoSpeechRecognitionModule?: SpeechModuleType;
      };
      cachedModule = mod.ExpoSpeechRecognitionModule ?? null;
      return cachedModule;
    }

    const nativeAvailable = requireOptionalNativeModule('ExpoSpeechRecognition');
    if (!nativeAvailable) {
      cachedModule = null;
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: SpeechModuleType;
    };
    cachedModule = mod.ExpoSpeechRecognitionModule ?? null;
    return cachedModule;
  } catch {
    cachedModule = null;
    return null;
  }
}

export function useSafeSpeechRecognitionEvent<
  K extends keyof ExpoSpeechRecognitionNativeEventMap,
>(
  eventName: K,
  listener: (event: ExpoSpeechRecognitionNativeEventMap[K]) => void,
  enabled = true
) {
  const listenerRef = useRef(listener);
  listenerRef.current = listener;

  useEffect(() => {
    if (!enabled) return;

    const mod = getSpeechRecognitionModule();
    if (!mod || typeof mod.addListener !== 'function') {
      return;
    }

    const sub = mod.addListener(
      eventName,
      ((event: ExpoSpeechRecognitionNativeEventMap[K]) => {
        listenerRef.current(event);
      }) as never
    );

    return () => {
      sub?.remove?.();
    };
  }, [eventName, enabled]);
}
