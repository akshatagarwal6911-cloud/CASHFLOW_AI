import '../global.css';
import React, { useEffect } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { ClerkLoaded, ClerkProvider, useAuth } from '@clerk/clerk-expo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { cssInterop } from 'nativewind';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useUserProfile } from '@/hooks/useFinanceData';
import { isSupabaseConfigured } from '@/lib/supabase';
import { tokenCache } from '@/lib/tokenCache';

cssInterop(LinearGradient, { className: 'style' });

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';

function ConfigurationScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-surface-bg px-6">
      <View className="w-full max-w-lg rounded-2xl border border-surface-border bg-surface-card p-6 shadow-sm">
        <View className="flex-row items-center gap-3">
          <Image
            source={require('../assets/images/cashflow.png')}
            style={{ width: 48, height: 48, borderRadius: 12 }}
            resizeMode="cover"
          />
          <View className="flex-1">
            <Text className="text-xl font-bold text-slate-900">
              CashFlow_AI
            </Text>
            <Text className="text-xs text-slate-500">
              Environment Setup Required
            </Text>
          </View>
        </View>

        <Text className="mt-4 text-sm leading-5 text-slate-600">
          Add the required keys to your{' '}
          <Text className="font-semibold text-brand-royal">.env</Text> file in{' '}
          <Text className="font-semibold text-slate-900">cashflow-ai/.env</Text>{' '}
          and restart Expo:
        </Text>

        <View className="mt-4 rounded-xl border border-surface-border bg-surface-bg p-4">
          <Text className="font-mono text-xs leading-5 text-slate-800">
            {`EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...\nEXPO_PUBLIC_SUPABASE_URL=https://...\nEXPO_PUBLIC_SUPABASE_KEY=...\nEXPO_PUBLIC_GEMINI_API_KEY=...`}
          </Text>
        </View>
      </View>
    </View>
  );
}

function AuthAndOnboardingGuard() {
  const { isLoaded, isSignedIn } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const { data: profile, isLoading: profileLoading } = useUserProfile();

  useEffect(() => {
    if (!isLoaded) return;

    const firstSegment = segments[0];
    const inAuthGroup = firstSegment === '(auth)';
    const inOnboarding = firstSegment === 'onboarding';

    if (!isSignedIn) {
      if (!inAuthGroup) {
        router.replace('/(auth)/sign-in');
      }
      return;
    }

    if (!isSupabaseConfigured) {
      if (inAuthGroup) {
        router.replace('/(tabs)');
      }
      return;
    }

    if (profileLoading) return;

    const needsOnboarding = !profile?.currency;
    if (needsOnboarding) {
      if (!inOnboarding) {
        router.replace('/onboarding');
      }
    } else if (inAuthGroup || inOnboarding || !firstSegment) {
      router.replace('/(tabs)');
    }
  }, [isLoaded, isSignedIn, segments, profile, profileLoading, router]);

  if (!isLoaded || (isSignedIn && isSupabaseConfigured && profileLoading)) {
    return (
      <View className="flex-1 items-center justify-center bg-surface-bg">
        <ActivityIndicator size="large" color="#2563EB" />
        <Text className="mt-3 text-sm font-medium text-slate-600">
          Loading CashFlow_AI...
        </Text>
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  if (!clerkPublishableKey) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <ConfigurationScreen />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ClerkProvider publishableKey={clerkPublishableKey} tokenCache={tokenCache}>
        <ClerkLoaded>
          <QueryClientProvider client={queryClient}>
            <AuthAndOnboardingGuard />
          </QueryClientProvider>
        </ClerkLoaded>
      </ClerkProvider>
    </SafeAreaProvider>
  );
}
