import {
  canTransition,
  dbValueToStatus,
  isOrderStatus,
  normalizeOrderStatus,
} from './status';
import { toMoneyNumber, toMoneyString } from './money';
import { parseAddressLine } from './address';
import { hashPassword, verifyPassword } from './password';
import { parseId } from './ids';

describe('order status utils', () => {
  it('normalizes English and Russian status values', () => {
    expect(normalizeOrderStatus('paid')).toBe('paid');
    expect(normalizeOrderStatus('оплачен')).toBe('paid');
    expect(normalizeOrderStatus('доставляется')).toBe('delivering');
    expect(normalizeOrderStatus('unknown')).toBeNull();
    expect(isOrderStatus('closed')).toBe(true);
    expect(dbValueToStatus('awaiting_payment')).toBe('ожидает_оплаты');
  });

  it('allows only the configured status transitions', () => {
    expect(canTransition('awaiting_payment', 'paid')).toBe(true);
    expect(canTransition('paid', 'accepted')).toBe(true);
    expect(canTransition('accepted', 'delivering')).toBe(true);
    expect(canTransition('delivering', 'delivered')).toBe(true);
    expect(canTransition('delivered', 'closed')).toBe(true);
    expect(canTransition('closed', 'paid')).toBe(false);
    expect(canTransition('awaiting_payment', 'delivered')).toBe(false);
    expect(canTransition('paid', 'paid')).toBe(false);
  });
});

describe('money utils', () => {
  it('rounds money values to two decimals', () => {
    expect(toMoneyString(10)).toBe('10.00');
    expect(toMoneyString('15.555')).toBe('15.56');
    expect(toMoneyNumber('199.90')).toBe(199.9);
  });
});

describe('address parser', () => {
  it('parses a comma separated Russian address', () => {
    expect(parseAddressLine('ул. Ленина, 10, кв. 8')).toMatchObject({
      street: 'ул. Ленина',
      houseNumber: '10',
      apartment: '8',
      city: 'Москва',
      country: 'Russia',
    });
  });

  it('parses a house number from a single string', () => {
    expect(parseAddressLine('ул. Тверская 16')).toMatchObject({
      street: 'ул. Тверская',
      houseNumber: '16',
    });
  });

  it('rejects an empty address', () => {
    expect(() => parseAddressLine('   ')).toThrow('Не указан адрес доставки');
  });
});

describe('password utils', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('secret123');

    expect(hash).toMatch(/^scrypt\$/);
    expect(await verifyPassword('secret123', hash)).toBe(true);
    expect(await verifyPassword('wrong-pass', hash)).toBe(false);
    expect(await verifyPassword('secret123', 'not-a-hash')).toBe(false);
  });
});

describe('id parser', () => {
  it('parses positive integer identifiers', () => {
    expect(parseId('42')).toBe(42n);
    expect(parseId(7)).toBe(7n);
  });

  it('rejects invalid identifiers', () => {
    expect(() => parseId('abc')).toThrow('Некорректный id');
    expect(() => parseId('0')).toThrow('Некорректный id');
    expect(() => parseId(undefined)).toThrow('Не указан id');
  });
});
