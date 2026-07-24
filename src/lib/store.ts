import { create } from 'zustand';
import type { StudentResult, FetchStatus } from './types';
import { getResults, clearAllResults as clearDbResults } from './supabase';

interface Filters {
  status: 'ALL' | 'PASS' | 'FAIL';
  sgpaRange: [number, number];
  section: string | 'ALL';
}

interface AppState {
  results: Map<string, StudentResult>;
  fetchStatus: Map<string, FetchStatus>;
  selectedSection: string;
  searchQuery: string;
  filters: Filters;
  
  // Actions
  addResult: (usn: string, result: StudentResult) => void;
  setFetchStatus: (usn: string, status: FetchStatus) => void;
  setSelectedSection: (section: string) => void;
  setSearchQuery: (query: string) => void;
  setFilters: (filters: Partial<Filters>) => void;
  loadFromSupabase: (section?: string) => Promise<void>;
  clearAllResults: () => Promise<void>;
}

export const useStore = create<AppState>((set) => ({
  results: new Map(),
  fetchStatus: new Map(),
  selectedSection: 'A',
  searchQuery: '',
  filters: {
    status: 'ALL',
    sgpaRange: [0, 10],
    section: 'ALL',
  },

  addResult: (usn, result) => set((state) => {
    const newResults = new Map(state.results);
    newResults.set(usn, result);
    return { results: newResults };
  }),

  setFetchStatus: (usn, status) => set((state) => {
    const newFetchStatus = new Map(state.fetchStatus);
    newFetchStatus.set(usn, status);
    return { fetchStatus: newFetchStatus };
  }),

  setSelectedSection: (section) => set({ selectedSection: section }),
  
  setSearchQuery: (query) => set({ searchQuery: query }),
  
  setFilters: (newFilters) => set((state) => ({
    filters: { ...state.filters, ...newFilters }
  })),

  loadFromSupabase: async (section?: string) => {
    try {
      const dbResults = await getResults(section);
      set((state) => {
        const newResults = new Map(state.results);
        for (const r of dbResults) {
          newResults.set(r.usn, r);
        }
        return { results: newResults };
      });
    } catch (error) {
      console.error('Failed to load from Supabase:', error);
      throw error;
    }
  },

  clearAllResults: async () => {
    try {
      await clearDbResults();
      set({ results: new Map(), fetchStatus: new Map() });
    } catch (error) {
      console.error('Failed to clear database:', error);
      throw error;
    }
  },
}));
