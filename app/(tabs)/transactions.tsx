import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Filter,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react-native';
import {
  useAccounts,
  useDeleteTransaction,
  useTransactions,
  useUserProfile,
} from '@/hooks/useFinanceData';
import { exportTransactionsCsv } from '@/lib/csv';
import { useResponsive } from '@/lib/responsive';
import { ALL_CATEGORIES, formatMoney } from '@/schemas/finance';
import { useAppStore } from '@/store/useAppStore';

export default function TransactionsScreen() {
  const { isWide } = useResponsive();
  const [exporting, setExporting] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const searchQuery = useAppStore((s) => s.searchQuery);
  const typeFilter = useAppStore((s) => s.typeFilter);
  const categoryFilter = useAppStore((s) => s.categoryFilter);
  const accountFilter = useAppStore((s) => s.accountFilter);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setTypeFilter = useAppStore((s) => s.setTypeFilter);
  const setCategoryFilter = useAppStore((s) => s.setCategoryFilter);
  const setAccountFilter = useAppStore((s) => s.setAccountFilter);
  const resetFilters = useAppStore((s) => s.resetFilters);
  const openAddModal = useAppStore((s) => s.openAddModal);

  const { data: profile } = useUserProfile();
  const { data: accounts = [] } = useAccounts();
  const { data: transactions = [], isLoading } = useTransactions();
  const deleteTransaction = useDeleteTransaction();

  const currency = profile?.currency ?? 'USD';
  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'ALL' && tx.category !== categoryFilter) {
        return false;
      }
      if (accountFilter !== 'ALL' && tx.account_id !== accountFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          tx.category,
          tx.description ?? '',
          tx.voice_transcript ?? '',
          accountMap.get(tx.account_id) ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    typeFilter,
    categoryFilter,
    accountFilter,
    searchQuery,
    accountMap,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    typeFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    accountFilter !== 'ALL';

  const handleExportCsv = async () => {
    if (filteredTransactions.length === 0) {
      Alert.alert(
        'Nothing to export',
        'No transactions match your current filters.'
      );
      return;
    }
    setExporting(true);
    try {
      const res = await exportTransactionsCsv(filteredTransactions, accounts);
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Export Complete',
          `Exported ${res.count} transactions to ${res.fileName}`
        );
      }
    } catch (err) {
      Alert.alert('Export failed', (err as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const confirmDelete = (id: string) => {
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          'Delete this transaction? Your account balance will adjust automatically.'
        )
      ) {
        deleteTransaction.mutate(id);
      }
      return;
    }

    Alert.alert(
      'Delete Transaction',
      'Your account balance will be updated automatically.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteTransaction.mutate(id),
        },
      ]
    );
  };

  return (
    <SafeAreaView edges={['top']} className="min-h-0 flex-1 bg-surface-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 py-5 md:px-8 md:py-7"
        keyboardShouldPersistTaps="handled"
      >
        <View
          className="mx-auto w-full max-w-6xl"
          style={{ width: '100%', maxWidth: 1152, alignSelf: 'center' }}
        >
          {/* Header */}
          <View className="mb-5 flex-row flex-wrap items-center justify-between gap-3">
            <View>
              <Text className="text-2xl font-bold text-slate-900">
                Transactions
              </Text>
              <Text className="text-xs text-slate-500">
                {filteredTransactions.length} of {transactions.length} entries shown
              </Text>
            </View>

            <View className="flex-row flex-wrap items-center gap-2">
              <Pressable
                onPress={handleExportCsv}
                disabled={exporting}
                className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3.5 py-2.5 shadow-sm active:opacity-80"
              >
                {exporting ? (
                  <ActivityIndicator size="small" color="#2563EB" />
                ) : (
                  <Download size={15} color="#2563EB" />
                )}
                <Text className="text-xs font-semibold text-slate-700">
                  Export CSV
                </Text>
              </Pressable>

              {isWide ? (
                <>
                  <Pressable
                    onPress={() => openAddModal('RECEIPT_SCAN')}
                    className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3.5 py-2.5 shadow-sm active:opacity-80"
                  >
                    <Camera size={15} color="#2563EB" />
                    <Text className="text-xs font-semibold text-slate-700">
                      Receipt
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openAddModal('VOICE')}
                    className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3.5 py-2.5 shadow-sm active:opacity-80"
                  >
                    <Mic size={15} color="#2563EB" />
                    <Text className="text-xs font-semibold text-slate-700">
                      Voice
                    </Text>
                  </Pressable>
                </>
              ) : null}

              <Pressable
                onPress={() => openAddModal('MANUAL')}
                className="flex-row items-center gap-1.5 rounded-xl bg-brand-royal px-4 py-2.5 shadow-sm active:opacity-90"
              >
                <Plus size={15} color="#FFFFFF" />
                <Text className="text-xs font-semibold text-white">Add</Text>
              </Pressable>
            </View>
          </View>

          {/* Search & Filters Card */}
          <View className="mb-5 gap-3 rounded-2xl border border-surface-border bg-surface-card p-4 shadow-sm">
            <View className="flex-row flex-wrap items-center gap-3">
              <View className="min-w-[220px] flex-1 flex-row items-center gap-2.5 rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5">
                <Search size={16} color="#64748B" />
                <TextInput
                  className="flex-1 text-sm text-slate-900"
                  placeholder="Search merchant, category, voice note..."
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>

              {/* Type Segmented Chips */}
              <View className="flex-row items-center gap-1.5">
                {(['ALL', 'EXPENSE', 'INCOME'] as const).map((t) => {
                  const active = typeFilter === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => setTypeFilter(t)}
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
                        {t === 'ALL'
                          ? 'All'
                          : t === 'INCOME'
                            ? 'Income'
                            : 'Expense'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={() => setShowFilters((v) => !v)}
                className={`flex-row items-center gap-1.5 rounded-xl border px-3 py-2 ${
                  showFilters ||
                  categoryFilter !== 'ALL' ||
                  accountFilter !== 'ALL'
                    ? 'border-brand-royal bg-blue-50'
                    : 'border-surface-border bg-surface-bg'
                }`}
              >
                <Filter size={14} color="#2563EB" />
                <Text className="text-xs font-semibold text-slate-700">
                  Filters
                </Text>
                {showFilters ? (
                  <ChevronUp size={14} color="#64748B" />
                ) : (
                  <ChevronDown size={14} color="#64748B" />
                )}
              </Pressable>

              {hasActiveFilters ? (
                <Pressable
                  onPress={resetFilters}
                  className="flex-row items-center gap-1 rounded-xl border border-surface-border bg-surface-elevated px-3 py-2"
                >
                  <RotateCcw size={12} color="#475569" />
                  <Text className="text-xs font-medium text-slate-700">
                    Reset
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* Collapsible Category & Account Filters */}
            {showFilters ? (
              <View className="gap-3 border-t border-surface-border pt-3">
                <View>
                  <Text className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Category
                  </Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    <Pressable
                      onPress={() => setCategoryFilter('ALL')}
                      className={`rounded-full border px-3 py-1 ${
                        categoryFilter === 'ALL'
                          ? 'border-brand-royal bg-blue-50'
                          : 'border-surface-border bg-surface-bg'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-medium ${
                          categoryFilter === 'ALL'
                            ? 'text-brand-royal'
                            : 'text-slate-600'
                        }`}
                      >
                        All Categories
                      </Text>
                    </Pressable>
                    {ALL_CATEGORIES.map((cat) => {
                      const active = categoryFilter === cat;
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => setCategoryFilter(cat)}
                          className={`rounded-full border px-3 py-1 ${
                            active
                              ? 'border-brand-royal bg-blue-50'
                              : 'border-surface-border bg-surface-bg'
                          }`}
                        >
                          <Text
                            className={`text-[11px] font-medium ${
                              active ? 'text-brand-royal' : 'text-slate-600'
                            }`}
                          >
                            {cat}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {accounts.length > 0 ? (
                  <View>
                    <Text className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Account
                    </Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      <Pressable
                        onPress={() => setAccountFilter('ALL')}
                        className={`rounded-full border px-3 py-1 ${
                          accountFilter === 'ALL'
                            ? 'border-brand-royal bg-blue-50'
                            : 'border-surface-border bg-surface-bg'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-medium ${
                            accountFilter === 'ALL'
                              ? 'text-brand-royal'
                              : 'text-slate-600'
                          }`}
                        >
                          All Accounts
                        </Text>
                      </Pressable>
                      {accounts.map((acc) => {
                        const active = accountFilter === acc.id;
                        return (
                          <Pressable
                            key={acc.id}
                            onPress={() => setAccountFilter(acc.id)}
                            className={`rounded-full border px-3 py-1 ${
                              active
                                ? 'border-brand-royal bg-blue-50'
                                : 'border-surface-border bg-surface-bg'
                            }`}
                          >
                            <Text
                              className={`text-[11px] font-medium ${
                                active ? 'text-brand-royal' : 'text-slate-600'
                              }`}
                            >
                              {acc.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* List / Desktop Table */}
          {isLoading ? (
            <ActivityIndicator size="large" color="#2563EB" />
          ) : filteredTransactions.length === 0 ? (
            <View className="items-center rounded-2xl border border-dashed border-surface-border bg-surface-card py-12 px-4 shadow-sm">
              <Text className="text-base font-semibold text-slate-700">
                No matching transactions
              </Text>
              <Text className="mt-1 text-center text-xs text-slate-500">
                Try clearing your filters or log a new transaction manually, via receipt scan, or voice.
              </Text>
            </View>
          ) : isWide ? (
            <View className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-sm">
              {/* Desktop Table Header */}
              <View className="flex-row items-center border-b border-surface-border bg-surface-elevated px-5 py-3">
                <Text className="w-28 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Date
                </Text>
                <Text className="flex-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Description
                </Text>
                <Text className="w-36 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Category
                </Text>
                <Text className="w-36 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Account
                </Text>
                <Text className="w-28 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Method
                </Text>
                <Text className="w-32 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Amount
                </Text>
                <Text className="w-14 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Del
                </Text>
              </View>

              {filteredTransactions.map((tx, idx) => {
                const isIncome = tx.type === 'INCOME';
                return (
                  <View
                    key={tx.id}
                    className={`flex-row items-center px-5 py-3.5 ${
                      idx < filteredTransactions.length - 1
                        ? 'border-b border-surface-border'
                        : ''
                    }`}
                  >
                    <Text className="w-28 text-xs font-medium text-slate-600">
                      {tx.date.slice(0, 10)}
                    </Text>

                    <View className="flex-1 pr-3">
                      <Text
                        className="text-sm font-semibold text-slate-900"
                        numberOfLines={1}
                      >
                        {tx.description || tx.category}
                      </Text>
                      {tx.voice_transcript ? (
                        <Text
                          className="mt-0.5 text-[11px] italic text-slate-500"
                          numberOfLines={1}
                        >
                          &quot;{tx.voice_transcript}&quot;
                        </Text>
                      ) : null}
                    </View>

                    <View className="w-36">
                      <View className="self-start rounded-full border border-surface-border bg-surface-bg px-2.5 py-0.5">
                        <Text className="text-[11px] font-medium text-slate-700">
                          {tx.category}
                        </Text>
                      </View>
                    </View>

                    <Text
                      className="w-36 text-xs text-slate-600"
                      numberOfLines={1}
                    >
                      {accountMap.get(tx.account_id) ?? 'Account'}
                    </Text>

                    <View className="w-28">
                      <View
                        className={`self-start rounded-md px-2 py-0.5 ${
                          tx.input_method !== 'MANUAL'
                            ? 'border border-blue-200 bg-blue-50'
                            : 'bg-surface-elevated'
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-semibold ${
                            tx.input_method !== 'MANUAL'
                              ? 'text-brand-royal'
                              : 'text-slate-600'
                          }`}
                        >
                          {tx.input_method === 'RECEIPT_SCAN'
                            ? 'RECEIPT'
                            : tx.input_method}
                        </Text>
                      </View>
                    </View>

                    <Text
                      className={`w-32 text-right text-sm font-bold ${
                        isIncome
                          ? 'text-finance-income'
                          : 'text-finance-expense'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatMoney(Number(tx.amount), currency)}
                    </Text>

                    <View className="w-14 items-end">
                      <Pressable
                        onPress={() => confirmDelete(tx.id)}
                        className="rounded-lg border border-surface-border bg-surface-bg p-2 active:opacity-75"
                        accessibilityLabel="Delete transaction"
                      >
                        <Trash2 size={14} color="#64748B" />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View className="gap-2.5">
              {filteredTransactions.map((tx) => {
                const isIncome = tx.type === 'INCOME';
                return (
                  <View
                    key={tx.id}
                    className="flex-row items-center justify-between rounded-2xl border border-surface-border bg-surface-card px-4 py-3.5 shadow-sm"
                  >
                    <View className="flex-1 pr-3">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-semibold text-slate-900">
                          {tx.description || tx.category}
                        </Text>
                        <View className="rounded-md bg-surface-elevated px-2 py-0.5">
                          <Text className="text-[10px] font-medium text-slate-700">
                            {tx.category}
                          </Text>
                        </View>
                        {tx.input_method !== 'MANUAL' ? (
                          <View className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5">
                            <Text className="text-[10px] font-semibold text-brand-royal">
                              {tx.input_method === 'RECEIPT_SCAN'
                                ? 'RECEIPT SCAN'
                                : 'VOICE'}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <Text className="mt-1 text-xs text-slate-500">
                        {accountMap.get(tx.account_id) ?? 'Account'} •{' '}
                        {tx.date.slice(0, 10)}
                      </Text>

                      {tx.voice_transcript ? (
                        <Text className="mt-1 text-[11px] italic text-slate-500">
                          &quot;{tx.voice_transcript}&quot;
                        </Text>
                      ) : null}
                    </View>

                    <View className="flex-row items-center gap-3">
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

                      <Pressable
                        onPress={() => confirmDelete(tx.id)}
                        className="rounded-lg border border-surface-border bg-surface-bg p-2"
                        accessibilityLabel="Delete transaction"
                      >
                        <Trash2 size={14} color="#64748B" />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
