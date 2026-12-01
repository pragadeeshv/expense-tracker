import { render } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { theme } from '../../theme/theme';
import StatusBadge from './StatusBadge';

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

describe('StatusBadge', () => {
  it('renders human-readable label for COMPLETED', () => {
    const { getByText } = renderWithTheme(<StatusBadge status="COMPLETED" />);
    expect(getByText(/completed/i)).toBeInTheDocument();
  });

  it('renders label for DRAFT', () => {
    const { getByText } = renderWithTheme(<StatusBadge status="DRAFT" />);
    expect(getByText(/draft/i)).toBeInTheDocument();
  });
});