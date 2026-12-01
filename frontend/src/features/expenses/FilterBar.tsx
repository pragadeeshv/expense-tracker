import {
  Box,
  TextField,
  MenuItem,
  Button,
  InputAdornment,
  Grid,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import type { ExpensesFilter } from './expensesSlice';
import { DEPARTMENTS } from '../../constants/departments';
import { CATEGORIES } from '../../constants/categories';
import { EXPENSE_STATUSES, STATUS_LABELS } from '../../constants/statuses';
import type { ExpensePriority } from '../../types/expense.types';

const PRIORITIES: ExpensePriority[] = ['LOW', 'MEDIUM', 'HIGH'];

interface FilterBarProps {
  filter: ExpensesFilter;
  onChange: (partial: Partial<ExpensesFilter>) => void;
  onReset: () => void;
}

export default function FilterBar({ filter, onChange, onReset }: FilterBarProps) {
  const hasActiveFilters =
    filter.search ||
    filter.status ||
    filter.department ||
    filter.category ||
    filter.priority ||
    filter.startDate ||
    filter.endDate;

  return (
    <Box sx={{ mb: 2 }}>
      <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
        {/* Search */}
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Search expenses…"
            value={filter.search}
            onChange={(e) => onChange({ search: e.target.value })}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
        </Grid>

        {/* Status */}
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            select
            size="small"
            fullWidth
            label="Status"
            value={filter.status}
            onChange={(e) => onChange({ status: e.target.value })}
          >
            <MenuItem value="">All</MenuItem>
            {EXPENSE_STATUSES.map((s) => (
              <MenuItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        {/* Department */}
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            select
            size="small"
            fullWidth
            label="Department"
            value={filter.department}
            onChange={(e) => onChange({ department: e.target.value })}
          >
            <MenuItem value="">All</MenuItem>
            {DEPARTMENTS.map((d) => (
              <MenuItem key={d} value={d}>
                {d}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        {/* Category */}
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            select
            size="small"
            fullWidth
            label="Category"
            value={filter.category}
            onChange={(e) => onChange({ category: e.target.value })}
          >
            <MenuItem value="">All</MenuItem>
            {CATEGORIES.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        {/* Priority */}
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            select
            size="small"
            fullWidth
            label="Priority"
            value={filter.priority}
            onChange={(e) => onChange({ priority: e.target.value })}
          >
            <MenuItem value="">All</MenuItem>
            {PRIORITIES.map((p) => (
              <MenuItem key={p} value={p}>
                {p}
              </MenuItem>
            ))}
          </TextField>
        </Grid>

        {/* Expense date range */}
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            type="date"
            size="small"
            fullWidth
            label="From"
            value={filter.startDate}
            onChange={(e) => onChange({ startDate: e.target.value })}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: filter.endDate || undefined } }}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3, md: 2 }}>
          <TextField
            type="date"
            size="small"
            fullWidth
            label="To"
            value={filter.endDate}
            onChange={(e) => onChange({ endDate: e.target.value })}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: filter.startDate || undefined } }}
          />
        </Grid>

        {/* Clear */}
        {hasActiveFilters && (
          <Grid size={{ xs: 12, sm: 'auto' }}>
            <Button
              size="small"
              startIcon={<ClearIcon />}
              onClick={onReset}
              color="secondary"
            >
              Clear
            </Button>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}
