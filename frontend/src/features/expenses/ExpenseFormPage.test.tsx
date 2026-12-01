import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import ExpenseFormPage from './ExpenseFormPage';
import { expensesService } from './expensesService';
import { renderWithProviders, signedInAs } from '../../tests/test-utils';
import { apiError, employee, makeExpense, ok } from '../../tests/fixtures';

jest.mock('./expensesService');
const mocked = jest.mocked(expensesService);

const detailRoute = [{ path: '/expenses/:id', element: <p>Detail page</p> }];

function renderCreate() {
  return renderWithProviders(<ExpenseFormPage />, {
    route: '/expenses/new',
    path: '/expenses/new',
    preloadedState: { auth: signedInAs(employee) },
    extraRoutes: detailRoute,
  });
}

async function choose(user: UserEvent, label: RegExp, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: option }));
}

async function fillValidForm(user: UserEvent, amount = '12500') {
  await user.type(screen.getByLabelText(/title/i), 'Client Meeting Travel');
  await choose(user, /department/i, 'Sales');
  await choose(user, /category/i, 'Travel');
  await user.type(screen.getByLabelText(/amount/i), amount);
}

describe('ExpenseFormPage — create', () => {
  it('shows required-field errors and does not call the API', async () => {
    const { user } = renderCreate();

    await user.click(screen.getByRole('button', { name: /create expense/i }));

    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Department is required')).toBeInTheDocument();
    expect(screen.getByText('Category is required')).toBeInTheDocument();
    expect(screen.getByText('Amount is required')).toBeInTheDocument();
    expect(mocked.create).not.toHaveBeenCalled();
  });

  it.each(['0', '-50'])('rejects a non-positive amount (%s)', async (amount) => {
    const { user } = renderCreate();

    await fillValidForm(user, amount);
    await user.click(screen.getByRole('button', { name: /create expense/i }));

    expect(await screen.findByText('Amount must be a positive number')).toBeInTheDocument();
    expect(mocked.create).not.toHaveBeenCalled();
  });

  it('creates the expense through the API and opens its detail page', async () => {
    mocked.create.mockResolvedValue(ok(makeExpense({ id: 555 })) as never);
    const { user, store } = renderCreate();

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: /create expense/i }));

    expect(await screen.findByText('Detail page')).toBeInTheDocument();
    expect(mocked.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Client Meeting Travel',
        department: 'Sales',
        category: 'Travel',
        amount: 12500, // sent as a number, not the input's string
        priority: 'MEDIUM',
      }),
    );
    expect(store.getState().expenses.items[0].id).toBe(555);
  });

  it('shows the API error message when the save fails', async () => {
    mocked.create.mockRejectedValue(apiError(400, 'Validation failed', 'BAD_REQUEST'));
    const { user } = renderCreate();

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: /create expense/i }));

    expect(await screen.findByText('Validation failed')).toBeInTheDocument();
    expect(screen.queryByText('Detail page')).not.toBeInTheDocument();
  });
});

describe('ExpenseFormPage — edit', () => {
  function renderEdit() {
    return renderWithProviders(<ExpenseFormPage />, {
      route: '/expenses/101/edit',
      path: '/expenses/:id/edit',
      preloadedState: { auth: signedInAs(employee) },
      extraRoutes: detailRoute,
    });
  }

  it('loads the expense, saves changes with PATCH and returns to the detail page', async () => {
    mocked.getById.mockResolvedValue(ok(makeExpense()) as never);
    mocked.update.mockResolvedValue(ok(makeExpense({ title: 'Updated title' })) as never);
    const { user } = renderEdit();

    const title = await screen.findByDisplayValue('Client Meeting Travel');
    await user.clear(title);
    await user.type(title, 'Updated title');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText('Detail page')).toBeInTheDocument();
    expect(mocked.update).toHaveBeenCalledWith(101, expect.objectContaining({ title: 'Updated title', amount: 12500 }));
  });

  it('shows an error when the expense cannot be loaded', async () => {
    mocked.getById.mockRejectedValue(apiError(404, 'Expense not found', 'NOT_FOUND'));
    renderEdit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Expense not found');
  });
});
