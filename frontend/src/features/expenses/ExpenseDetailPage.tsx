import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Divider,
  Grid,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditIcon from '@mui/icons-material/Edit';
import SendIcon from '@mui/icons-material/Send';
import { useSnackbar } from 'notistack';
import { expensesService } from './expensesService';
import { upsertExpense } from './expensesSlice';
import { useAppDispatch } from '../../stores/hooks';
import StatusBadge from '../../components/common/StatusBadge';
import PriorityBadge from '../../components/common/PriorityBadge';
import WorkflowTimeline from './WorkflowTimeline';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format';
import { extractErrorMessage } from '../../utils/errors';
import type { ExpenseDTO } from '../../types/expense.types';
import type { HistoryEntryDTO } from '../../types/history.types';

interface DetailRowProps {
  label: string;
  children: React.ReactNode;
}

function DetailRow({ label, children }: DetailRowProps) {
  return (
    <>
      <Grid size={{ xs: 12, sm: 4 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
      </Grid>
      <Grid size={{ xs: 12, sm: 8 }}>
        {children}
      </Grid>
    </>
  );
}

export default function ExpenseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { enqueueSnackbar } = useSnackbar();

  const [expense, setExpense] = useState<ExpenseDTO | null>(null);
  const [history, setHistory] = useState<HistoryEntryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      expensesService.getById(Number(id)),
      expensesService.getHistory(Number(id)),
    ])
      .then(([expRes, histRes]) => {
        setExpense(expRes.data.data);
        setHistory(histRes.data.data);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async () => {
    if (!expense) return;
    setSubmitting(true);
    try {
      const res = await expensesService.submit(expense.id);
      setExpense(res.data.data);
      dispatch(upsertExpense(res.data.data));
      // Refresh history
      expensesService.getHistory(expense.id).then((r) => setHistory(r.data.data)).catch(() => {});
      enqueueSnackbar('Expense submitted for approval', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(extractErrorMessage(err), { variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading expense…" fullHeight />;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!expense) return null;

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate(-1)}
            size="small"
            color="inherit"
          >
            Back
          </Button>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Expense #{expense.id}
          </Typography>
          <StatusBadge status={expense.status} size="medium" />
        </Box>

        <Box sx={{ display: 'flex', gap: 1 }}>
          {expense.status === 'DRAFT' && (
            <>
              <Button
                variant="outlined"
                startIcon={<EditIcon />}
                onClick={() => navigate(`/expenses/${expense.id}/edit`)}
              >
                Edit
              </Button>
              <Button
                variant="contained"
                startIcon={<SendIcon />}
                onClick={handleSubmit}
                disabled={submitting}
              >
                Submit for Approval
              </Button>
            </>
          )}
        </Box>
      </Box>

      <Grid container spacing={2}>
        {/* Detail card */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
            <CardHeader
              title="Expense Details"
              slotProps={{ title: { variant: 'subtitle1', sx: { fontWeight: 600 } } }}
            />
            <CardContent>
              <Grid container spacing={1.5} rowSpacing={1.5}>
                <DetailRow label="Title">
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                    {expense.title}
                  </Typography>
                </DetailRow>

                <Grid size={{ xs: 12 }}><Divider /></Grid>

                <DetailRow label="Amount">
                  <Typography variant="body1" sx={{ fontWeight: 700, color: 'primary.main' }}>
                    {formatCurrency(expense.amount)}
                  </Typography>
                </DetailRow>

                <DetailRow label="Expense Date">
                  <Typography variant="body2">{formatDate(expense.expenseDate)}</Typography>
                </DetailRow>

                <Grid size={{ xs: 12 }}><Divider /></Grid>

                <DetailRow label="Department">
                  <Chip label={expense.department} size="small" variant="outlined" />
                </DetailRow>

                <DetailRow label="Category">
                  <Chip label={expense.category} size="small" variant="outlined" />
                </DetailRow>

                <DetailRow label="Priority">
                  <PriorityBadge priority={expense.priority} />
                </DetailRow>

                <Grid size={{ xs: 12 }}><Divider /></Grid>

                <DetailRow label="Submitted by">
                  <Typography variant="body2">{expense.employee?.name ?? '—'}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {expense.employee?.email ?? ''}
                  </Typography>
                </DetailRow>

                <DetailRow label="Created">
                  <Typography variant="body2">{formatDateTime(expense.createdAt)}</Typography>
                </DetailRow>

                <DetailRow label="Last updated">
                  <Typography variant="body2">{formatDateTime(expense.updatedAt)}</Typography>
                </DetailRow>

                {expense.description && (
                  <>
                    <Grid size={{ xs: 12 }}><Divider /></Grid>
                    <Grid size={{ xs: 12 }}>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                        DESCRIPTION
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {expense.description}
                      </Typography>
                    </Grid>
                  </>
                )}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Timeline */}
        <Grid size={{ xs: 12, md: 5 }}>
          <WorkflowTimeline history={history} />
        </Grid>
      </Grid>
    </Box>
  );
}
