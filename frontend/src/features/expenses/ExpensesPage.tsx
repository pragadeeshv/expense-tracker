import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  Pagination,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../stores/hooks';
import { fetchExpensesThunk, setFilter, setPage, resetFilter, removeExpense } from './expensesSlice';
import type { ExpensesFilter } from './expensesSlice';
import type { ExpenseListParams } from '../../types/expense.types';
import FilterBar from './FilterBar';
import ExpenseTable from './ExpenseTable';
import { expensesService } from './expensesService';
import { extractErrorMessage } from '../../utils/errors';
import { useSnackbar } from 'notistack';

export default function ExpensesPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { items, meta, filter, status, error } = useAppSelector((state) => state.expenses);

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Fetch whenever filter changes
  useEffect(() => {
    void dispatch(fetchExpensesThunk(filter));
  }, [dispatch, filter]);

  const handleFilterChange = useCallback(
    (partial: Partial<ExpensesFilter>) => {
      dispatch(setFilter(partial));
    },
    [dispatch],
  );

  const handleReset = useCallback(() => {
    dispatch(resetFilter());
  }, [dispatch]);

  const handleSort = (key: NonNullable<ExpenseListParams['sortBy']>) => {
    if (!key) return;
    if (filter.sortBy === key) {
      dispatch(setFilter({ sortOrder: filter.sortOrder === 'asc' ? 'desc' : 'asc' }));
    } else {
      dispatch(setFilter({ sortBy: key, sortOrder: 'desc' }));
    }
  };

  const handlePageChange = (_: React.ChangeEvent<unknown>, page: number) => {
    dispatch(setPage(page));
  };

  const handleDeleteConfirm = async () => {
    if (deleteId == null) return;
    setDeleting(true);
    try {
      await expensesService.delete(deleteId);
      dispatch(removeExpense(deleteId));
      enqueueSnackbar('Expense deleted', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(extractErrorMessage(err), { variant: 'error' });
    } finally {
      setDeleting(false);
      setDeleteId(null);
    }
  };

  return (
    <Box>
      {/* Page header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Expenses
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/expenses/new')}
        >
          New Expense
        </Button>
      </Box>

      {/* Filters */}
      <FilterBar filter={filter} onChange={handleFilterChange} onReset={handleReset} />

      {/* Error */}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {/* Loading overlay */}
      {status === 'loading' && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {/* Table */}
      {status !== 'loading' && (
        <ExpenseTable
          expenses={items}
          filter={filter}
          onSort={handleSort}
          onDelete={(id) => setDeleteId(id)}
        />
      )}

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
          <Pagination
            count={meta.totalPages}
            page={filter.page}
            onChange={handlePageChange}
            color="primary"
            showFirstButton
            showLastButton
          />
        </Box>
      )}

      {/* Delete confirmation dialog */}
      <Dialog open={deleteId !== null} onClose={() => setDeleteId(null)}>
        <DialogTitle>Delete Expense</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This action cannot be undone. Are you sure you want to delete this expense?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteId(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
            disabled={deleting}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
