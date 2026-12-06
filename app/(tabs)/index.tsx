import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Mic,
  Plus,
  Sparkles,
} from 'lucide-react-native';
import { BrandHeader } from '@/components/BrandHeader';
import { BudgetProgressCard } from '@/components/BudgetProgressCard';
import { DailyChart } from '@/components/DailyChart';
import {
  useAccounts,
  useBudget,
  useTransactions,
  useUserProfile,
} from '@/hooks/useFinanceData';
import { useResponsive } from '@/lib/responsive';
import { formatMoney } from '@/schemas/finance';
import { useAppStore } from '@/store/useAppStore';

export default function DashboardScreen() {
  const router = useRouter();
  const { isWide } = useResponsive();
  const openAddModal = useAppStore((s) => s.openAddModal);

  const { data: profile } = useUserProfile();
  const {
    data: accounts = [],
    isLoading: accLoading,
    refetch: refetchAccounts,
  } = useAccounts();
  const {
    data: transactions = [],
    isLoading: txLoading,
    refetch: refetchTransactions,
  } = useTransactions();
  const { data: budget = null, refetch: refetchBudget } = useBudget();

  const currency = profile?.currency ?? 'USD';

  const { netBalance, monthlyIncome, monthlyExpense } = useMemo(() => {
    const net = accounts.reduce((sum, a) => sum + Number(a.balance), 0);
    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    );

    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (new Date(tx.date) < monthStart) continue;
      if (tx.type === 'INCOME') income += Number(tx.amount);
      else expense += Number(tx.amount);
    }

    return { netBalance: net, monthlyIncome: income, monthlyExpense: expense };
  }, [accounts, transactions]);

  const accountNameMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const recentTxs = transactions.slice(0, isWide ? 8 : 6);
  const isRefreshing = accLoading || txLoading;

  const onRefresh = async () => {
    await Promise.all([refetchAccounts(), refetchTransactions(), refetchBudget()]);
  };

  return (
    <SafeAreaView edges={['top']} className="min-h-0 flex-1 bg-surface-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 py-5 md:px-8 md:py-7"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#2563EB"
          />
        }
      >
        <View
          className="mx-auto w-full max-w-6xl"
          style={{ width: '100%', maxWidth: 1152, alignSelf: 'center' }}
        >
          {/* Header */}
          {isWide ? (
            <View className="mb-6 flex-row flex-wrap items-center justify-between gap-4">
              <View>
                <Text className="text-2xl font-bold text-slate-900">
                  Financial Dashboard
                </Text>
                <Text className="mt-0.5 text-sm text-slate-500">
                  Real-time balances, monthly budget, and AI-powered cash flow
                </Text>
              </View>
              <View className="flex-row flex-wrap items-center gap-2.5">
                <Pressable
                  onPress={() => router.push('/(tabs)/assistant')}
                  className="flex-row items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 active:opacity-80"
                >
                  <Sparkles size={15} color="#2563EB" />
                  <Text className="text-xs font-semibold text-brand-royal">
                    Ask CashFlow AI
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => openAddModal('RECEIPT_SCAN')}
                  className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3.5 py-2.5 active:opacity-80"
                >
                  <Camera size={15} color="#2563EB" />
                  <Text className="text-xs font-semibold text-slate-700">
                    Scan Receipt
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => openAddModal('VOICE')}
                  className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3.5 py-2.5 active:opacity-80"
                >
                  <Mic size={15} color="#2563EB" />
                  <Text className="text-xs font-semibold text-slate-700">
                    Voice Entry
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => openAddModal('MANUAL')}
                  className="flex-row items-center gap-1.5 rounded-xl bg-brand-royal px-4 py-2.5 shadow-sm active:opacity-90"
                >
                  <Plus size={16} color="#FFFFFF" />
                  <Text className="text-xs font-semibold text-white">
                    Add Entry
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View className="mb-5 gap-4">
              <BrandHeader
                subtitle="Personal Finance & AI"
                showSignOut
                rightSlot={
                  <Pressable
                    onPress={() => openAddModal('MANUAL')}
                    className="flex-row items-center gap-1 rounded-xl bg-brand-royal px-3 py-2"
                  >
                    <Plus size={15} color="#FFFFFF" />
                    <Text className="text-xs font-semibold text-white">Add</Text>
                  </Pressable>
                }
              />
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => openAddModal('RECEIPT_SCAN')}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-surface-card py-2.5 shadow-sm"
                >
                  <Camera size={15} color="#2563EB" />
                  <Text className="text-xs font-semibold text-slate-700">
                    Scan Receipt
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => openAddModal('VOICE')}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-surface-card py-2.5 shadow-sm"
                >
                  <Mic size={15} color="#2563EB" />
                  <Text className="text-xs font-semibold text-slate-700">
                    Voice Entry
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* KPI Summary Row */}
          <View className={isWide ? 'flex-row gap-4' : 'gap-3'}>
            <LinearGradient
              colors={['#3B82F6', '#1D4ED8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                padding: 20,
                ...(isWide ? { flex: 1 } : {}),
              }}
            >
              <Text className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                Total Net Balance
              </Text>
              <Text className="mt-2 text-3xl font-bold text-white">
                {formatMoney(netBalance, currency)}
              </Text>
              <Text className="mt-2 text-xs text-blue-100">
                Across {accounts.length} active account
                {accounts.length === 1 ? '' : 's'}
              </Text>
            </LinearGradient>

            <View className={isWide ? 'flex-1 flex-row gap-4' : 'flex-row gap-3'}>
              <View className="flex-1 justify-between rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-medium text-slate-500">
                    Monthly Income
                  </Text>
                  <View className="rounded-lg bg-emerald-50 p-1.5">
                    <ArrowDownLeft size={14} color="#059669" />
                  </View>
                </View>
                <View className="mt-3">
                  <Text className="text-xl font-bold text-finance-income">
                    +{formatMoney(monthlyIncome, currency)}
                  </Text>
                  <Text className="mt-1 text-[11px] text-slate-500">
                    Month-to-date
                  </Text>
                </View>
              </View>

              <View className="flex-1 justify-between rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-medium text-slate-500">
                    Monthly Expense
                  </Text>
                  <View className="rounded-lg bg-rose-50 p-1.5">
                    <ArrowUpRight size={14} color="#E11D48" />
                  </View>
                </View>
                <View className="mt-3">
                  <Text className="text-xl font-bold text-finance-expense">
                    -{formatMoney(monthlyExpense, currency)}
                  </Text>
                  <Text className="mt-1 text-[11px] text-slate-500">
                    Month-to-date
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Budget & Daily Chart */}
          <View className={`mt-5 ${isWide ? 'flex-row items-stretch gap-4' : 'gap-4'}`}>
            <View className={isWide ? 'flex-1' : ''}>
              <BudgetProgressCard
                budget={budget}
                monthlySpent={monthlyExpense}
                currency={currency}
              />
            </View>
            <View className={isWide ? 'flex-1' : ''}>
              <DailyChart
                transactions={transactions}
                currency={currency}
                days={isWide ? 14 : 7}
              />
            </View>
          </View>

          {/* Recent Transactions */}
          <View className="mt-5 rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm">
            <View className="mb-4 flex-row items-center justify-between">
              <View>
                <Text className="text-base font-semibold text-slate-900">
                  Recent Transactions
                </Text>
                <Text className="text-xs text-slate-500">
                  Latest cash flow activity
                </Text>
              </View>
              <Pressable
                onPress={() => router.push('/(tabs)/transactions')}
                className="flex-row items-center gap-1 rounded-xl border border-surface-border bg-surface-elevated px-3 py-1.5 active:opacity-80"
              >
                <Text className="text-xs font-semibold text-brand-royal">
                  View All
                </Text>
                <ChevronRight size={14} color="#2563EB" />
              </Pressable>
            </View>

            {txLoading ? (
              <ActivityIndicator size="small" color="#2563EB" />
            ) : recentTxs.length === 0 ? (
              <View className="items-center rounded-xl border border-dashed border-surface-border bg-surface-bg py-8 px-4">
                <Text className="text-sm font-medium text-slate-700">
                  No transactions recorded yet
                </Text>
                <Text className="mt-1 text-center text-xs text-slate-500">
                  Tap Add Entry, Scan Receipt, or Voice Entry to log your first transaction.
                </Text>
              </View>
            ) : (
              <View className="gap-2.5">
                {recentTxs.map((tx) => {
                  const isIncome = tx.type === 'INCOME';
                  return (
                    <View
                      key={tx.id}
                      className="flex-row items-center justify-between rounded-xl border border-surface-border bg-surface-bg px-4 py-3"
                    >
                      <View className="flex-1 pr-3">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-sm font-semibold text-slate-900">
                            {tx.description || tx.category}
                          </Text>
                          {tx.input_method !== 'MANUAL' ? (
                            <View className="rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5">
                              <Text className="text-[10px] font-semibold text-brand-royal">
                                {tx.input_method === 'RECEIPT_SCAN'
                                  ? 'RECEIPT'
                                  : 'VOICE'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text className="mt-0.5 text-xs text-slate-500">
                          {tx.category} •{' '}
                          {accountNameMap.get(tx.account_id) ?? 'Account'} •{' '}
                          {tx.date.slice(0, 10)}
                        </Text>
                      </View>
                      <Text
                        className={`text-sm font-bold ${
                          isIncome
                            ? 'text-finance-income'
                            : 'text-finance-expense'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatMoney(Number(tx.amount), currency)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
