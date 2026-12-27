import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { jsonResponse } from '../test-utils';

window.scrollTo = () => {};

const mockDishes = [
  {
    id: '1',
    title: 'Классический бургер',
    description: 'Говядина, чеддер, овощи',
    category: 'Основное',
    price: 390,
    stock: 10,
    isActive: true,
    isAvailable: true,
    restaurantId: '1',
    restaurantName: 'На обед',
  },
  {
    id: '2',
    title: 'Пепперони',
    description: 'Пепперони, моцарелла',
    category: 'Основное',
    price: 590,
    stock: 10,
    isActive: true,
    isAvailable: true,
    restaurantId: '1',
    restaurantName: 'На обед',
  },
  {
    id: '3',
    title: 'Цезарь с курицей',
    description: 'Курица, салат, пармезан',
    category: 'Основное',
    price: 340,
    stock: 10,
    isActive: true,
    isAvailable: true,
    restaurantId: '1',
    restaurantName: 'На обед',
  },
  {
    id: '4',
    title: 'Картофель фри',
    description: 'Хрустящий картофель',
    category: 'Основное',
    price: 160,
    stock: 10,
    isActive: true,
    isAvailable: true,
    restaurantId: '1',
    restaurantName: 'На обед',
  },
  {
    id: '5',
    title: 'Лимонад с мятой',
    description: 'Лимон, мята, лёд',
    category: 'Основное',
    price: 180,
    stock: 10,
    isActive: true,
    isAvailable: true,
    restaurantId: '1',
    restaurantName: 'На обед',
  },
  {
    id: '6',
    title: 'Чизкейк',
    description: 'Сливочный сыр, клубника',
    category: 'Основное',
    price: 260,
    stock: 10,
    isActive: true,
    isAvailable: true,
    restaurantId: '1',
    restaurantName: 'На обед',
  },
];

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/dishes' || url.startsWith('/api/dishes?')) {
        return jsonResponse(mockDishes);
      }
      return jsonResponse({ message: 'Not found' }, 404);
    }),
  );
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('Menu and cart flow', () => {
  it('filters by restaurant and shows its rating and reviews', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/restaurants') return jsonResponse([
        { id: '1', name: 'На обед', isActive: true, ratingAvg: 4.5, ratingCount: 2 },
      ]);
      if (String(input) === '/api/restaurants/1/reviews') return jsonResponse([
        { id: '7', rating: 5, comment: 'Вкусно!', createdAt: '2026-01-01' },
      ]);
      return jsonResponse([mockDishes[0], { ...mockDishes[1], restaurantId: '2' }]);
    }));
    render(<MemoryRouter><App /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /На обед.*4,5/ }));
    expect(await screen.findAllByRole('article')).toHaveLength(1);
    fireEvent.click(screen.getByText('Отзывы'));
    expect(await screen.findByText('Вкусно!')).toBeTruthy();
    fireEvent.click(screen.getByText('Все рестораны'));
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('limits additional portions by stock across menu, dish and cart', async () => {
    localStorage.setItem('na-obed.cart.v1', JSON.stringify({ '1': 9 }));
    render(<MemoryRouter><App /></MemoryRouter>);
    fireEvent.click(await screen.findByText('Классический бургер'));
    const plus = () => screen.getByRole('button', { name: /Добавить порцию/ }) as HTMLButtonElement;
    expect(plus().disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /В корзину/ }));
    expect(await screen.findByText('10', { selector: 'output' })).toBeTruthy();
    expect(plus().disabled).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: 'Меню' }));
    expect(plus().disabled).toBe(true);
  });

  it('removes unavailable dishes and clamps an old cart to current stock', async () => {
    localStorage.setItem('na-obed.cart.v1', JSON.stringify({ '1': 100, '2': 1 }));
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) =>
      jsonResponse(String(input) === '/api/dishes' ? [mockDishes[0], { ...mockDishes[1], stock: 0 }] : [])));
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(await screen.findByText('Нет в наличии')).toBeTruthy();
    expect(document.getElementById('count')?.textContent).toBe('10');
  });

  it('filters dishes by search query and resets empty state', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findAllByRole('article')).toHaveLength(6);
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'несуществующее' },
    });
    expect(screen.getByText('Блюда не найдены')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /сбросить/i }));
    expect(screen.getAllByRole('article')).toHaveLength(6);
  });

  it('adds dish to cart and updates badge count', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    const buttons = await screen.findAllByRole('button', { name: /корзину/i });
    fireEvent.click(buttons[0]);
    expect(document.getElementById('count')?.textContent).toBe('1');
  });
});
