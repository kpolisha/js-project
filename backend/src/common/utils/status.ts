export const ORDER_STATUSES = [
  'awaiting_payment',
  'paid',
  'accepted',
  'delivering',
  'delivered',
  'closed',
] as const;

export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const STATUS_RU_TO_DB: Record<string, OrderStatusValue> = {
  ожидает_оплаты: 'awaiting_payment',
  оплачен: 'paid',
  принят: 'accepted',
  доставляется: 'delivering',
  доставлен: 'delivered',
  закрыт: 'closed',
};

export const STATUS_DB_TO_RU: Record<OrderStatusValue, string> = {
  awaiting_payment: 'ожидает_оплаты',
  paid: 'оплачен',
  accepted: 'принят',
  delivering: 'доставляется',
  delivered: 'доставлен',
  closed: 'закрыт',
};

export const ALLOWED_TRANSITIONS: Record<OrderStatusValue, OrderStatusValue[]> =
  {
    awaiting_payment: ['paid'],
    paid: ['accepted'],
    accepted: ['delivering'],
    delivering: ['delivered'],
    delivered: ['closed'],
    closed: [],
  };

export function isOrderStatus(value: string): value is OrderStatusValue {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function normalizeOrderStatus(value: string): OrderStatusValue | null {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();

  if (isOrderStatus(trimmed)) {
    return trimmed;
  }

  return STATUS_RU_TO_DB[trimmed] ?? null;
}

export function dbValueToStatus(status: OrderStatusValue): string {
  return STATUS_DB_TO_RU[status] ?? status;
}

export function canTransition(
  from: OrderStatusValue,
  to: OrderStatusValue,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
