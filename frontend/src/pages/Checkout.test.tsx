import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { jsonResponse } from '../test-utils';

window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('Checkout', () => {
  it('requests quote, creates order and clears cart', async () => {
    localStorage.setItem('na-obed.auth.token', 'jwt');
    localStorage.setItem('na-obed.cart.v1', JSON.stringify({ '5': 1 }));

    const dish = {
      id: '5',
      title: 'Пепперони',
      description: 'Пепперони, моцарелла',
      category: 'Основное',
      price: 590,
      stock: 10,
      isActive: true,
      isAvailable: true,
      restaurantId: '1',
      restaurantName: 'На обед',
    };

    const quote = {
      subtotal: 590,
      discount: 0,
      deliveryFee: 199,
      total: 789,
    };

    const order = {
      id: '10',
      orderNumber: 'ORD-1',
      status: 'paid',
      total: 789,
      restaurantId: '1',
      createdAt: new Date().toISOString(),
    };

    let createBody: unknown = null;
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        if (url === '/api/auth/me') {
          return jsonResponse({
            id: '1',
            email: 'client@example.com',
            role: 'client',
          });
        }
        if (url === '/api/dishes') return jsonResponse([dish]);
        if (url === '/api/orders/quote' && method === 'POST') {
          return jsonResponse(quote);
        }
        if (url === '/api/orders' && method === 'POST') {
          createBody = JSON.parse(String(init?.body));
          return jsonResponse(order);
        }
        return jsonResponse({ message: 'Not found' }, 404);
      },
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <App />
      </MemoryRouter>,
    );

    const address = await screen.findByLabelText('Адрес доставки');
    fireEvent.change(address, {
      target: { value: 'ул. Ленина, 10, кв. 8' },
    });

    await waitFor(() => {
      const button = screen.getByRole('button', { name: /оплатить/i });
      expect((button as HTMLButtonElement).disabled).toBe(false);
    });
    expect(screen.getByText('789 ₽')).toBeTruthy();
    expect(screen.getByText('199 ₽')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /оплатить/i }));

    expect(await screen.findByText('Заказ оформлен')).toBeTruthy();
    expect(screen.getByText(/ORD-1/)).toBeTruthy();
    expect(createBody).toEqual({
      items: [{ dishId: '5', quantity: 1 }],
      address: 'ул. Ленина, 10, кв. 8',
      payment: 'card',
    });
    await waitFor(() => {
      expect(
        JSON.parse(localStorage.getItem('na-obed.cart.v1') ?? '{}'),
      ).toEqual({});
    });
  });
});
