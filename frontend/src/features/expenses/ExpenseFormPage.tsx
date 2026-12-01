import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Grid,
  MenuItem,
  TextField,
  Typography,
  Alert,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useSnackbar } from 'notistack';
import { expensesService } from './expensesService';
import { upsertExpense } from './expensesSlice';
import { useAppDispatch } from '../../stores/hooks';
import { DEPARTMENTS } from '../../constants/departments';
import { CATEGORIES } from '../../constants/categories';
import { extractErrorMessage } from '../../utils/errors';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';
import type { ExpenseDTO } from '../../types/expense.types';

const expenseSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Max 200 characters'),
  department: z.string().min(1, 'Department is required'),
  category: z.string().min(1, 'Category is required'),
  amount: z
    .string()
    .min(1, 'Amount is required')
    .refine((v) => !isNaN(Number(v)) && Number(v) > 0, 'Amount must be a positive number'),
  expenseDate: z.string().min(1, 'Date is required'),
  description: z.string().max(1000, 'Max 1000 characters').optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
});

type ExpenseFormValues = z.infer<typeof expenseSchema>;

function toFormValues(expense: ExpenseDTO): ExpenseFormValues {
  return {
    title: expense.title,
    department: expense.department,
    category: expense.category,
    amount: String(expense.amount),
    expenseDate: expense.expenseDate.slice(0, 10), // ISO date to yyyy-MM-dd
    description: expense.description ?? '',
    priority: expense.priority,
  };
}

export default function ExpenseFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = id !== undefined;
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { enqueueSnackbar } = useSnackbar();

  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      title: '',
      department: '',
      category: '',
      amount: '',
      expenseDate: new Date().toISOString().slice(0, 10),
      description: '',
      priority: 'MEDIUM',
    },
  });

  // Load existing expense for edit mode
  useEffect(() => {
    if (!isEdit || !id) return;
    setLoading(true);
    expensesService
      .getById(Number(id))
      .then((res) => {
        reset(toFormValues(res.data.data));
      })
      .catch((err) => {
        setLoadError(extractErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }, [id, isEdit, reset]);

  const onSubmit = async (values: ExpenseFormValues) => {
    setSubmitError(null);
    const payload = {
      ...values,
      amount: Number(values.amount),
    };
    try {
      if (isEdit && id) {
        const res = await expensesService.update(Number(id), payload);
        dispatch(upsertExpense(res.data.data));
        enqueueSnackbar('Expense updated successfully', { variant: 'success' });
        navigate(`/expenses/${id}`);
      } else {
        const res = await expensesService.create(payload);
        dispatch(upsertExpense(res.data.data));
        enqueueSnackbar('Expense created successfully', { variant: 'success' });
        navigate(`/expenses/${res.data.data.id}`);
      }
    } catch (err) {
      setSubmitError(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner message="Loading expense…" fullHeight />;

  if (loadError) return <Alert severity="error">{loadError}</Alert>;

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate(-1)}
          size="small"
          color="inherit"
        >
          Back
        </Button>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          {isEdit ? 'Edit Expense' : 'New Expense'}
        </Typography>
      </Box>

      <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', maxWidth: 760 }}>
        <CardHeader
          title={isEdit ? 'Edit Expense Details' : 'Fill in the expense details'}
          slotProps={{ title: { variant: 'subtitle1', sx: { fontWeight: 600 } } }}
        />
        <CardContent>
          {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}

          <Box component="form" noValidate onSubmit={handleSubmit(onSubmit)}>
            <Grid container spacing={2}>
              {/* Title — full width */}
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="title"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Title"
                      fullWidth
                      required
                      error={!!errors.title}
                      helperText={errors.title?.message}
                    />
                  )}
                />
              </Grid>

              {/* Department */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="department"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      label="Department"
                      fullWidth
                      required
                      error={!!errors.department}
                      helperText={errors.department?.message}
                    >
                      {DEPARTMENTS.map((d) => (
                        <MenuItem key={d} value={d}>
                          {d}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>

              {/* Category */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="category"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      label="Category"
                      fullWidth
                      required
                      error={!!errors.category}
                      helperText={errors.category?.message}
                    >
                      {CATEGORIES.map((c) => (
                        <MenuItem key={c} value={c}>
                          {c}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>

              {/* Amount */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="amount"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Amount (₹)"
                      type="number"
                      fullWidth
                      required
                      slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
                      error={!!errors.amount}
                      helperText={errors.amount?.message}
                    />
                  )}
                />
              </Grid>

              {/* Expense Date */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="expenseDate"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Expense Date"
                      type="date"
                      fullWidth
                      required
                      slotProps={{ inputLabel: { shrink: true } }}
                      error={!!errors.expenseDate}
                      helperText={errors.expenseDate?.message}
                    />
                  )}
                />
              </Grid>

              {/* Priority */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="priority"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      select
                      label="Priority"
                      fullWidth
                      error={!!errors.priority}
                      helperText={errors.priority?.message}
                    >
                      <MenuItem value="LOW">Low</MenuItem>
                      <MenuItem value="MEDIUM">Medium</MenuItem>
                      <MenuItem value="HIGH">High</MenuItem>
                    </TextField>
                  )}
                />
              </Grid>

              {/* Description — full width */}
              <Grid size={{ xs: 12 }}>
                <Controller
                  name="description"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Description"
                      fullWidth
                      multiline
                      rows={3}
                      error={!!errors.description}
                      helperText={errors.description?.message ?? 'Optional — up to 1000 characters'}
                    />
                  )}
                />
              </Grid>

              {/* Actions */}
              <Grid size={{ xs: 12 }}>
                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                  <Button onClick={() => navigate(-1)} disabled={isSubmitting}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={isSubmitting}
                    startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : undefined}
                  >
                    {isSubmitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Expense'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
