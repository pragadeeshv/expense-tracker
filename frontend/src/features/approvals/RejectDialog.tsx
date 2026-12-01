import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { formatCurrency } from '../../utils/format';
import type { ExpenseDTO } from '../../types/expense.types';

interface RejectDialogProps {
  expense: ExpenseDTO | null;
  onClose: () => void;
  onConfirm: (comments: string) => Promise<void>;
}

export default function RejectDialog({ expense, onClose, onConfirm }: RejectDialogProps) {
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    if (!comments.trim()) {
      setError('A reason is required when rejecting an expense.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await onConfirm(comments);
      setComments('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={expense !== null} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Reject Expense</DialogTitle>
      <DialogContent>
        {expense && (
          <Typography variant="body2" sx={{ mb: 2 }}>
            Reject <strong>{expense.title}</strong> ({formatCurrency(expense.amount)})?
          </Typography>
        )}
        <TextField
          label="Reason for rejection *"
          multiline
          rows={3}
          fullWidth
          value={comments}
          onChange={(e) => { setComments(e.target.value); setError(''); }}
          error={!!error}
          helperText={error}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleConfirm}
          disabled={loading}
        >
          {loading ? 'Rejecting…' : 'Reject'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
