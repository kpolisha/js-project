import type { OrderStatus } from './contracts';

const ADMIN_STORAGE_KEY = 'na-obed.admin.v1';
const COURIER_STORAGE_KEY = 'na-obed.courier.v1';

export interface StoredMenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  isActive: boolean;
}

export interface StoredRestaurant {
  id: string;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  menu: StoredMenuItem[];
}

export function loadAdminRestaurants(fallback: StoredRestaurant[]): StoredRestaurant[] {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return fallback;
    const valid = parsed.every(
      (row): row is StoredRestaurant =>
        typeof row === 'object' &&
        row !== null &&
        typeof (row as StoredRestaurant).id === 'string' &&
        typeof (row as StoredRestaurant).name === 'string' &&
        Array.isArray((row as StoredRestaurant).menu),
    );
    return valid ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function saveAdminRestaurants(restaurants: StoredRestaurant[]): boolean {
  try {
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(restaurants));
    return true;
  } catch {
    return false;
  }
}

export function loadCourierProgress(): Record<number, OrderStatus> {
  try {
    const raw = localStorage.getItem(COURIER_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    const result: Record<number, OrderStatus> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const id = Number(key);
      if (Number.isInteger(id) && (value === 'delivering' || value === 'delivered' || value === 'accepted')) {
        result[id] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveCourierProgress(progress: Record<number, OrderStatus>): boolean {
  try {
    localStorage.setItem(COURIER_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}