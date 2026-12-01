import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  Avatar,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { formatDateTime } from '../../utils/format';
import type { HistoryEntryDTO } from '../../types/history.types';

function stepIcon(action: string) {
  if (action.includes('APPROVED') || action.includes('COMPLETED')) {
    return <CheckCircleIcon sx={{ color: '#2e7d32' }} />;
  }
  if (action.includes('REJECTED') || action.includes('FAILED')) {
    return <CancelIcon sx={{ color: '#c62828' }} />;
  }
  if (action.includes('PROCESSING') || action.includes('SUBMITTED')) {
    return <AutorenewIcon sx={{ color: '#1976d2' }} />;
  }
  return <HourglassEmptyIcon sx={{ color: '#f57c00' }} />;
}

interface WorkflowTimelineProps {
  history: HistoryEntryDTO[];
}

export default function WorkflowTimeline({ history }: WorkflowTimelineProps) {
  if (history.length === 0) return null;

  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardHeader
        title="Workflow History"
        slotProps={{ title: { variant: 'subtitle1', sx: { fontWeight: 600 } } }}
      />
      <CardContent sx={{ pt: 0 }}>
        {history.map((entry, idx) => (
          <Box
            key={entry.id}
            sx={{ display: 'flex', gap: 2, pb: idx < history.length - 1 ? 2 : 0 }}
          >
            {/* Icon + connecting line */}
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'transparent' }}>
                {stepIcon(entry.action)}
              </Avatar>
              {idx < history.length - 1 && (
                <Box sx={{ width: 2, flexGrow: 1, bgcolor: 'divider', mt: 0.5 }} />
              )}
            </Box>

            {/* Content */}
            <Box sx={{ pt: 0.5, pb: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {entry.action}
              </Typography>
              {entry.fromStatus && entry.toStatus && (
                <Typography variant="caption" color="text.secondary">
                  {entry.fromStatus} → {entry.toStatus}
                </Typography>
              )}
              {entry.comments && (
                <Typography variant="body2" sx={{ mt: 0.5, fontStyle: 'italic' }}>
                  &ldquo;{entry.comments}&rdquo;
                </Typography>
              )}
              <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.25 }}>
                {entry.performer?.name ?? entry.performedBy} · {formatDateTime(entry.createdAt)}
              </Typography>
            </Box>
          </Box>
        ))}
      </CardContent>
    </Card>
  );
}
