import Decimal from 'decimal.js';

export type MoneyLike =
  | Decimal
  | { toString(): string }
  | string
  | number;

export const ZERO = new Decimal(0);

export function toDecimal(value: MoneyLike): Decimal {
  if (value instanceof Decimal) {
    return value;
  }

  return new Decimal(value.toString());
}

export function roundMoney(value: MoneyLike): Decimal {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toMoneyString(value: MoneyLike): string {
  return roundMoney(value).toFixed(2);
}

export function toMoneyNumber(value: MoneyLike): number {
  return roundMoney(value).toNumber();
}
