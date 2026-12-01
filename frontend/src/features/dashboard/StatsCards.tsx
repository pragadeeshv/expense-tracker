import { Grid, Card, CardContent, Typography, Box } from '@mui/material';
import ReceiptIcon from '@mui/icons-material/Receipt';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { formatCurrency } from '../../utils/format';
import type { DashboardStats } from '../../types/dashboard.types';

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  colour: string;
}

function StatCard({ title, value, icon, colour }: StatCardProps) {
  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2.5 }}>
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: 2,
            bgcolor: colour,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
            {title}
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.25 }}>
            {value}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

interface StatsCardsProps {
  stats: DashboardStats;
}

export default function StatsCards({ stats }: StatsCardsProps) {
  const cards: StatCardProps[] = [
    {
      title: 'Total Expenses',
      value: String(stats.totalExpenses),
      icon: <ReceiptIcon />,
      colour: '#1976d2',
    },
    {
      title: 'Total Amount',
      value: formatCurrency(stats.totalAmount),
      icon: <AttachMoneyIcon />,
      colour: '#388e3c',
    },
    {
      title: 'Pending Approvals',
      value: String(stats.pendingApprovals),
      icon: <HourglassEmptyIcon />,
      colour: '#f57c00',
    },
    {
      title: 'Completed',
      value: String(stats.byStatus['COMPLETED'] ?? 0),
      icon: <CheckCircleIcon />,
      colour: '#0288d1',
    },
  ];

  return (
    <Grid container spacing={2}>
      {cards.map((card) => (
        <Grid key={card.title} size={{ xs: 12, sm: 6, lg: 3 }}>
          <StatCard {...card} />
        </Grid>
      ))}
    </Grid>
  );
}
