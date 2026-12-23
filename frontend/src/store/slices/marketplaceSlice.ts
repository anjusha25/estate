import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LocalMockInteraction } from '@/types/marketplace';

const FAVOURITES_STORAGE_KEY = 'keystone_phase2_favourites';

function loadInitialFavourites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVOURITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function persistFavourites(ids: string[]) {
  try {
    window.localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface MarketplaceState {
  favouritePropertyIds: string[];
  localInteractions: LocalMockInteraction[];
}

const initialState: MarketplaceState = {
  favouritePropertyIds: typeof window !== 'undefined' ? loadInitialFavourites() : [],
  localInteractions: [],
};

const marketplaceSlice = createSlice({
  name: 'marketplace',
  initialState,
  reducers: {
    toggleFavouriteProperty(state, action: PayloadAction<string>) {
      const id = action.payload;
      if (state.favouritePropertyIds.includes(id)) {
        state.favouritePropertyIds = state.favouritePropertyIds.filter((item) => item !== id);
      } else {
        state.favouritePropertyIds.push(id);
      }
      persistFavourites(state.favouritePropertyIds);
    },
    addFavouriteProperty(state, action: PayloadAction<string>) {
      if (!state.favouritePropertyIds.includes(action.payload)) {
        state.favouritePropertyIds.push(action.payload);
        persistFavourites(state.favouritePropertyIds);
      }
    },
    removeFavouriteProperty(state, action: PayloadAction<string>) {
      state.favouritePropertyIds = state.favouritePropertyIds.filter((item) => item !== action.payload);
      persistFavourites(state.favouritePropertyIds);
    },
    recordLocalInteraction(state, action: PayloadAction<Omit<LocalMockInteraction, 'id' | 'createdAt'>>) {
      state.localInteractions.unshift({
        ...action.payload,
        id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      });
    },
  },
});

export const {
  toggleFavouriteProperty,
  addFavouriteProperty,
  removeFavouriteProperty,
  recordLocalInteraction,
} = marketplaceSlice.actions;

export default marketplaceSlice.reducer;
