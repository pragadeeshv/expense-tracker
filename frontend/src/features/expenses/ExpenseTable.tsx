import { useNavigate } from 'react-router-dom';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Paper,
  IconButton,
  Tooltip,
  Typography,
  Box,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import VisibilityIcon from '@mui/icons-material/Visibility';
import DeleteIcon from '@mui/icons-material/Delete';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import { formatCurrency, formatDate } from '../../utils/format';
import type { ExpenseDTO, ExpenseListParams } from '../../types/expense.types';
import type { ExpensesFilter } from './expensesSlice';
import EmptyState from '../../components/feedback/EmptyState';

type SortKey = NonNullable<ExpenseListParams['sortBy']>;

interface ExpenseTableProps {
  expenses: ExpenseDTO[];
  filter: ExpensesFilter;
  onSort: (key: SortKey) => void;
  onDelete?: (id: number) => void;
}

export default function ExpenseTable({ expenses, filter, onSort, onDelete }: ExpenseTableProps) {
  const navigate = useNavigate();

  const sortable = (key: SortKey) => ({
    active: filter.sortBy === key,
    direction: (filter.sortBy === key ? filter.sortOrder : 'asc') as 'asc' | 'desc',
    onClick: () => onSort(key),
  });

  if (expenses.length === 0) {
    return <EmptyState title="No expenses found" description="Try adjusting your filters." />;
  }

  return (
    <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
      <Table size="small">
        <TableHead>
          <TableRow sx={{ '& th': { fontWeight: 600, bgcolor: 'grey.50' } }}>
            <TableCell>
              <TableSortLabel {...sortable('id')}>ID</TableSortLabel>
            </TableCell>
            <TableCell>
              <TableSortLabel {...sortable('title')}>Title</TableSortLabel>
            </TableCell>
            <TableCell>Department</TableCell>
            <TableCell>Category</TableCell>
            <TableCell align="right">
              <TableSortLabel {...sortable('amount')}>Amount</TableSortLabel>
            </TableCell>
            <TableCell>
              <TableSortLabel {...sortable('expense_date')}>Date</TableSortLabel>
            </TableCell>
            <TableCell>Priority</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>
              <TableSortLabel {...sortable('created_at')}>Created</TableSortLabel>
            </TableCell>
            <TableCell align="center">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {expenses.map((expense) => (
            <TableRow key={expense.id} hover>
              <TableCell>
                <Typography variant="body2" color="text.secondary">
                  #{expense.id}
                </Typography>
              </TableCell>
              <TableCell>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 500, cursor: 'pointer', '&:hover': { color: 'primary.main' } }}
                  onClick={() => navigate(`/expenses/${expense.id}`)}
                >
                  {expense.title}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {expense.employee?.name ?? '—'}
                </Typography>
              </TableCell>
              <TableCell>
                <Typography variant="body2">{expense.department}</Typography>
              </TableCell>
              <TableCell>
                <Typography variant="body2">{expense.category}</Typography>
              </TableCell>
              <TableCell align="right">
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {formatCurrency(expense.amount)}
                </Typography>
              </TableCell>
              <TableCell>
                <Typography variant="body2">{formatDate(expense.expenseDate)}</Typography>
              </TableCell>
              <TableCell>
                <PriorityBadge priority={expense.priority} />
              </TableCell>
              <TableCell>
                <StatusBadge status={expense.status} />
              </TableCell>
              <TableCell>
                <Typography variant="caption" color="text.secondary">
                  {formatDate(expense.createdAt)}
                </Typography>
              </TableCell>
              <TableCell align="center">
                <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                  <Tooltip title="View">
                    <IconButton size="small" onClick={() => navigate(`/expenses/${expense.id}`)}>
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {expense.status === 'DRAFT' && (
                    <Tooltip title="Edit">
                      <IconButton
                        size="small"
                        onClick={() => navigate(`/expenses/${expense.id}/edit`)}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {expense.status === 'DRAFT' && onDelete && (
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => onDelete(expense.id)}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}
