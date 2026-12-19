import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';

afterEach(() => { cleanup(); localStorage.clear(); });

it('ищет по части названия и учитывает выбранную категорию', () => {
  render(<MemoryRouter><App /></MemoryRouter>);
  fireEvent.change(screen.getByRole('searchbox'), {target:{value:'  ПЕПП  '}});
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByRole('heading', {name:'Пепперони'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button', {name:'Бургеры'}));
  expect(screen.getByText('Блюда не найдены')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', {name:/Сбросить/}));
  expect(screen.getAllByRole('article')).toHaveLength(6);
});

it('добавляет блюдо и сохраняет количество при переходе в корзину', () => {
  render(<MemoryRouter><App /></MemoryRouter>);
  fireEvent.click(screen.getAllByRole('button', {name:'В корзину'})[0]);
  fireEvent.click(screen.getByRole('link', {name:/Корзина/}));
  expect(screen.getByText('Итого').textContent).toContain('390');
  fireEvent.click(screen.getByRole('button', {name:/Добавить порцию/}));
  expect(screen.getByText('Итого').textContent).toContain('780');
  fireEvent.click(screen.getByRole('button', {name:/Удалить/}));
  expect(screen.getByText('Корзина пока пуста')).toBeTruthy();
});
