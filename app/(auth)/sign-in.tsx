import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSignIn } from '@clerk/clerk-expo';
import { zodResolver } from '@hookform/resolvers/zod';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { ArrowRight, Sparkles } from 'lucide-react-native';
import { signInSchema } from '@/schemas/finance';
import type { z } from 'zod';

type SignInValues = z.infer<typeof signInSchema>;

export default function SignInScreen() {
  const { signIn, setActive, isLoaded } = useSignIn();
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema) as never,
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: SignInValues) => {
    if (!isLoaded || !signIn) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const result = await signIn.create({
        identifier: values.email,
        password: values.password,
      });

      if (result.status === 'complete' && result.createdSessionId) {
        await setActive({ session: result.createdSessionId });
        router.replace('/(tabs)');
      } else {
        setErrorMsg('Additional verification is required to sign in.');
      }
    } catch (err: unknown) {
      const message =
        (err as { errors?: Array<{ message?: string }> })?.errors?.[0]?.message ||
        (err as Error).message ||
        'Sign in failed. Check your email and password.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-surface-bg"
    >
      <ScrollView
        contentContainerClassName="flex-grow items-center justify-center px-5 py-10"
        keyboardShouldPersistTaps="handled"
      >
        <View
          className="w-full rounded-3xl border border-surface-border bg-surface-card p-6 shadow-sm md:p-8"
          style={{ width: '100%', maxWidth: 448 }}
        >
          <LinearGradient
            colors={['#3B82F6', '#1D4ED8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 16, padding: 20, marginBottom: 24 }}
          >
            <View className="flex-row items-center gap-3.5">
              <Image
                source={require('../../assets/images/cashflow.png')}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.3)',
                }}
                resizeMode="cover"
              />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text className="text-2xl font-bold text-white">
                    CashFlow_AI
                  </Text>
                  <Sparkles size={16} color="#E0F2FE" />
                </View>
                <Text className="mt-0.5 text-xs text-blue-100">
                  AI-Powered Personal Finance for Mobile & Desktop
                </Text>
              </View>
            </View>
          </LinearGradient>

          <Text className="text-xl font-bold text-slate-900">Welcome back</Text>
          <Text className="mt-1 text-sm text-slate-500">
            Sign in to access your accounts, budgets, and Gemini AI insights.
          </Text>

          {errorMsg ? (
            <View className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
              <Text className="text-xs text-rose-700">{errorMsg}</Text>
            </View>
          ) : null}

          <View className="mt-5">
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Email Address
            </Text>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-sm text-slate-900"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="you@example.com"
                  placeholderTextColor="#94A3B8"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                />
              )}
            />
            {errors.email ? (
              <Text className="mt-1 text-xs text-finance-expense">
                {errors.email.message}
              </Text>
            ) : null}
          </View>

          <View className="mt-4">
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Password
            </Text>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-sm text-slate-900"
                  secureTextEntry
                  placeholder="Enter your password"
                  placeholderTextColor="#94A3B8"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  onSubmitEditing={() => handleSubmit(onSubmit)()}
                  value={value}
                />
              )}
            />
            {errors.password ? (
              <Text className="mt-1 text-xs text-finance-expense">
                {errors.password.message}
              </Text>
            ) : null}
          </View>

          <Pressable
            onPress={() => handleSubmit(onSubmit)()}
            disabled={submitting}
            className="mt-6 flex-row items-center justify-center gap-2 rounded-xl bg-brand-royal py-3.5 active:opacity-90"
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Text className="text-sm font-semibold text-white">Sign In</Text>
                <ArrowRight size={16} color="#FFFFFF" />
              </>
            )}
          </Pressable>

          <View className="mt-5 flex-row items-center justify-center gap-1.5">
            <Text className="text-sm text-slate-500">New to CashFlow_AI?</Text>
            <Link href="/(auth)/sign-up" asChild>
              <Pressable>
                <Text className="text-sm font-semibold text-brand-royal">
                  Create account
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
