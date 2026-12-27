export type OrderStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'accepted'
  | 'delivering'
  | 'delivered'
  | 'closed';

export type UserRole = 'client' | 'courier' | 'admin';

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'awaiting_payment',
  'paid',
  'accepted',
  'delivering',
  'delivered',
  'closed',
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'ожидает_оплаты',
  paid: 'оплачен',
  accepted: 'принят',
  delivering: 'доставляется',
  delivered: 'доставлен',
  closed: 'закрыт',
};

const RU_TO_STATUS: Record<string, OrderStatus> = {
  ожидает_оплаты: 'awaiting_payment',
  оплачен: 'paid',
  принят: 'accepted',
  доставляется: 'delivering',
  доставлен: 'delivered',
  закрыт: 'closed',
};

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function statusToDbValue(value: string): OrderStatus | null {
  if (isOrderStatus(value)) return value;
  return RU_TO_STATUS[value.trim().toLowerCase()] ?? null;
}

export function statusToLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status] ?? status;
}

export function toIdString(value: string | number | bigint): string {
  return String(value);
}

export function parseMoneyNumber(value: string | number): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const parsed = Number(value.replace(',', '.').trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

export interface DeliveryAddressDto {
  id?: string;
  userId?: string;
  street: string;
  houseNumber: string;
  entrance?: string | null;
  floor?: string | null;
  apartment?: string | null;
  city: string;
  country: string;
}

export interface RestaurantDto {
  id: string;
  name: string;
  address: string;
  phone?: string | null;
  isActive: boolean;
}

export interface DishDto {
  id: string;
  restaurantId: string;
  name: string;
  description?: string | null;
  price: number;
  stock: number;
  isActive: boolean;
}

export interface OrderItemDto {
  id?: string;
  dishId: string;
  name?: string;
  quantity: number;
  priceAtOrder: number;
}

export interface ReviewDto {
  id?: string;
  orderId: string;
  restaurantId: string;
  rating: number;
  comment?: string | null;
}