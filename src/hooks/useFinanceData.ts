import { useMemo, useRef } from 'react';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClerkSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type {
  AccountFormValues,
  AccountRow,
  BudgetRow,
  OnboardingFormValues,
  TransactionFormValues,
  TransactionRow,
  UserRow,
} from '@/schemas/finance';

export function useSupabase() {
  const { getToken, userId, isSignedIn } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const client = useMemo(() => {
    if (!isSupabaseConfigured || !isSignedIn) return null;
    return createClerkSupabaseClient(() => getTokenRef.current());
  }, [isSignedIn]);

  return { supabase: client, userId, isSignedIn };
}

export function useUserProfile() {
  const { supabase, userId, isSignedIn } = useSupabase();
  const { user } = useUser();

  return useQuery<UserRow | null>({
    queryKey: ['user-profile', userId],
    enabled: Boolean(supabase && userId && isSignedIn),
    queryFn: async () => {
      if (!supabase || !userId) return null;

      const { data: existing, error } = await supabase
        .from('users')
        .select('*')
        .eq('clerk_id', userId)
        .maybeSingle();

      if (error) throw error;
      if (existing) return existing as UserRow;

      // Provision initial user row on first authenticated session
      const email =
        user?.primaryEmailAddress?.emailAddress ??
        user?.emailAddresses?.[0]?.emailAddress ??
        `${userId}@cashflow.local`;
      const name = user?.fullName ?? user?.firstName ?? null;
      const imageUrl = user?.imageUrl ?? null;

      const { data: created, error: insertError } = await supabase
        .from('users')
        .upsert(
          {
            clerk_id: userId,
            email,
            name,
            image_url: imageUrl,
          },
          { onConflict: 'clerk_id' }
        )
        .select('*')
        .single();

      if (insertError) throw insertError;
      return created as UserRow;
    },
  });
}

export function useAccounts() {
  const { supabase, userId, isSignedIn } = useSupabase();

  return useQuery<AccountRow[]>({
    queryKey: ['accounts', userId],
    enabled: Boolean(supabase && userId && isSignedIn),
    queryFn: async () => {
      if (!supabase || !userId) return [];
      const { data, error } = await supabase
        .from('accounts')
        .select('*')
        .eq('user_id', userId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as AccountRow[];
    },
  });
}

export function useTransactions() {
  const { supabase, userId, isSignedIn } = useSupabase();

  return useQuery<TransactionRow[]>({
    queryKey: ['transactions', userId],
    enabled: Boolean(supabase && userId && isSignedIn),
    queryFn: async () => {
      if (!supabase || !userId) return [];
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as TransactionRow[];
    },
  });
}

export function useBudget() {
  const { supabase, userId, isSignedIn } = useSupabase();

  return useQuery<BudgetRow | null>({
    queryKey: ['budget', userId],
    enabled: Boolean(supabase && userId && isSignedIn),
    queryFn: async () => {
      if (!supabase || !userId) return null;
      const { data, error } = await supabase
        .from('budgets')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;
      return (data as BudgetRow | null) ?? null;
    },
  });
}

export function useCompleteOnboarding() {
  const { supabase, userId } = useSupabase();
  const { user } = useUser();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: OnboardingFormValues) => {
      if (!supabase || !userId) throw new Error('Not authenticated');

      const email =
        user?.primaryEmailAddress?.emailAddress ??
        user?.emailAddresses?.[0]?.emailAddress ??
        `${userId}@cashflow.local`;

      const { error: userError } = await supabase.from('users').upsert(
        {
          clerk_id: userId,
          email,
          name: user?.fullName ?? user?.firstName ?? null,
          image_url: user?.imageUrl ?? null,
          currency: values.currency,
        },
        { onConflict: 'clerk_id' }
      );
      if (userError) throw userError;

      const { error: accountError } = await supabase.from('accounts').insert({
        user_id: userId,
        name: values.accountName,
        type: values.accountType,
        balance: values.initialBalance,
        is_default: true,
      });
      if (accountError) throw accountError;

      if (values.monthlyBudget !== undefined && values.monthlyBudget >= 0) {
        const { error: budgetError } = await supabase.from('budgets').upsert(
          {
            user_id: userId,
            amount: values.monthlyBudget,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
        if (budgetError) throw budgetError;
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['user-profile'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['budget'] }),
      ]);
    },
  });
}

export function useCreateAccount() {
  const { supabase, userId } = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: AccountFormValues) => {
      if (!supabase || !userId) throw new Error('Not authenticated');

      if (values.is_default) {
        await supabase
          .from('accounts')
          .update({ is_default: false })
          .eq('user_id', userId);
      }

      const { data, error } = await supabase
        .from('accounts')
        .insert({
          user_id: userId,
          name: values.name,
          type: values.type,
          balance: values.balance,
          is_default: values.is_default,
        })
        .select('*')
        .single();

      if (error) throw error;
      return data as AccountRow;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
}

export function useSetDefaultAccount() {
  const { supabase, userId } = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (accountId: string) => {
      if (!supabase || !userId) throw new Error('Not authenticated');

      const { error: resetError } = await supabase
        .from('accounts')
        .update({ is_default: false })
        .eq('user_id', userId);
      if (resetError) throw resetError;

      const { error: setError } = await supabase
        .from('accounts')
        .update({ is_default: true })
        .eq('id', accountId)
        .eq('user_id', userId);
      if (setError) throw setError;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
}

export function useDeleteAccount() {
  const { supabase, userId } = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (accountId: string) => {
      if (!supabase || !userId) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('accounts')
        .delete()
        .eq('id', accountId)
        .eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      ]);
    },
  });
}

export function useCreateTransaction() {
  const { supabase, userId } = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: TransactionFormValues) => {
      if (!supabase || !userId) throw new Error('Not authenticated');

      const isoDate = values.date.includes('T')
        ? values.date
        : new Date(`${values.date}T12:00:00.000Z`).toISOString();

      const { data, error } = await supabase
        .from('transactions')
        .insert({
          user_id: userId,
          account_id: values.account_id,
          type: values.type,
          amount: values.amount,
          category: values.category,
          description: values.description || null,
          date: isoDate,
          input_method: values.input_method,
          voice_transcript: values.voice_transcript ?? null,
        })
        .select('*')
        .single();

      if (error) throw error;
      return data as TransactionRow;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
      ]);
    },
  });
}

export function useDeleteTransaction() {
  const { supabase, userId } = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (transactionId: string) => {
      if (!supabase || !userId) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', transactionId)
        .eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['accounts'] }),
      ]);
    },
  });
}

export function useUpsertBudget() {
  const { supabase, userId } = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (amount: number) => {
      if (!supabase || !userId) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('budgets')
        .upsert(
          {
            user_id: userId,
            amount,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        )
        .select('*')
        .single();

      if (error) throw error;
      return data as BudgetRow;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['budget'] });
    },
  });
}
