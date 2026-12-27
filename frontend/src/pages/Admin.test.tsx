import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Admin } from './Admin';

beforeEach(() => {
  localStorage.clear();
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.removeAttribute('open');
  };
});
afterEach(() => {
  cleanup();
});

describe('Admin page', () => {
  it('renders workspace and opens add restaurant dialog', () => {
    render(<MemoryRouter><Admin /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Кабинет администратора' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+ Ресторан' }));
    expect(screen.getByRole('heading', { name: 'Добавить ресторан' })).toBeTruthy();
  });

  it('prevents duplicate restaurant name on submit', () => {
    render(<MemoryRouter><Admin /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: '+ Ресторан' }));
    fireEvent.change(screen.getByLabelText(/Название/i), { target: { value: 'На обед' } });
    fireEvent.change(screen.getByLabelText(/Адрес/i), { target: { value: 'ул. Пример, 1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(screen.getByRole('alert').textContent).toContain('уже есть');
  });
});