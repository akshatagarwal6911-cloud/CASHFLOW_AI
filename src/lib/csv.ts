import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { AccountRow, TransactionRow } from '@/schemas/finance';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTransactionsCsv(
  transactions: TransactionRow[],
  accounts: AccountRow[]
): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));

  const headers = [
    'ID',
    'Date',
    'Type',
    'Amount',
    'Category',
    'Account',
    'Description',
    'Input Method',
    'Voice Transcript',
    'Status',
  ];

  const rows = transactions.map((tx) =>
    [
      tx.id,
      tx.date,
      tx.type,
      Number(tx.amount).toFixed(2),
      tx.category,
      accountMap.get(tx.account_id) ?? tx.account_id,
      tx.description ?? '',
      tx.input_method,
      tx.voice_transcript ?? '',
      tx.status,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export async function exportTransactionsCsv(
  transactions: TransactionRow[],
  accounts: AccountRow[]
): Promise<{ fileName: string; count: number }> {
  const csv = buildTransactionsCsv(transactions, accounts);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `cashflow-ai-transactions-${timestamp}.csv`;

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, count: transactions.length };
  }

  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(csv);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Export CashFlow_AI Transactions',
      UTI: 'public.comma-separated-values-text',
    });
  }

  return { fileName, count: transactions.length };
}
