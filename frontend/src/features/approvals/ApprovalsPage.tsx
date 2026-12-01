import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  Pagination,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { useSnackbar } from 'notistack';
import { approvalsService } from './approvalsService';
import ApproveDialog from './ApproveDialog';
import RejectDialog from './RejectDialog';
import StatusBadge from '../../components/common/StatusBadge';
import { formatCurrency, formatDate } from '../../utils/format';
import { extractErrorMessage } from '../../utils/errors';
import type { ExpenseDTO } from '../../types/expense.types';
import type { PaginationMeta } from '../../types/api.types';
import { useAppSelector } from '../../stores/hooks';

export default function ApprovalsPage() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approveTarget, setApproveTarget] = useState<ExpenseDTO | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ExpenseDTO | null>(null);

  const lastEvent = useAppSelector((state) => state.expenses.lastEvent);

  /** `silent` refreshes without the spinner (used for live updates). */
  const load = (p = page, silent = false) => {
    if (!silent) setLoading(true);
    approvalsService
      .listPending({ page: p, pageSize: 15 })
      .then((res) => {
        setExpenses(res.data.data);
        setMeta(res.data.meta);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(page); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live updates: refresh when an expense enters or leaves the queue
  // (a new submission needing approval, or another admin's decision).
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.toStatus === 'APPROVAL_REQUIRED' || lastEvent.fromStatus === 'APPROVAL_REQUIRED') {
      load(page, true);
    }
  }, [lastEvent]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleApprove = async (comments: string) => {
    if (!approveTarget) return;
    try {
      await approvalsService.approve(approveTarget.id, { comments });
      enqueueSnackbar('Expense approved', { variant: 'success' });
      setApproveTarget(null);
      load(page);
    } catch (err) {
      enqueueSnackbar(extractErrorMessage(err), { variant: 'error' });
    }
  };

  const handleReject = async (comments: string) => {
    if (!rejectTarget) return;
    try {
      await approvalsService.reject(rejectTarget.id, { comments });
      enqueueSnackbar('Expense rejected', { variant: 'success' });
      setRejectTarget(null);
      load(page);
    } catch (err) {
      enqueueSnackbar(extractErrorMessage(err), { variant: 'error' });
    }
  };

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>
        Approval Queue
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : expenses.length === 0 ? (
        <Alert severity="info">No expenses awaiting approval.</Alert>
      ) : (
        <>
          <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ '& th': { fontWeight: 600, bgcolor: 'grey.50' } }}>
                  <TableCell>Title</TableCell>
                  <TableCell>Employee</TableCell>
                  <TableCell>Department</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="center">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {expenses.map((exp) => (
                  <TableRow key={exp.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {exp.title}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{exp.employee?.name ?? '—'}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{exp.department}</Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {formatCurrency(exp.amount)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{formatDate(exp.expenseDate)}</Typography>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={exp.status} />
                    </TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center' }}>
                        <Button
                          size="small"
                          startIcon={<VisibilityIcon />}
                          onClick={() => navigate(`/expenses/${exp.id}`)}
                        >
                          View
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="success"
                          startIcon={<CheckCircleIcon />}
                          onClick={() => setApproveTarget(exp)}
                        >
                          Approve
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          startIcon={<CancelIcon />}
                          onClick={() => setRejectTarget(exp)}
                        >
                          Reject
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>

          {meta && meta.totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
              <Pagination
                count={meta.totalPages}
                page={page}
                onChange={(_, p) => setPage(p)}
                color="primary"
              />
            </Box>
          )}
        </>
      )}

      <ApproveDialog
        expense={approveTarget}
        onClose={() => setApproveTarget(null)}
        onConfirm={handleApprove}
      />
      <RejectDialog
        expense={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleReject}
      />
    </Box>
  );
}
