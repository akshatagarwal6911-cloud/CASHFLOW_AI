import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { AlertTriangle, Pencil, ShieldCheck, X } from 'lucide-react-native';
import { useUpsertBudget } from '@/hooks/useFinanceData';
import {
  budgetSchema,
  formatMoney,
  type BudgetFormValues,
  type BudgetRow,
} from '@/schemas/finance';

interface BudgetProgressCardProps {
  budget: BudgetRow | null;
  monthlySpent: number;
  currency: string;
}

export function BudgetProgressCard({
  budget,
  monthlySpent,
  currency,
}: BudgetProgressCardProps) {
  const [modalVisible, setModalVisible] = useState(false);
  const upsertBudget = useUpsertBudget();

  const budgetAmount = Number(budget?.amount ?? 0);
  const hasBudget = budget !== null && budgetAmount > 0;
  const percentage = hasBudget ? (monthlySpent / budgetAmount) * 100 : 0;
  const clampedPct = Math.min(Math.max(percentage, 0), 100);
  const remaining = budgetAmount - monthlySpent;

  const barColor =
    percentage >= 100
      ? 'bg-finance-expense'
      : percentage >= 80
        ? 'bg-finance-warning'
        : 'bg-brand-royal';

  const statusBadge =
    percentage >= 100
      ? { label: 'Budget Exceeded', color: '#E11D48', bg: 'bg-rose-50 border-rose-200' }
      : percentage >= 80
        ? { label: '80% Warning', color: '#D97706', bg: 'bg-amber-50 border-amber-200' }
        : { label: 'On Track', color: '#059669', bg: 'bg-emerald-50 border-emerald-200' };

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetSchema) as never,
    defaultValues: { amount: budgetAmount || 0 },
  });

  useEffect(() => {
    reset({ amount: budgetAmount || 0 });
  }, [budgetAmount, reset]);

  const onSubmit = async (values: BudgetFormValues) => {
    await upsertBudget.mutateAsync(values.amount);
    setModalVisible(false);
  };

  return (
    <View className="flex-1 justify-between rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-base font-semibold text-slate-900">
            Monthly Budget
          </Text>
          {hasBudget ? (
            <View
              className={`flex-row items-center gap-1 rounded-full border px-2.5 py-0.5 ${statusBadge.bg}`}
            >
              {percentage >= 80 ? (
                <AlertTriangle size={12} color={statusBadge.color} />
              ) : (
                <ShieldCheck size={12} color={statusBadge.color} />
              )}
              <Text
                className="text-[11px] font-semibold"
                style={{ color: statusBadge.color }}
              >
                {statusBadge.label}
              </Text>
            </View>
          ) : null}
        </View>

        <Pressable
          onPress={() => setModalVisible(true)}
          className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-elevated px-3 py-1.5 active:opacity-80"
        >
          <Pencil size={13} color="#2563EB" />
          <Text className="text-xs font-semibold text-brand-royal">
            {hasBudget ? 'Edit' : 'Set Budget'}
          </Text>
        </Pressable>
      </View>

      {hasBudget ? (
        <View className="mt-4">
          <View className="flex-row items-baseline justify-between gap-2">
            <Text className="text-2xl font-bold text-slate-900">
              {formatMoney(monthlySpent, currency)}
              <Text className="text-sm font-normal text-slate-500">
                {' '}
                / {formatMoney(budgetAmount, currency)}
              </Text>
            </Text>
            <Text className="text-sm font-semibold text-slate-700">
              {percentage.toFixed(1)}%
            </Text>
          </View>

          <View className="mt-3 h-3 w-full overflow-hidden rounded-full bg-surface-elevated">
            <View
              className={`h-full rounded-full ${barColor}`}
              style={{ width: `${clampedPct}%` }}
            />
          </View>

          <View className="mt-3 flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-xs text-slate-600">
              {remaining >= 0
                ? `${formatMoney(remaining, currency)} remaining this month`
                : `${formatMoney(Math.abs(remaining), currency)} over monthly limit`}
            </Text>
            <Text className="text-xs text-slate-500">Alerts at 80% & 100%</Text>
          </View>
        </View>
      ) : (
        <View className="mt-4 rounded-xl border border-dashed border-surface-border bg-surface-bg p-4">
          <Text className="text-sm font-medium text-slate-700">
            No monthly spend limit configured yet.
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            Set a monthly budget to track progress and receive automated 80% and 100% email alerts.
          </Text>
        </View>
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-slate-900/45 px-4">
          <View className="w-full max-w-md rounded-2xl border border-surface-border bg-surface-card p-6 shadow-xl">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-bold text-slate-900">
                Monthly Spend Limit
              </Text>
              <Pressable
                onPress={() => setModalVisible(false)}
                className="rounded-lg bg-surface-elevated p-1.5"
              >
                <X size={18} color="#475569" />
              </Pressable>
            </View>

            <Text className="mt-2 text-xs text-slate-500">
              Receive automated email alerts from CashFlow_AI when your monthly expenses cross 80% and 100%.
            </Text>

            <View className="mt-4">
              <Text className="mb-1.5 text-xs font-medium text-slate-700">
                Budget Amount ({currency})
              </Text>
              <Controller
                control={control}
                name="amount"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    className="rounded-xl border border-surface-border bg-surface-bg px-4 py-3 text-base text-slate-900"
                    keyboardType="numeric"
                    placeholder="e.g. 2500"
                    placeholderTextColor="#94A3B8"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value !== undefined ? String(value) : ''}
                  />
                )}
              />
              {errors.amount ? (
                <Text className="mt-1 text-xs text-finance-expense">
                  {errors.amount.message}
                </Text>
              ) : null}
            </View>

            {upsertBudget.error ? (
              <Text className="mt-3 text-xs text-finance-expense">
                {(upsertBudget.error as Error).message}
              </Text>
            ) : null}

            <View className="mt-6 flex-row justify-end gap-3">
              <Pressable
                onPress={() => setModalVisible(false)}
                className="rounded-xl border border-surface-border bg-surface-elevated px-4 py-2.5"
              >
                <Text className="text-sm font-medium text-slate-700">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => handleSubmit(onSubmit)()}
                disabled={upsertBudget.isPending}
                className="flex-row items-center gap-2 rounded-xl bg-brand-royal px-5 py-2.5"
              >
                {upsertBudget.isPending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : null}
                <Text className="text-sm font-semibold text-white">Save Budget</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
