import { BadRequestException } from '@nestjs/common';

export interface ParsedAddress {
  street: string;
  houseNumber: string;
  apartment?: string;
  entrance?: string;
  floor?: string;
  city: string;
  country: string;
}

const APARTMENT_PATTERN = /^(?:кв\.?|квартира|оф\.?|офис|apt\.?)\s*(.+)$/i;
const ENTRANCE_PATTERN = /^(?:под\.?|подъезд|entrance)\s*(.+)$/i;
const FLOOR_PATTERN = /^(?:эт\.?|этаж|floor)\s*(.+)$/i;

export function parseAddressLine(raw: string): ParsedAddress {
  const value = typeof raw === 'string' ? raw.trim() : '';

  if (!value) {
    throw new BadRequestException('Не указан адрес доставки');
  }

  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    throw new BadRequestException('Не указан адрес доставки');
  }

  let street = parts[0];
  let houseNumber = parts[1];

  if (!houseNumber) {
    const match = street.match(/^(.*?)[\s,]+(\d+[\w/-]*)$/);

    if (match) {
      street = match[1].trim();
      houseNumber = match[2];
    } else {
      houseNumber = 'б/н';
    }
  }

  let apartment: string | undefined;
  let entrance: string | undefined;
  let floor: string | undefined;

  for (const part of parts.slice(2)) {
    const apartmentMatch = part.match(APARTMENT_PATTERN);
    if (apartmentMatch) {
      apartment = apartmentMatch[1].trim();
      continue;
    }

    const entranceMatch = part.match(ENTRANCE_PATTERN);
    if (entranceMatch) {
      entrance = entranceMatch[1].trim();
      continue;
    }

    const floorMatch = part.match(FLOOR_PATTERN);
    if (floorMatch) {
      floor = floorMatch[1].trim();
    }
  }

  return {
    street,
    houseNumber,
    apartment,
    entrance,
    floor,
    city: 'Москва',
    country: 'Russia',
  };
}
