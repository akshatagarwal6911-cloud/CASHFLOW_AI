import { z } from 'zod';

export const ACCOUNT_TYPES = ['CASH', 'BANK', 'CREDIT_CARD', 'SAVINGS'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const TRANSACTION_TYPES = ['INCOME', 'EXPENSE'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const INPUT_METHODS = ['MANUAL', 'RECEIPT_SCAN', 'VOICE'] as const;
export type InputMethod = (typeof INPUT_METHODS)[number];

export const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'US Dollar (USD)' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR)' },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (GBP)' },
  { code: 'CAD', symbol: 'CA$', label: 'Canadian Dollar (CAD)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (AUD)' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (JPY)' },
] as const;

export const EXPENSE_CATEGORIES = [
  'Groceries',
  'Dining',
  'Transport',
  'Housing',
  'Utilities',
  'Shopping',
  'Entertainment',
  'Healthcare',
  'Travel',
  'Subscriptions',
  'Education',
  'Other',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investments',
  'Bonus',
  'Gift',
  'Refund',
  'Other',
] as const;

export const ALL_CATEGORIES = Array.from(
  new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])
);

export const onboardingSchema = z.object({
  currency: z.string().min(3, 'Please select a currency'),
  accountName: z.string().trim().min(1, 'Account name is required').max(60),
  accountType: z.enum(ACCOUNT_TYPES),
  initialBalance: z.coerce.number().finite().default(0),
  monthlyBudget: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z.coerce.number().min(0, 'Budget must be 0 or greater').optional()
  ),
});

export type OnboardingFormValues = z.infer<typeof onboardingSchema>;

export const accountSchema = z.object({
  name: z.string().trim().min(1, 'Account name is required').max(60),
  type: z.enum(ACCOUNT_TYPES),
  balance: z.coerce.number().finite('Enter a valid balance'),
  is_default: z.boolean().default(false),
});

export type AccountFormValues = z.infer<typeof accountSchema>;

export const transactionSchema = z.object({
  account_id: z.string().uuid('Select a valid account'),
  type: z.enum(TRANSACTION_TYPES),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  category: z.string().trim().min(1, 'Category is required'),
  description: z.string().trim().max(240).optional().default(''),
  date: z.string().min(1, 'Date is required'),
  input_method: z.enum(INPUT_METHODS).default('MANUAL'),
  voice_transcript: z.string().optional().nullable(),
});

export type TransactionFormValues = z.infer<typeof transactionSchema>;

export const budgetSchema = z.object({
  amount: z.coerce.number().min(0, 'Monthly budget must be 0 or greater'),
});

export type BudgetFormValues = z.infer<typeof budgetSchema>;

export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export interface UserRow {
  clerk_id: string;
  email: string;
  name: string | null;
  image_url: string | null;
  currency: string | null;
  created_at: string;
}

export interface AccountRow {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  balance: number;
  is_default: boolean;
  created_at: string;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  account_id: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string | null;
  date: string;
  status: string;
  input_method: InputMethod;
  voice_transcript: string | null;
  is_flagged: boolean;
  flag_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface BudgetRow {
  id: string;
  user_id: string;
  amount: number;
  last_alert_sent: string | null;
  last_alert_threshold: number | null;
  created_at: string;
  updated_at: string;
}

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
