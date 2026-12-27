import { BadRequestException } from '@nestjs/common';

export function parseId(
  value: string | number | bigint | undefined | null,
  field = 'id',
): bigint {
  if (typeof value === 'bigint') {
    if (value <= 0n) {
      throw new BadRequestException(`Некорректный ${field}`);
    }
    return value;
  }

  if (value === undefined || value === null) {
    throw new BadRequestException(`Не указан ${field}`);
  }

  const raw = String(value).trim();

  if (!/^\d+$/.test(raw)) {
    throw new BadRequestException(`Некорректный ${field}`);
  }

  const parsed = BigInt(raw);

  if (parsed <= 0n) {
    throw new BadRequestException(`Некорректный ${field}`);
  }

  return parsed;
}

export function idToString(id: bigint | number | string): string {
  return String(id);
}
