const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const TOKEN_KEY = 'na-obed.auth.token';
export const AUTH_EXPIRED_EVENT = 'na-obed:auth-expired';

export type UserRole = 'client' | 'courier' | 'admin';
export type OrderStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'accepted'
  | 'delivering'
  | 'delivered'
  | 'closed';

export interface UserDto {
  id: string;
  email: string;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponseDto {
  accessToken: string;
  tokenType: string;
  user: UserDto;
}

export interface RestaurantDto {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  isActive: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface DishDto {
  id: string;
  slug?: string;
  title: string;
  name?: string;
  description: string;
  category: string;
  price: number;
  imageUrl?: string;
  isAvailable?: boolean;
  stock?: number;
  isActive?: boolean;
  restaurantId?: string;
  restaurantName?: string;
  createdAt?: string;
  updatedAt?: string;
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
  address?: string;
  deliveryAddressId?: string;
  comment?: string;
  payment: 'card' | 'cash';
  promoCode?: string;
}

export interface ReviewDto {
  id: string;
  orderId: string;
  restaurantId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface OrderItemDto {
  id: string;
  orderId?: string;
  dishId: string;
  dishName?: string;
  quantity: number;
  priceAtOrder: number;
  total: number;
  createdAt?: string;
}

export interface DeliveryAddressDto {
  id: string;
  userId?: string;
  street: string;
  houseNumber: string;
  entrance: string | null;
  floor: string | null;
  apartment: string | null;
  city: string;
  country: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  statusRu?: string;
  total: number;
  totalPrice?: number;
  totalPriceValue?: string;
  restaurantId: string | null;
  restaurant?: RestaurantDto | null;
  userId?: string;
  user?: UserDto | null;
  deliveryAddressId?: string;
  deliveryAddress?: DeliveryAddressDto | null;
  assignedCourierId?: string | null;
  assignedCourier?: UserDto | null;
  items?: OrderItemDto[];
  createdAt: string;
  updatedAt?: string;
}

export interface CreateRestaurantInput {
  name: string;
  address: string;
  phone?: string;
  isActive?: boolean;
}

export interface UpdateRestaurantInput {
  name?: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}

export interface CreateDishInput {
  restaurantId: string;
  name: string;
  description?: string;
  price: number;
  stock?: number;
  isActive?: boolean;
}

export interface UpdateDishInput {
  restaurantId?: string;
  name?: string;
  description?: string;
  price?: number;
  stock?: number;
  isActive?: boolean;
}

export interface CreateAddressInput {
  street: string;
  houseNumber: string;
  entrance?: string;
  floor?: string;
  apartment?: string;
  city: string;
  country?: string;
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Хранилище может быть недоступно в приватном режиме.
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Игнорируем недоступность хранилища.
  }
}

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

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Не удалось выполнить запрос';
}

function extractMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const raw = (payload as { message: unknown }).message;
    if (Array.isArray(raw)) {
      return raw.map((item) => String(item)).join('; ');
    }
    if (typeof raw === 'string' && raw.trim()) {
      return raw;
    }
  }

  if (typeof payload === 'string' && payload.trim()) {
    return payload;
  }

  return `HTTP ${status}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const contentType = response.headers.get('content-type') ?? '';
  let payload: unknown;

  if (response.status === 204) {
    payload = undefined;
  } else if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => undefined);
  } else {
    payload = await response.text().catch(() => undefined);
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      !path.startsWith('/api/auth/login') &&
      !path.startsWith('/api/auth/register')
    ) {
      clearToken();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
    }

    throw new ApiError(
      response.status,
      extractMessage(payload, response.status),
      payload,
    );
  }

  return payload as T;
}

function query<T extends string>(params: Record<string, T | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, value);
    }
  }
  const value = search.toString();
  return value ? `?${value}` : '';
}

export const api = {
  auth: {
    register: (input: { email: string; password: string; role?: UserRole }) =>
      request<AuthResponseDto>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    login: (input: { email: string; password: string }) =>
      request<AuthResponseDto>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    me: () => request<UserDto>('/api/auth/me'),
  },
  users: {
    me: () => request<UserDto>('/api/users/me'),
  },
  restaurants: {
    listPublic: () => request<RestaurantDto[]>('/api/restaurants'),
    listAdmin: () => request<RestaurantDto[]>('/api/restaurants/admin/all'),
    get: (id: string) => request<RestaurantDto>(`/api/restaurants/${id}`),
    getDishes: (id: string) =>
      request<DishDto[]>(`/api/restaurants/${id}/dishes`),
    create: (input: CreateRestaurantInput) =>
      request<RestaurantDto>('/api/restaurants', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (id: string, input: UpdateRestaurantInput) =>
      request<RestaurantDto>(`/api/restaurants/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/restaurants/${id}`, {
        method: 'DELETE',
      }),
  },
  dishes: {
    listPublic: (restaurantId?: string) =>
      request<DishDto[]>(`/api/dishes${query({ restaurantId })}`),
    listAdmin: () => request<DishDto[]>('/api/dishes/admin/all'),
    get: (id: string) => request<DishDto>(`/api/dishes/${id}`),
    create: (input: CreateDishInput) =>
      request<DishDto>('/api/dishes', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (id: string, input: UpdateDishInput) =>
      request<DishDto>(`/api/dishes/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    updateStock: (id: string, stock: number) =>
      request<DishDto>(`/api/dishes/${id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ stock }),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/dishes/${id}`, {
        method: 'DELETE',
      }),
  },
  reviews: {
    byRestaurant: (id: string) => request<ReviewDto[]>(`/api/restaurants/${id}/reviews`),
    mine: () => request<ReviewDto[]>('/api/reviews/my'),
    create: (input: { orderId: string; rating: number; comment?: string }) =>
      request<ReviewDto>('/api/reviews', { method: 'POST', body: JSON.stringify(input) }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/reviews/${id}`, { method: 'DELETE' }),
  },
  orders: {
    quote: (items: CartItemInput[], promoCode?: string) =>
      request<OrderQuoteDto>('/api/orders/quote', {
        method: 'POST',
        body: JSON.stringify({ items, promoCode }),
      }),
    create: (input: CreateOrderInput) =>
      request<OrderDto>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    list: (status?: OrderStatus) =>
      request<OrderDto[]>(`/api/orders${query({ status })}`),
    get: (id: string) => request<OrderDto>(`/api/orders/${id}`),
    pay: (id: string) =>
      request<OrderDto>(`/api/orders/${id}/pay`, { method: 'POST' }),
    updateStatus: (id: string, status: string) =>
      request<OrderDto>(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },
  courier: {
    available: () => request<OrderDto[]>('/api/courier/orders/available'),
    my: (status?: OrderStatus) =>
      request<OrderDto[]>(`/api/courier/orders/my${query({ status })}`),
    accept: (id: string) =>
      request<OrderDto>(`/api/courier/orders/${id}/accept`, {
        method: 'POST',
      }),
    deliver: (id: string) =>
      request<OrderDto>(`/api/courier/orders/${id}/deliver`, {
        method: 'POST',
      }),
  },
  addresses: {
    list: () => request<DeliveryAddressDto[]>('/api/addresses'),
    create: (input: CreateAddressInput) =>
      request<DeliveryAddressDto>('/api/addresses', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/api/addresses/${id}`, {
        method: 'DELETE',
      }),
  },
};
