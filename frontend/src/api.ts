const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export interface DishDto {
  id: string;
  slug?: string;
  title: string;
  description: string;
  category: string;
  price: number;
  imageUrl?: string;
  isAvailable?: boolean;
}

export interface CartItemInput {
  dishId: string;
  quantity: number;
}

export interface OrderQuoteDto {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
}

export interface CreateOrderInput {
  items: CartItemInput[];
  address: string;
  comment?: string;
  payment: 'card' | 'cash';
  promoCode?: string;
}

export interface OrderDto {
  id: string;
  status: string;
  total: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => undefined)
    : await response.text().catch(() => undefined);

  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload !== null && 'message' in payload
        ? String((payload as { message: unknown }).message)
        : `HTTP ${response.status}`;
    throw new ApiError(response.status, message, payload);
  }

  return payload as T;
}

export const api = {
  getDishes: () => request<DishDto[]>('/api/dishes'),
  quoteOrder: (items: CartItemInput[], promoCode?: string) =>
    request<OrderQuoteDto>('/api/orders/quote', {
      method: 'POST',
      body: JSON.stringify({ items, promoCode }),
    }),
  createOrder: (input: CreateOrderInput) =>
    request<OrderDto>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};