import { Chip } from '@mui/material';
import type { ChipProps } from '@mui/material';
import type { ExpensePriority } from '../../types/expense.types';

const PRIORITY_COLOURS: Record<ExpensePriority, { bg: string; text: string }> = {
  LOW: { bg: '#e8f5e9', text: '#2e7d32' },
  MEDIUM: { bg: '#fff8e1', text: '#f57f17' },
  HIGH: { bg: '#fce4ec', text: '#c62828' },
};

interface PriorityBadgeProps {
  priority: ExpensePriority;
  size?: ChipProps['size'];
}

export default function PriorityBadge({ priority, size = 'small' }: PriorityBadgeProps) {
  const { bg, text } = PRIORITY_COLOURS[priority];
  return (
    <Chip
      label={priority}
      size={size}
      sx={{ bgcolor: bg, color: text, fontWeight: 600, fontSize: size === 'small' ? 11 : 12 }}
    />
  );
}
