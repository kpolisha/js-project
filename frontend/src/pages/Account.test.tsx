import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { jsonResponse } from '../test-utils';

window.scrollTo = () => {};

it('posts one restaurant rating from order history and displays the saved review', async () => {
  localStorage.setItem('na-obed.auth.token', 'jwt');
  let body: unknown;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    switch (String(input)) {
      case '/api/auth/me': return jsonResponse({ id: '1', role: 'client', email: 'client@example.com' });
      case '/api/orders': return jsonResponse([{
        id: '12', orderNumber: '12', status: 'delivered', restaurantId: '5', total: 400, createdAt: '2026-01-01',
      }]);
      case '/api/reviews':
        body = JSON.parse(String(init?.body));
        return jsonResponse({ id: '3', orderId: '12', rating: 4, comment: 'Хорошо', createdAt: '2026-01-02' });
      default: return jsonResponse([]);
    }
  }));
  render(<MemoryRouter initialEntries={['/account/orders']}><App /></MemoryRouter>);
  fireEvent.click(await screen.findByText('Оценить ресторан'));
  fireEvent.click(screen.getByLabelText('4 ★'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Хорошо ' } });
  fireEvent.click(screen.getByText('Отправить отзыв'));
  expect(await screen.findByText('Хорошо')).toBeTruthy();
  expect(body).toEqual({ orderId: '12', rating: 4, comment: 'Хорошо' });
  expect(screen.queryByText('Оценить ресторан')).toBeNull();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('Auth and role protection', () => {
  it('logs in and opens account', async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === '/api/dishes') return jsonResponse([]);
        if (url === '/api/auth/login' && init?.method === 'POST') {
          const body = JSON.parse(String(init.body)) as {
            email: string;
            password: string;
          };
          expect(body).toEqual({
            email: 'client@example.com',
            password: 'secret1',
          });
          return jsonResponse({
            accessToken: 'jwt',
            tokenType: 'Bearer',
            user: { id: '1', email: 'client@example.com', role: 'client' },
          });
        }
        return jsonResponse({ message: 'Not found' }, 404);
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'client@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Пароль'), {
      target: { value: 'secret1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }));

    expect(await screen.findByText('Личный кабинет')).toBeTruthy();
    expect(screen.getByText('client@example.com')).toBeTruthy();
    expect(localStorage.getItem('na-obed.auth.token')).toBe('jwt');
  });

  it('redirects guest from admin to login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input) === '/api/dishes'
          ? jsonResponse([])
          : jsonResponse({ message: 'Not found' }, 404),
      ),
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Вход в аккаунт' }),
    ).toBeTruthy();
  });

  it('blocks client from admin section', async () => {
    localStorage.setItem('na-obed.auth.token', 'jwt');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/auth/me') {
          return jsonResponse({
            id: '1',
            email: 'client@example.com',
            role: 'client',
          });
        }
        if (url === '/api/dishes') return jsonResponse([]);
        return jsonResponse({ message: 'Not found' }, 404);
      }),
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Недостаточно прав')).toBeTruthy();
  });
});
