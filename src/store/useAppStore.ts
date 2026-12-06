import { create } from 'zustand';
import type { InputMethod, TransactionType } from '@/schemas/finance';

export type TypeFilter = 'ALL' | TransactionType;

interface AppState {
  searchQuery: string;
  typeFilter: TypeFilter;
  categoryFilter: string;
  accountFilter: string;
  isAddModalOpen: boolean;
  addModalTab: InputMethod;
  setSearchQuery: (query: string) => void;
  setTypeFilter: (type: TypeFilter) => void;
  setCategoryFilter: (category: string) => void;
  setAccountFilter: (accountId: string) => void;
  openAddModal: (tab?: InputMethod) => void;
  closeAddModal: () => void;
  resetFilters: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  searchQuery: '',
  typeFilter: 'ALL',
  categoryFilter: 'ALL',
  accountFilter: 'ALL',
  isAddModalOpen: false,
  addModalTab: 'MANUAL',
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setTypeFilter: (typeFilter) => set({ typeFilter }),
  setCategoryFilter: (categoryFilter) => set({ categoryFilter }),
  setAccountFilter: (accountFilter) => set({ accountFilter }),
  openAddModal: (tab = 'MANUAL') => set({ isAddModalOpen: true, addModalTab: tab }),
  closeAddModal: () => set({ isAddModalOpen: false }),
  resetFilters: () =>
    set({
      searchQuery: '',
      typeFilter: 'ALL',
      categoryFilter: 'ALL',
      accountFilter: 'ALL',
    }),
}));
