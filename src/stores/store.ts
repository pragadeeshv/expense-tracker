import { configureStore } from '@reduxjs/toolkit';

// Slices will be imported and registered in later phases
export const store = configureStore({
  reducer: {},
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
