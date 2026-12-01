import { screen } from '@testing-library/react';
import Sidebar, { activeNavPath } from './Sidebar';
import { renderWithProviders, signedInAs } from '../tests/test-utils';
import { admin } from '../tests/fixtures';

const paths = ['/dashboard', '/expenses', '/expenses/new', '/admin/approvals', '/admin/users'];

describe('activeNavPath', () => {
  it.each([
    ['/dashboard', '/dashboard'],
    ['/expenses', '/expenses'],
    ['/expenses/new', '/expenses/new'], // not also /expenses
    ['/expenses/42', '/expenses'],
    ['/expenses/42/edit', '/expenses'],
    ['/admin/approvals', '/admin/approvals'],
    ['/expensesreport', undefined], // prefix of a word is not a match
    ['/unknown', undefined],
  ])('%s → %s', (pathname, expected) => {
    expect(activeNavPath(pathname, paths)).toBe(expected);
  });
});

describe('Sidebar', () => {
  const selectedLabels = () =>
    Array.from(document.querySelectorAll('.Mui-selected')).map((el) => el.textContent);

  it('highlights only "New Expense" on the new-expense page', () => {
    renderWithProviders(<Sidebar mobileOpen={false} onClose={() => {}} />, {
      route: '/expenses/new',
      preloadedState: { auth: signedInAs(admin) },
    });

    // The sidebar renders twice (mobile + desktop drawers); each must agree
    expect(new Set(selectedLabels())).toEqual(new Set(['New Expense']));
    expect(screen.getAllByText('Expenses').length).toBeGreaterThan(0);
  });

  it('highlights "Expenses" on an expense detail page', () => {
    renderWithProviders(<Sidebar mobileOpen={false} onClose={() => {}} />, {
      route: '/expenses/42',
      preloadedState: { auth: signedInAs(admin) },
    });

    expect(new Set(selectedLabels())).toEqual(new Set(['Expenses']));
  });
});
