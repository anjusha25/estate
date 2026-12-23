import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import companyReducer from './slices/companySlice';
import divisionsPhase6Reducer from './slices/divisionsPhase6Slice';
import divisionsPhase7Reducer from './slices/divisionsPhase7Slice';
import divisionsReducer from './slices/divisionsSlice';
import marketplaceReducer from './slices/marketplaceSlice';
import notificationReducer from './slices/notificationSlice';
import rbacReducer from './slices/rbacSlice';
import uiReducer from './slices/uiSlice';
import userReducer from './slices/userSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    user: userReducer,
    company: companyReducer,
    rbac: rbacReducer,
    notifications: notificationReducer,
    ui: uiReducer,
    marketplace: marketplaceReducer,
    divisions: divisionsReducer,
    divisionsPhase6: divisionsPhase6Reducer,
    divisionsPhase7: divisionsPhase7Reducer,
  },
  devTools: import.meta.env.DEV,
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
