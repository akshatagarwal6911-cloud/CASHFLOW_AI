import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { formatMoney, type TransactionRow } from '@/schemas/finance';

interface DailyChartProps {
  transactions: TransactionRow[];
  currency: string;
  days?: number;
}

interface DayBucket {
  key: string;
  label: string;
  income: number;
  expense: number;
}

export function DailyChart({
  transactions,
  currency,
  days = 7,
}: DailyChartProps) {
  const [chartWidth, setChartWidth] = useState(320);

  const buckets = useMemo<DayBucket[]>(() => {
    const map = new Map<string, DayBucket>();
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label =
        days > 7
          ? d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })
          : d.toLocaleDateString(undefined, { weekday: 'short' });
      map.set(key, { key, label, income: 0, expense: 0 });
    }

    for (const tx of transactions) {
      const key = tx.date.slice(0, 10);
      const bucket = map.get(key);
      if (!bucket) continue;
      if (tx.type === 'INCOME') {
        bucket.income += Number(tx.amount);
      } else {
        bucket.expense += Number(tx.amount);
      }
    }

    return Array.from(map.values());
  }, [transactions, days]);

  const maxVal = useMemo(() => {
    return Math.max(...buckets.flatMap((b) => [b.income, b.expense]), 10);
  }, [buckets]);

  const totalIncome = buckets.reduce((a, b) => a + b.income, 0);
  const totalExpense = buckets.reduce((a, b) => a + b.expense, 0);

  const chartHeight = 165;
  const topPad = 14;
  const bottomPad = 24;
  const plotHeight = chartHeight - topPad - bottomPad;
  const slotWidth = Math.max(chartWidth / Math.max(buckets.length, 1), 20);
  const barWidth = Math.min(Math.max(slotWidth * 0.28, 6), 16);

  return (
    <View className="flex-1 rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View>
          <Text className="text-base font-semibold text-slate-900">
            Daily Cash Flow
          </Text>
          <Text className="text-xs text-slate-500">
            Last {days} days — Income vs. Expense
          </Text>
        </View>

        <View className="flex-row items-center gap-4">
          <View className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-sm bg-finance-income" />
            <Text className="text-xs font-medium text-slate-600">
              In: {formatMoney(totalIncome, currency)}
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-sm bg-finance-expense" />
            <Text className="text-xs font-medium text-slate-600">
              Out: {formatMoney(totalExpense, currency)}
            </Text>
          </View>
        </View>
      </View>

      <View
        className="mt-4 w-full"
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) setChartWidth(w);
        }}
      >
        <Svg width={chartWidth} height={chartHeight}>
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = topPad + plotHeight * (1 - ratio);
            return (
              <Line
                key={ratio}
                x1={0}
                y1={y}
                x2={chartWidth}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />
            );
          })}

          <Line
            x1={0}
            y1={topPad + plotHeight}
            x2={chartWidth}
            y2={topPad + plotHeight}
            stroke="#CBD5E1"
            strokeWidth={1}
          />

          {buckets.map((bucket, idx) => {
            const centerX = idx * slotWidth + slotWidth / 2;
            const incHeight = (bucket.income / maxVal) * plotHeight;
            const expHeight = (bucket.expense / maxVal) * plotHeight;
            const showLabel = days <= 7 || idx % 2 === 0 || idx === buckets.length - 1;

            return (
              <React.Fragment key={bucket.key}>
                <Rect
                  x={centerX - barWidth - 1.5}
                  y={topPad + plotHeight - incHeight}
                  width={barWidth}
                  height={Math.max(incHeight, bucket.income > 0 ? 3 : 0)}
                  rx={4}
                  fill="#059669"
                />
                <Rect
                  x={centerX + 1.5}
                  y={topPad + plotHeight - expHeight}
                  width={barWidth}
                  height={Math.max(expHeight, bucket.expense > 0 ? 3 : 0)}
                  rx={4}
                  fill="#E11D48"
                />
                {showLabel ? (
                  <SvgText
                    x={centerX}
                    y={chartHeight - 6}
                    fontSize={10}
                    fill="#64748B"
                    textAnchor="middle"
                  >
                    {bucket.label}
                  </SvgText>
                ) : null}
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
    </View>
  );
}
