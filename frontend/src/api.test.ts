import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_EXPIRED_EVENT,
  ApiError,
  api,
  getToken,
  setToken,
} from './api';
import { jsonResponse } from './test-utils';

const fetchMock = vi.fn();

beforeEach(() => {
  localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('adds Bearer token and parses json', async () => {
    setToken('test-token');
    fetchMock.mockResolvedValue(
      jsonResponse({ id: '1', email: 'a@b.c', role: 'client' }),
    );

    const user = await api.auth.me();

    expect(user.email).toBe('a@b.c');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/me');
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer test-token');
  });

  it('joins validation messages into readable error', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ message: ['Ошибка 1', 'Ошибка 2'] }, 400),
    );

    await expect(
      api.auth.login({ email: 'a@b.c', password: '123' }),
    ).rejects.toMatchObject({
      status: 400,
      message: 'Ошибка 1; Ошибка 2',
    });
  });

  it('clears token and emits event on 401', async () => {
    setToken('test-token');
    const listener = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, listener);
    fetchMock.mockResolvedValue(jsonResponse({ message: 'Unauthorized' }, 401));

    await expect(api.orders.list()).rejects.toBeInstanceOf(ApiError);

    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(AUTH_EXPIRED_EVENT, listener);
  });
});
