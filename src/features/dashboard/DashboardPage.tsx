import { useEffect, useState } from 'react';
import { Box, Grid, Typography, Alert } from '@mui/material';
import { dashboardService } from './dashboardService';
import StatsCards from './StatsCards';
import StatusChart from './StatusChart';
import DepartmentChart from './DepartmentChart';
import RecentActivity from './RecentActivity';
import LoadingSpinner from '../../components/feedback/LoadingSpinner';
import { extractErrorMessage } from '../../utils/errors';
import type { DashboardStats } from '../../types/dashboard.types';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    dashboardService
      .getStats()
      .then((res) => {
        setStats(res.data.data);
      })
      .catch((err) => {
        setError(extractErrorMessage(err));
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading) return <LoadingSpinner message="Loading dashboard…" fullHeight />;

  if (error) return <Alert severity="error">{error}</Alert>;

  if (!stats) return null;

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>
        Dashboard
      </Typography>

      {/* Stats cards row */}
      <StatsCards stats={stats} />

      {/* Charts row */}
      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <StatusChart stats={stats} />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <DepartmentChart stats={stats} />
        </Grid>
      </Grid>

      {/* Recent activity table */}
      <Box sx={{ mt: 2 }}>
        <RecentActivity stats={stats} />
      </Box>
    </Box>
  );
}
