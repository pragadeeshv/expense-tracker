import { Chip } from '@mui/material';
import type { ChipProps } from '@mui/material';
import { STATUS_COLOURS } from '../../theme/statusColours';
import type { ExpenseStatus } from '../../types/expense.types';

interface StatusBadgeProps {
  status: ExpenseStatus;
  size?: ChipProps['size'];
}

export default function StatusBadge({ status, size = 'small' }: StatusBadgeProps) {
  const colours = STATUS_COLOURS[status];
  return (
    <Chip
      label={colours.label}
      size={size}
      sx={{
        bgcolor: colours.background,
        color: colours.text,
        fontWeight: 600,
        fontSize: size === 'small' ? 11 : 12,
      }}
    />
  );
}
