import { useState, useEffect } from 'react';
import { dishes } from './dishes';

type Quantities = Record<string, number>;
const key = 'na-obed.cart.v1';

function loadCart(): Quantities {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    const quantities: Quantities = {};
    for (const dish of dishes) {
      const quantity = saved?.[dish.id];
      if (Number.isSafeInteger(quantity) && quantity > 0) {
        quantities[dish.id] = quantity;
      }
    }
    return quantities;
  } catch {
    return {};
  }
}

export function useCart() {
  const [quantities, setQuantities] = useState(loadCart);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(quantities)); }
    catch { /* Корзиной можно пользоваться и без доступа к хранилищу. */ }
  }, [quantities]);

  function change(id: string, delta: number) {
    setQuantities(prev => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) + delta) }));
  }

  const items = dishes.filter(d => quantities[d.id] > 0);
  let total = 0;
  let count = 0;
  for (const dish of items) {
    const quantity = quantities[dish.id];
    count += quantity;
    total += quantity * dish.price;
  }
  return { quantities, change, items, total, count };
}
export type Cart = ReturnType<typeof useCart>;
