import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { LinearGradient } from 'expo-linear-gradient';
import { Controller, useForm } from 'react-hook-form';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Banknote,
  CreditCard,
  Landmark,
  PiggyBank,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  useAccounts,
  useCreateAccount,
  useDeleteAccount,
  useSetDefaultAccount,
  useUserProfile,
} from '@/hooks/useFinanceData';
import { useResponsive } from '@/lib/responsive';
import {
  ACCOUNT_TYPES,
  accountSchema,
  formatMoney,
  type AccountFormValues,
  type AccountType,
} from '@/schemas/finance';

function getAccountIcon(type: AccountType) {
  switch (type) {
    case 'CASH':
      return Banknote;
    case 'CREDIT_CARD':
      return CreditCard;
    case 'SAVINGS':
      return PiggyBank;
    default:
      return Landmark;
  }
}

export default function AccountsScreen() {
  const { isWide } = useResponsive();
  const [modalOpen, setModalOpen] = useState(false);

  const { data: profile } = useUserProfile();
  const { data: accounts = [], isLoading } = useAccounts();
  const createAccount = useCreateAccount();
  const setDefaultAccount = useSetDefaultAccount();
  const deleteAccount = useDeleteAccount();

  const currency = profile?.currency ?? 'USD';
  const totalBalance = accounts.reduce((sum, a) => sum + Number(a.balance), 0);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema) as never,
    defaultValues: {
      name: '',
      type: 'BANK',
      balance: 0,
      is_default: false,
    },
  });

  const watchedType = watch('type');

  const onCreate = async (values: AccountFormValues) => {
    await createAccount.mutateAsync(values);
    reset({ name: '', type: 'BANK', balance: 0, is_default: false });
    setModalOpen(false);
  };

  const confirmDelete = (id: string, name: string) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete account "${name}" and all its transactions?`)) {
        deleteAccount.mutate(id);
      }
      return;
    }

    Alert.alert(
      'Delete Account',
      `Delete "${name}" and all its associated transactions?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteAccount.mutate(id),
        },
      ]
    );
  };

  return (
    <SafeAreaView edges={['top']} className="min-h-0 flex-1 bg-surface-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 py-5 md:px-8 md:py-7"
      >
        <View
          className="mx-auto w-full max-w-6xl"
          style={{ width: '100%', maxWidth: 1152, alignSelf: 'center' }}
        >
          {/* Header */}
          <View className="mb-5 flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="text-2xl font-bold text-slate-900">
                Accounts
              </Text>
              <Text className="text-xs text-slate-500">
                Manage balances, types, and your default spending account
              </Text>
            </View>
            <Pressable
              onPress={() => setModalOpen(true)}
              className="flex-row items-center gap-1.5 rounded-xl bg-brand-royal px-4 py-2.5 shadow-sm active:opacity-90"
            >
              <Plus size={16} color="#FFFFFF" />
              <Text className="text-xs font-semibold text-white">
                New Account
              </Text>
            </Pressable>
          </View>

          {/* Net Balance Banner */}
          <LinearGradient
            colors={['#3B82F6', '#1D4ED8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 16, padding: 20, marginBottom: 20 }}
          >
            <Text className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              Combined Net Worth
            </Text>
            <Text className="mt-1.5 text-3xl font-bold text-white">
              {formatMoney(totalBalance, currency)}
            </Text>
            <Text className="mt-1 text-xs text-blue-100">
              Balances stay synced automatically via PostgreSQL triggers
            </Text>
          </LinearGradient>

          {/* Accounts Grid */}
          {isLoading ? (
            <ActivityIndicator size="large" color="#2563EB" />
          ) : accounts.length === 0 ? (
            <View className="items-center rounded-2xl border border-dashed border-surface-border bg-surface-card py-12 px-4 shadow-sm">
              <Text className="text-base font-semibold text-slate-700">
                No accounts yet
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                Create a Bank, Cash, Savings, or Credit Card account to start tracking.
              </Text>
            </View>
          ) : (
            <View className={isWide ? '-mx-2 flex-row flex-wrap' : 'gap-3'}>
              {accounts.map((acc) => {
                const Icon = getAccountIcon(acc.type);
                return (
                  <View
                    key={acc.id}
                    className={
                      isWide ? 'mb-4 w-1/2 px-2 lg:w-1/3' : 'w-full'
                    }
                  >
                    <View
                      className={`justify-between rounded-2xl border bg-surface-card p-5 shadow-sm ${
                        acc.is_default
                          ? 'border-brand-royal'
                          : 'border-surface-border'
                      }`}
                    >
                      <View>
                        <View className="flex-row items-start justify-between gap-2">
                          <View className="flex-1 flex-row items-center gap-3">
                            <View className="rounded-xl border border-blue-200 bg-blue-50 p-2.5">
                              <Icon size={20} color="#2563EB" />
                            </View>
                            <View className="flex-1">
                              <Text
                                className="text-base font-bold text-slate-900"
                                numberOfLines={1}
                              >
                                {acc.name}
                              </Text>
                              <Text className="text-xs text-slate-500">
                                {acc.type.replace('_', ' ')}
                              </Text>
                            </View>
                          </View>

                          {acc.is_default ? (
                            <View className="flex-row items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1">
                              <Star size={11} color="#2563EB" fill="#2563EB" />
                              <Text className="text-[11px] font-semibold text-brand-royal">
                                Default
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <Text className="mt-4 text-2xl font-bold text-slate-900">
                          {formatMoney(Number(acc.balance), currency)}
                        </Text>
                      </View>

                      <View className="mt-4 flex-row items-center justify-between border-t border-surface-border pt-3">
                        {acc.is_default ? (
                          <Text className="text-xs text-slate-500">
                            Primary account for new entries
                          </Text>
                        ) : (
                          <Pressable
                            onPress={() => setDefaultAccount.mutate(acc.id)}
                            disabled={setDefaultAccount.isPending}
                            className="rounded-lg border border-surface-border bg-surface-elevated px-3 py-1.5 active:opacity-80"
                          >
                            <Text className="text-xs font-semibold text-brand-royal">
                              Set as Default
                            </Text>
                          </Pressable>
                        )}

                        <Pressable
                          onPress={() => confirmDelete(acc.id, acc.name)}
                          className="rounded-lg border border-surface-border bg-surface-bg p-2 active:opacity-80"
                          accessibilityLabel={`Delete ${acc.name}`}
                        >
                          <Trash2 size={14} color="#64748B" />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Create Account Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-slate-900/45 px-4">
          <View className="w-full max-w-md rounded-2xl border border-surface-border bg-surface-card p-6 shadow-xl">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-bold text-slate-900">
                New Account
              </Text>
              <Pressable
                onPress={() => setModalOpen(false)}
                className="rounded-lg bg-surface-elevated p-1.5"
              >
                <X size={18} color="#475569" />
              </Pressable>
            </View>

            <View className="mt-4">
              <Text className="mb-1.5 text-xs font-medium text-slate-700">
                Account Name
              </Text>
              <Controller
                control={control}
                name="name"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-sm text-slate-900"
                    placeholder="e.g. High-Yield Savings"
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
                Account Type
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {ACCOUNT_TYPES.map((type) => {
                  const active = watchedType === type;
                  return (
                    <Pressable
                      key={type}
                      onPress={() => setValue('type', type)}
                      className={`rounded-xl border px-3 py-2 ${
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

            <View className="mt-4">
              <Text className="mb-1.5 text-xs font-medium text-slate-700">
                Opening Balance ({currency})
              </Text>
              <Controller
                control={control}
                name="balance"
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

            <View className="mt-4 flex-row items-center justify-between rounded-xl border border-surface-border bg-surface-bg px-4 py-3">
              <Text className="text-xs font-medium text-slate-700">
                Set as default account
              </Text>
              <Controller
                control={control}
                name="is_default"
                render={({ field: { onChange, value } }) => (
                  <Switch
                    value={value}
                    onValueChange={onChange}
                    trackColor={{ false: '#CBD5E1', true: '#2563EB' }}
                    thumbColor="#FFFFFF"
                  />
                )}
              />
            </View>

            {createAccount.error ? (
              <Text className="mt-3 text-xs text-finance-expense">
                {(createAccount.error as Error).message}
              </Text>
            ) : null}

            <View className="mt-6 flex-row justify-end gap-3">
              <Pressable
                onPress={() => setModalOpen(false)}
                className="rounded-xl border border-surface-border bg-surface-elevated px-4 py-2.5"
              >
                <Text className="text-sm font-medium text-slate-700">
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleSubmit(onCreate)()}
                disabled={createAccount.isPending}
                className="flex-row items-center gap-2 rounded-xl bg-brand-royal px-5 py-2.5"
              >
                {createAccount.isPending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : null}
                <Text className="text-sm font-semibold text-white">Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
