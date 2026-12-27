import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Account, Auth } from './Account';

afterEach(() => {
  cleanup();
});

describe('Account and Auth pages', () => {
  it('validates phone format and shows server stub message', () => {
    render(<MemoryRouter><Auth /></MemoryRouter>);
    const phone = screen.getByLabelText(/Номер телефона/i);
    fireEvent.change(phone, { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }));
    expect(screen.getByRole('status').textContent).toContain('+7 (900) 000-00-00');

    fireEvent.change(phone, { target: { value: '+7 (900) 123-45-67' } });
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }));
    expect(screen.getByRole('status').textContent).toContain('Вход станет доступен');
  });

  it('switches between login and register tabs', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Auth key="login" />} />
          <Route path="/register" element={<Auth key="register" register />} />
        </Routes>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('link', { name: 'Регистрация' }));
    expect(screen.getByRole('heading', { name: 'Регистрация' })).toBeTruthy();
    expect(screen.getByLabelText(/ФИО/i)).toBeTruthy();
  });

  it('renders account and order history pages', () => {
    render(<MemoryRouter><Account /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Личный кабинет' })).toBeTruthy();
    cleanup();
    render(<MemoryRouter><Account history /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'История заказов' })).toBeTruthy();
  });
});