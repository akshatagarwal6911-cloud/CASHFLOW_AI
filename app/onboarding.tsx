import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { CheckCircle2, Sparkles } from 'lucide-react-native';
import { useCompleteOnboarding } from '@/hooks/useFinanceData';
import {
  ACCOUNT_TYPES,
  CURRENCIES,
  onboardingSchema,
  type OnboardingFormValues,
} from '@/schemas/finance';

export default function OnboardingScreen() {
  const router = useRouter();
  const completeOnboarding = useCompleteOnboarding();

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema) as never,
    defaultValues: {
      currency: 'USD',
      accountName: 'Main Checking',
      accountType: 'BANK',
      initialBalance: 0,
      monthlyBudget: undefined,
    },
  });

  const selectedCurrency = watch('currency');
  const selectedAccountType = watch('accountType');

  const onSubmit = async (values: OnboardingFormValues) => {
    await completeOnboarding.mutateAsync(values);
    router.replace('/(tabs)');
  };

  return (
    <ScrollView
      className="flex-1 bg-surface-bg"
      contentContainerClassName="flex-grow items-center justify-center px-5 py-10"
      keyboardShouldPersistTaps="handled"
    >
      <View
        className="w-full rounded-3xl border border-surface-border bg-surface-card p-6 shadow-sm md:p-8"
        style={{ width: '100%', maxWidth: 576 }}
      >
        <View className="flex-row items-center gap-3">
          <Image
            source={require('../assets/images/cashflow.png')}
            style={{ width: 48, height: 48, borderRadius: 12 }}
            resizeMode="cover"
          />
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5">
              <Text className="text-xl font-bold text-slate-900">
                Set Up CashFlow_AI
              </Text>
              <Sparkles size={16} color="#2563EB" />
            </View>
            <Text className="mt-0.5 text-xs text-slate-500">
              Choose your currency, starting account, and optional monthly budget
            </Text>
          </View>
        </View>

        {/* Currency */}
        <Text className="mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          1. Preferred Currency
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {CURRENCIES.map((c) => {
            const active = selectedCurrency === c.code;
            return (
              <Pressable
                key={c.code}
                onPress={() => setValue('currency', c.code)}
                className={`rounded-xl border px-3.5 py-2 ${
                  active
                    ? 'border-brand-royal bg-blue-50'
                    : 'border-surface-border bg-surface-bg'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    active ? 'text-brand-royal' : 'text-slate-600'
                  }`}
                >
                  {c.symbol} {c.code}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Starting Account */}
        <Text className="mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          2. Default Starting Account
        </Text>
        <View className="gap-3">
          <View>
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Account Name
            </Text>
            <Controller
              control={control}
              name="accountName"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-sm text-slate-900"
                  placeholder="e.g. Main Checking"
                  placeholderTextColor="#94A3B8"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                />
              )}
            />
            {errors.accountName ? (
              <Text className="mt-1 text-xs text-finance-expense">
                {errors.accountName.message}
              </Text>
            ) : null}
          </View>

          <View>
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Account Type
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {ACCOUNT_TYPES.map((type) => {
                const active = selectedAccountType === type;
                return (
                  <Pressable
                    key={type}
                    onPress={() => setValue('accountType', type)}
                    className={`rounded-xl border px-3.5 py-2 ${
                      active
                        ? 'border-brand-royal bg-blue-50'
                        : 'border-surface-border bg-surface-bg'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        active ? 'text-brand-royal' : 'text-slate-600'
                      }`}
                    >
                      {type.replace('_', ' ')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Starting Balance ({selectedCurrency})
            </Text>
            <Controller
              control={control}
              name="initialBalance"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-sm text-slate-900"
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor="#94A3B8"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value !== undefined ? String(value) : ''}
                />
              )}
            />
          </View>
        </View>

        {/* Optional Monthly Budget */}
        <Text className="mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          3. Monthly Budget (Optional)
        </Text>
        <Controller
          control={control}
          name="monthlyBudget"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-sm text-slate-900"
              keyboardType="numeric"
              placeholder="e.g. 2500 (leave blank to skip)"
              placeholderTextColor="#94A3B8"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value !== undefined ? String(value) : ''}
            />
          )}
        />
        {errors.monthlyBudget ? (
          <Text className="mt-1 text-xs text-finance-expense">
            {errors.monthlyBudget.message}
          </Text>
        ) : null}

        {completeOnboarding.error ? (
          <Text className="mt-4 text-xs text-finance-expense">
            {(completeOnboarding.error as Error).message}
          </Text>
        ) : null}

        <Pressable
          onPress={() => handleSubmit(onSubmit)()}
          disabled={completeOnboarding.isPending}
          className="mt-7 flex-row items-center justify-center gap-2 rounded-xl bg-brand-royal py-3.5"
        >
          {completeOnboarding.isPending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <CheckCircle2 size={18} color="#FFFFFF" />
              <Text className="text-sm font-semibold text-white">
                Launch CashFlow_AI
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}
