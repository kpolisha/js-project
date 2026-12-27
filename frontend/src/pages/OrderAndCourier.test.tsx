import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CartPage, Checkout } from './Order';
import { Courier } from './Courier';
import type { Cart } from '../cart';

const sampleCart: Cart = {
  quantities: { '1': 2 },
  change: vi.fn(),
  clear: vi.fn(),
  items: [
    {
      dish: {
        id: '1',
        slug: 'burger',
        title: 'Бургер',
        description: 'Сочный бургер',
        category: 'Бургеры',
        price: 300,
      } as never,
      quantity: 2,
    },
  ],
  count: 2,
  estimatedSubtotal: 600,
};

beforeEach(() => {
  window.scrollTo = () => {};
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
});

describe('Order pages', () => {
  it('renders empty cart state', () => {
    const emptyCart: Cart = {
      quantities: {},
      change: vi.fn(),
      clear: vi.fn(),
      items: [],
      count: 0,
      estimatedSubtotal: 0,
    };
    render(<MemoryRouter><CartPage cart={emptyCart} /></MemoryRouter>);
    expect(screen.getByText('Корзина пока пуста')).toBeTruthy();
  });

  it('renders cart subtotal and removes item', () => {
    render(<MemoryRouter><CartPage cart={sampleCart} /></MemoryRouter>);
    expect(screen.getAllByText('600 ₽')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /Удалить — Бургер/i }));
    expect(sampleCart.change).toHaveBeenCalledWith('1', -2);
  });

  it('switches payment method in checkout', () => {
    render(<MemoryRouter><Checkout cart={sampleCart} /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText(/Наличными курьеру/i));
    expect(screen.getByRole('button', { name: 'Подтвердить заказ' })).toBeTruthy();
  });
});

describe('Courier page', () => {
  it('advances demo order from accepted to delivering and confirms delivery', () => {
    render(<MemoryRouter><Courier /></MemoryRouter>);
    fireEvent.click(screen.getAllByRole('button', { name: 'Взять заказ' })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Завершить доставку' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Да, доставлен' }));
    expect(screen.getByRole('status').textContent).toContain('доставлен');
  });
});