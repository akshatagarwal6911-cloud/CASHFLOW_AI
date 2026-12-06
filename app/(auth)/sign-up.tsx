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
import { useSignUp } from '@clerk/clerk-expo';
import { zodResolver } from '@hookform/resolvers/zod';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react-native';
import { signUpSchema } from '@/schemas/finance';
import type { z } from 'zod';

type SignUpValues = z.infer<typeof signUpSchema>;

export default function SignUpScreen() {
  const { signUp, setActive, isLoaded } = useSignUp();
  const router = useRouter();
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema) as never,
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSignUp = async (values: SignUpValues) => {
    if (!isLoaded || !signUp) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const [firstName, ...rest] = values.name.trim().split(/\s+/);
      const lastName = rest.join(' ') || undefined;

      const result = await signUp.create({
        emailAddress: values.email,
        password: values.password,
        firstName,
        lastName,
      });

      if (result.status === 'complete' && result.createdSessionId) {
        await setActive({ session: result.createdSessionId });
        router.replace('/onboarding');
        return;
      }

      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setPendingVerification(true);
    } catch (err: unknown) {
      const message =
        (err as { errors?: Array<{ message?: string }> })?.errors?.[0]?.message ||
        (err as Error).message ||
        'Could not create account.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  const onVerify = async () => {
    if (!isLoaded || !signUp) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const result = await signUp.attemptEmailAddressVerification({ code });
      if (result.status === 'complete' && result.createdSessionId) {
        await setActive({ session: result.createdSessionId });
        router.replace('/onboarding');
      } else {
        setErrorMsg('Verification incomplete. Please double-check the code.');
      }
    } catch (err: unknown) {
      const message =
        (err as { errors?: Array<{ message?: string }> })?.errors?.[0]?.message ||
        (err as Error).message ||
        'Invalid verification code.';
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
                  Smart Budgeting, Receipt OCR & Voice Tracking
                </Text>
              </View>
            </View>
          </LinearGradient>

          {pendingVerification ? (
            <View>
              <Text className="text-xl font-bold text-slate-900">
                Verify your email
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                Enter the 6-digit verification code sent to your email address.
              </Text>

              {errorMsg ? (
                <View className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                  <Text className="text-xs text-rose-700">{errorMsg}</Text>
                </View>
              ) : null}

              <TextInput
                className="mt-5 rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-center text-lg tracking-widest text-slate-900"
                keyboardType="number-pad"
                placeholder="123456"
                placeholderTextColor="#94A3B8"
                value={code}
                onChangeText={setCode}
              />

              <Pressable
                onPress={onVerify}
                disabled={submitting || !code.trim()}
                className="mt-6 flex-row items-center justify-center gap-2 rounded-xl bg-brand-royal py-3.5"
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircle2 size={16} color="#FFFFFF" />
                    <Text className="text-sm font-semibold text-white">
                      Verify & Continue
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          ) : (
            <View>
              <Text className="text-xl font-bold text-slate-900">
                Create your account
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                Get started in under a minute across mobile and desktop.
              </Text>

              {errorMsg ? (
                <View className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                  <Text className="text-xs text-rose-700">{errorMsg}</Text>
                </View>
              ) : null}

              <View className="mt-5">
                <Text className="mb-1.5 text-xs font-medium text-slate-700">
                  Full Name
                </Text>
                <Controller
                  control={control}
                  name="name"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-sm text-slate-900"
                      placeholder="Alex Mercer"
                      placeholderTextColor="#94A3B8"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                    />
                  )}
                />
                {errors.name ? (
                  <Text className="mt-1 text-xs text-finance-expense">
                    {errors.name.message}
                  </Text>
                ) : null}
              </View>

              <View className="mt-4">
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
                      placeholder="At least 8 characters"
                      placeholderTextColor="#94A3B8"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      onSubmitEditing={() => handleSubmit(onSignUp)()}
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
                onPress={() => handleSubmit(onSignUp)()}
                disabled={submitting}
                className="mt-6 flex-row items-center justify-center gap-2 rounded-xl bg-brand-royal py-3.5"
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text className="text-sm font-semibold text-white">
                      Create Account
                    </Text>
                    <ArrowRight size={16} color="#FFFFFF" />
                  </>
                )}
              </Pressable>

              <View className="mt-5 flex-row items-center justify-center gap-1.5">
                <Text className="text-sm text-slate-500">
                  Already have an account?
                </Text>
                <Link href="/(auth)/sign-in" asChild>
                  <Pressable>
                    <Text className="text-sm font-semibold text-brand-royal">
                      Sign in
                    </Text>
                  </Pressable>
                </Link>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
