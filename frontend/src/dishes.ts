import type { DeliveryAddressDto, DishDto, OrderStatus } from './api';

export type Dish = DishDto;

const imageKeys = ['burger', 'pizza', 'caesar', 'fries', 'lemonade', 'cheesecake'] as const;
type ImageKey = (typeof imageKeys)[number];

const keywords: Record<ImageKey, string[]> = {
  burger: ['бургер', 'burger'],
  pizza: ['пицц', 'пепперони', 'pizza'],
  caesar: ['цезар', 'салат', 'caesar'],
  fries: ['картофел', 'фри', 'закуск', 'fries'],
  lemonade: ['лимонад', 'напит', 'lemonade'],
  cheesecake: ['чизкейк', 'десерт', 'cheesecake'],
};

const images: Record<ImageKey, string> = {
  burger: new URL('../assets/burger.jpg', import.meta.url).href,
  pizza: new URL('../assets/pizza.jpg', import.meta.url).href,
  caesar: new URL('../assets/caesar.jpg', import.meta.url).href,
  fries: new URL('../assets/fries.jpg', import.meta.url).href,
  lemonade: new URL('../assets/lemonade.jpg', import.meta.url).href,
  cheesecake: new URL('../assets/cheesecake.jpg', import.meta.url).href,
};

const normalize = (text: string) =>
  text.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');

export function dishImage(dish: Pick<DishDto, 'id' | 'title'>): string | undefined {
  const title = normalize(dish.title ?? '');

  if (title) {
    for (const key of imageKeys) {
      if (keywords[key].some((word) => title.includes(word))) {
        return images[key];
      }
    }
  }

  if ((imageKeys as readonly string[]).includes(dish.id)) {
    return images[dish.id as ImageKey];
  }

  return undefined;
}

export const dishPath = (dish: Pick<DishDto, 'id'>) => '/menu/' + dish.id;

export const money = (value: number) =>
  value.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽';

const STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'Ожидает оплаты',
  paid: 'Оплачен',
  accepted: 'Принят',
  delivering: 'Доставляется',
  delivered: 'Доставлен',
  closed: 'Закрыт',
};

export function statusLabel(status: OrderStatus | string): string {
  return STATUS_LABELS[status as OrderStatus] ?? status;
}

export function addressLine(address?: DeliveryAddressDto | null): string {
  if (!address) return '';
  return [address.city, address.street, address.houseNumber].filter(Boolean).join(', ');
}

export function addressDetails(address?: DeliveryAddressDto | null): string {
  if (!address) return '';
  const parts: string[] = [];
  if (address.entrance) parts.push(`Подъезд ${address.entrance}`);
  if (address.floor) parts.push(`этаж ${address.floor}`);
  if (address.apartment) parts.push(`кв. ${address.apartment}`);
  return parts.join(', ');
}

export function formatAddress(address?: DeliveryAddressDto | null): string {
  const base = addressLine(address);
  if (!base) return '';
  return address?.apartment ? `${base}, кв. ${address.apartment}` : base;
}
