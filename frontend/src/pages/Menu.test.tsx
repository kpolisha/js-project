import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';

window.scrollTo = () => {};
afterEach(() => { cleanup(); localStorage.clear(); });

describe('Menu and cart flow', () => {
  it('filters dishes by search query and resets empty state', () => {
    render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'несуществующее' } });
    expect(screen.getByText('Блюда не найдены')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /сбросить/i }));
    expect(screen.getAllByRole('article')).toHaveLength(6);
  });

  it('adds dish to cart and updates badge count', () => {
    render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>);
    fireEvent.click(screen.getAllByRole('button', { name: /корзину/i })[0]);
    expect(document.getElementById('count')?.textContent).toBe('1');
  });
});