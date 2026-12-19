import { useEffect, useState } from 'react';
import { dishes } from './dishes';

export type Quantities = Record<string, number>;

const STORAGE_KEY = 'na-obed.cart.v1';

function loadCart(): Quantities {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: Quantities = {};

    for (const dish of dishes) {
      const value = parsed[dish.id];
      if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
        result[dish.id] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function useCart() {
  const [quantities, setQuantities] = useState<Quantities>(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities));
    } catch {
      // Корзиной можно пользоваться и без доступа к хранилищу.
    }
  }, [quantities]);

  function change(id: string, delta: number) {
    setQuantities((prev) => {
      const nextValue = Math.max(0, (prev[id] ?? 0) + delta);
      if (nextValue === 0) {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: nextValue };
    });
  }

  function clear() {
    setQuantities({});
  }

  const items = dishes
    .filter((dish) => (quantities[dish.id] ?? 0) > 0)
    .map((dish) => ({
      dish,
      quantity: quantities[dish.id] ?? 0,
    }));

  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  // Только ориентир для UI; финальные суммы, скидки и доставка приходят с бэкенда.
  const estimatedSubtotal = items.reduce((sum, item) => sum + item.quantity * item.dish.price, 0);

  return { quantities, change, clear, items, count, estimatedSubtotal };
}

export type Cart = ReturnType<typeof useCart>;