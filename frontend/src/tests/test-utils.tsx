import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { SnackbarProvider } from 'notistack';
import authReducer from '../features/auth/authSlice';
import type { AuthState } from '../features/auth/authSlice';
import expensesReducer from '../features/expenses/expensesSlice';
import type { ExpensesState } from '../features/expenses/expensesSlice';
import { theme } from '../theme/theme';
import type { UserDTO } from '../types/user.types';

export interface PreloadedState {
  auth?: Partial<AuthState>;
  expenses?: Partial<ExpensesState>;
}

export function makeStore(preloaded: PreloadedState = {}) {
  const base = configureStore({ reducer: { auth: authReducer, expenses: expensesReducer } });
  const initial = base.getState();
  return configureStore({
    reducer: { auth: authReducer, expenses: expensesReducer },
    preloadedState: {
      auth: { ...initial.auth, ...preloaded.auth },
      expenses: { ...initial.expenses, ...preloaded.expenses },
    },
  });
}

export type TestStore = ReturnType<typeof makeStore>;

/** Auth slice state for a signed-in user. */
export const signedInAs = (user: UserDTO): Partial<AuthState> => ({
  token: 'test-token',
  user,
  status: 'authenticated',
  error: null,
});

interface RenderOptions {
  /** URL the router starts at. */
  route?: string;
  /** Route pattern the UI is mounted at (so useParams works). */
  path?: string;
  preloadedState?: PreloadedState;
  /** Extra routes, e.g. redirect targets, to assert navigation. */
  extraRoutes?: { path: string; element: ReactElement }[];
}

/** Renders `ui` inside Redux, MUI theme, notistack and a memory router. */
export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}) {
  const { route = '/', path = '*', preloadedState, extraRoutes = [] } = options;
  const store = makeStore(preloadedState);
  const user = userEvent.setup();

  const result = render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path={path} element={ui} />
              {extraRoutes.map((r) => (
                <Route key={r.path} path={r.path} element={r.element} />
              ))}
            </Routes>
          </MemoryRouter>
        </SnackbarProvider>
      </ThemeProvider>
    </Provider>,
  );

  return { ...result, store, user };
}
