import { describe, expect, it } from 'vitest';
import { parseMoneyNumber, statusToDbValue, statusToLabel, toIdString } from './contracts';

describe('contracts helpers', () => {
  it('maps Russian statuses to DB values and back', () => {
    expect(statusToDbValue('доставляется')).toBe('delivering');
    expect(statusToDbValue('delivering')).toBe('delivering');
    expect(statusToLabel('delivered')).toBe('доставлен');
    expect(statusToDbValue('неизвестный')).toBeNull();
  });

  it('normalizes bigint ids and decimal money values', () => {
    expect(toIdString(9007199254740993n)).toBe('9007199254740993');
    expect(parseMoneyNumber('390,50')).toBe(390.5);
  });
});