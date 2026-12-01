import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { expensesService } from './expensesService';
import type { ExpenseDTO, ExpenseListParams } from '../../types/expense.types';
import type { PaginationMeta } from '../../types/api.types';
import { extractErrorMessage } from '../../utils/errors';
import type { ExpenseStatusChangeEvent } from '../../types/sse.types';

export interface ExpensesFilter {
  page: number;
  pageSize: number;
  status: string;
  department: string;
  category: string;
  priority: string;
  search: string;
  startDate: string;
  endDate: string;
  sortBy: NonNullable<ExpenseListParams['sortBy']>;
  sortOrder: 'asc' | 'desc';
}

export interface ExpensesState {
  items: ExpenseDTO[];
  meta: PaginationMeta | null;
  filter: ExpensesFilter;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  /** Most recent real-time status change, so pages can react (e.g. refetch). */
  lastEvent: ExpenseStatusChangeEvent | null;
}

const defaultFilter: ExpensesFilter = {
  page: 1,
  pageSize: 10,
  status: '',
  department: '',
  category: '',
  priority: '',
  search: '',
  startDate: '',
  endDate: '',
  sortBy: 'created_at',
  sortOrder: 'desc',
};

const initialState: ExpensesState = {
  items: [],
  meta: null,
  filter: defaultFilter,
  status: 'idle',
  error: null,
  lastEvent: null,
};

export const fetchExpensesThunk = createAsyncThunk(
  'expenses/fetchList',
  async (filter: ExpensesFilter, { rejectWithValue }) => {
    try {
      const params: ExpenseListParams = {
        page: filter.page,
        pageSize: filter.pageSize,
        ...(filter.status && { status: filter.status as ExpenseDTO['status'] }),
        ...(filter.department && { department: filter.department }),
        ...(filter.category && { category: filter.category }),
        ...(filter.priority && { priority: filter.priority as ExpenseDTO['priority'] }),
        ...(filter.search && { search: filter.search }),
        ...(filter.startDate && { startDate: filter.startDate }),
        ...(filter.endDate && { endDate: filter.endDate }),
        sortBy: filter.sortBy,
        sortOrder: filter.sortOrder,
      };
      const response = await expensesService.list(params);
      return response.data;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  },
);

const expensesSlice = createSlice({
  name: 'expenses',
  initialState,
  reducers: {
    setFilter(state, action: PayloadAction<Partial<ExpensesFilter>>) {
      state.filter = { ...state.filter, ...action.payload, page: 1 };
    },
    setPage(state, action: PayloadAction<number>) {
      state.filter.page = action.payload;
    },
    resetFilter(state) {
      state.filter = defaultFilter;
    },
    upsertExpense(state, action: PayloadAction<ExpenseDTO>) {
      const index = state.items.findIndex((e) => e.id === action.payload.id);
      if (index >= 0) {
        state.items[index] = action.payload;
      } else {
        state.items.unshift(action.payload);
      }
    },
    removeExpense(state, action: PayloadAction<number>) {
      state.items = state.items.filter((e) => e.id !== action.payload);
    },
    liveEventReceived(state, action: PayloadAction<ExpenseStatusChangeEvent>) {
      state.lastEvent = action.payload;
      const item = state.items.find((e) => e.id === action.payload.expenseId);
      if (item) {
        item.status = action.payload.toStatus;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchExpensesThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchExpensesThunk.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload.data;
        state.meta = action.payload.meta;
      })
      .addCase(fetchExpensesThunk.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload as string;
      });
  },
});

export const {
  setFilter,
  setPage,
  resetFilter,
  upsertExpense,
  removeExpense,
  liveEventReceived,
} = expensesSlice.actions;
export default expensesSlice.reducer;
