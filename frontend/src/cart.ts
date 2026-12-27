import { useEffect, useState } from 'react';
import type { DishDto } from './api';

export type Quantities = Record<string, number>;

export interface CartChangeResult {
  ok: boolean;
  message?: string;
}

const STORAGE_KEY = 'na-obed.cart.v1';

// Ограничение количества одной позиции в CartItemDto.
export function portionLimit(dish: DishDto) {
  if (dish.isAvailable === false || dish.isActive === false) return 0;
  return Math.min(dish.stock ?? 1000, 1000);
}

function loadCart(): Quantities {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: Quantities = {};

    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
        result[id] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function useCart(dishes: DishDto[]) {
  const [quantities, setQuantities] = useState<Quantities>(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities));
    } catch {
      // Корзиной можно пользоваться и без доступа к хранилищу.
    }
  }, [quantities]);

  useEffect(() => {
    if (!dishes.length) return;

    setQuantities((prev) => {
      const next: Quantities = {};
      let changed = false;

      for (const [id, quantity] of Object.entries(prev)) {
        const dish = dishes.find((item) => item.id === id);
        if (!dish || dish.isAvailable === false) {
          changed = true;
          continue;
        }

        const clamped = Math.min(quantity, portionLimit(dish));
        if (clamped <= 0) {
          changed = true;
          continue;
        }
        if (clamped !== quantity) changed = true;
        next[id] = clamped;
      }

      return changed ? next : prev;
    });
  }, [dishes]);

  const items = dishes
    .filter((dish) => (quantities[dish.id] ?? 0) > 0)
    .map((dish) => ({
      dish,
      quantity: quantities[dish.id] ?? 0,
    }));

  function change(id: string, delta: number): CartChangeResult {
    const dish = dishes.find((item) => item.id === id);
    if (!dish) {
      return { ok: false, message: 'Блюдо недоступно.' };
    }

    const limit = portionLimit(dish);
    const current = quantities[id] ?? 0;
    const nextValue = Math.max(0, current + delta);

    if (delta > 0) {
      if (!limit) {
        return { ok: false, message: 'Блюдо отсутствует в наличии.' };
      }

      if (nextValue > limit) {
        return { ok: false, message: `Можно заказать до ${limit} порц.` };
      }

      const conflict = items.find(
        (item) => item.dish.restaurantId !== dish.restaurantId,
      );
      if (conflict) {
        const otherName =
          conflict.dish.restaurantName ?? 'другого ресторана';
        return {
          ok: false,
          message: `Блюда в заказе должны быть из одного ресторана. Сейчас в корзине: ${otherName}.`,
        };
      }
    }

    setQuantities((prev) => {
      const value = Math.min(limit, Math.max(0, (prev[id] ?? 0) + delta));
      if (value === 0) {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: value };
    });

    return { ok: true };
  }

  function clear() {
    setQuantities({});
  }

  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  // Только ориентир для UI; финальные суммы, скидки и доставка приходят с бэкенда.
  const estimatedSubtotal = items.reduce(
    (sum, item) => sum + item.quantity * item.dish.price,
    0,
  );

  return { quantities, change, clear, items, count, estimatedSubtotal };
}

export type Cart = ReturnType<typeof useCart>;
