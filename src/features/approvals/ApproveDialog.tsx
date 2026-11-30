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

interface ApproveDialogProps {
  expense: ExpenseDTO | null;
  onClose: () => void;
  onConfirm: (comments: string) => Promise<void>;
}

export default function ApproveDialog({ expense, onClose, onConfirm }: ApproveDialogProps) {
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConfirm = async () => {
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
      <DialogTitle>Approve Expense</DialogTitle>
      <DialogContent>
        {expense && (
          <Typography variant="body2" sx={{ mb: 2 }}>
            Approve <strong>{expense.title}</strong> for{' '}
            <strong>{formatCurrency(expense.amount)}</strong>?
          </Typography>
        )}
        <TextField
          label="Comments (optional)"
          multiline
          rows={3}
          fullWidth
          value={comments}
          onChange={(e) => setComments(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="success"
          onClick={handleConfirm}
          disabled={loading}
        >
          {loading ? 'Approving…' : 'Approve'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
