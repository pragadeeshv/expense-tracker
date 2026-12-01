import { Card, CardContent, CardHeader } from '@mui/material';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { STATUS_COLOURS } from '../../theme/statusColours';
import type { DashboardStats } from '../../types/dashboard.types';
import type { ExpenseStatus } from '../../types/expense.types';

interface StatusChartProps {
  stats: DashboardStats;
}

export default function StatusChart({ stats }: StatusChartProps) {
  const data = (Object.entries(stats.byStatus) as [ExpenseStatus, number][])
    .filter(([, count]) => count > 0)
    .map(([status, count]) => ({
      name: STATUS_COLOURS[status].label,
      value: count,
      fill: STATUS_COLOURS[status].background,
    }));

  if (data.length === 0) return null;

  return (
    <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider', height: '100%' }}>
      <CardHeader title="Expenses by Status" slotProps={{ title: { variant: 'subtitle1', sx: { fontWeight: 600 } } }} />
      <CardContent sx={{ pt: 0, pb: 2 }}>
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              outerRadius={90}
              dataKey="value"
              label={false}
              labelLine={false}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => [value, 'Count']} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
