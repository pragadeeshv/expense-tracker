import { Card, CardContent, CardHeader } from '@mui/material';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { formatCurrency } from '../../utils/format';
import type { DashboardStats } from '../../types/dashboard.types';

interface DepartmentChartProps {
  stats: DashboardStats;
}

export default function DepartmentChart({ stats }: DepartmentChartProps) {
  const data = Object.entries(stats.byDepartment)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([dept, amount]) => ({ dept, amount }));

  if (data.length === 0) return null;

  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', height: '100%' }}>
      <CardHeader
        title="Spending by Department"
        slotProps={{ title: { variant: 'subtitle1', sx: { fontWeight: 600 } } }}
      />
      <CardContent sx={{ pt: 0, pb: 2 }}>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="dept"
              tick={{ fontSize: 11 }}
              angle={-35}
              textAnchor="end"
              interval={0}
            />
            <YAxis tickFormatter={(v) => formatCurrency(Number(v))} tick={{ fontSize: 11 }} />
            <Tooltip formatter={(value) => [formatCurrency(Number(value)), 'Amount']} />
            <Bar dataKey="amount" fill="#1976d2" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
