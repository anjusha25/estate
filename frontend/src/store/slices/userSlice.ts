import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { MOCK_USER } from '@/mock/mockUser';
import type { UserCategory, UserProfile } from '@/types/user';

interface UserState {
  currentUser: UserProfile | null;
}

const initialState: UserState = {
  currentUser: MOCK_USER,
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setCurrentUser(state, action: PayloadAction<UserProfile | null>) {
      state.currentUser = action.payload;
    },
    setPreviewUserCategory(state, action: PayloadAction<UserCategory>) {
      if (state.currentUser) {
        state.currentUser.category = action.payload;
      }
    },
    clearCurrentUser(state) {
      state.currentUser = null;
    },
  },
});

export const { setCurrentUser, setPreviewUserCategory, clearCurrentUser } = userSlice.actions;
export default userSlice.reducer;
