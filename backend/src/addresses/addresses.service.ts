import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { mapAddress } from '../common/utils/mappers';
import { parseId } from '../common/utils/ids';
import { isPrismaError } from '../common/utils/prisma-errors';

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userIdRaw: string) {
    const userId = parseId(userIdRaw, 'userId');
    const addresses = await this.prisma.deliveryAddress.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return addresses.map(mapAddress);
  }

  async findOne(userIdRaw: string, idRaw: string) {
    const userId = parseId(userIdRaw, 'userId');
    const id = parseId(idRaw, 'addressId');
    const address = await this.prisma.deliveryAddress.findFirst({
      where: { id, userId },
    });

    if (!address) {
      throw new NotFoundException('Адрес не найден');
    }

    return mapAddress(address);
  }

  async create(userIdRaw: string, dto: CreateAddressDto) {
    const userId = parseId(userIdRaw, 'userId');

    try {
      const address = await this.prisma.deliveryAddress.create({
        data: {
          userId,
          street: dto.street.trim(),
          houseNumber: dto.houseNumber.trim(),
          entrance: dto.entrance?.trim() || null,
          floor: dto.floor?.trim() || null,
          apartment: dto.apartment?.trim() || null,
          city: dto.city.trim(),
          country: dto.country?.trim() || 'Russia',
        },
      });

      return mapAddress(address);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'Адрес с такой улицей и номером дома уже существует',
        );
      }

      throw error;
    }
  }

  async update(userIdRaw: string, idRaw: string, dto: UpdateAddressDto) {
    const userId = parseId(userIdRaw, 'userId');
    const id = parseId(idRaw, 'addressId');
    const existing = await this.prisma.deliveryAddress.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException('Адрес не найден');
    }

    const data: Record<string, unknown> = {};

    if (dto.street !== undefined) {
      data.street = dto.street.trim();
    }
    if (dto.houseNumber !== undefined) {
      data.houseNumber = dto.houseNumber.trim();
    }
    if (dto.entrance !== undefined) {
      data.entrance = dto.entrance.trim() || null;
    }
    if (dto.floor !== undefined) {
      data.floor = dto.floor.trim() || null;
    }
    if (dto.apartment !== undefined) {
      data.apartment = dto.apartment.trim() || null;
    }
    if (dto.city !== undefined) {
      data.city = dto.city.trim();
    }
    if (dto.country !== undefined) {
      data.country = dto.country.trim() || 'Russia';
    }

    try {
      const address = await this.prisma.deliveryAddress.update({
        where: { id },
        data,
      });

      return mapAddress(address);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'Адрес с такой улицей и номером дома уже существует',
        );
      }

      throw error;
    }
  }

  async remove(userIdRaw: string, idRaw: string) {
    const userId = parseId(userIdRaw, 'userId');
    const id = parseId(idRaw, 'addressId');
    const existing = await this.prisma.deliveryAddress.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException('Адрес не найден');
    }

    try {
      await this.prisma.deliveryAddress.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, 'P2003') || isPrismaError(error, 'P2014')) {
        throw new ConflictException(
          'Нельзя удалить адрес, который используется в заказах',
        );
      }

      throw error;
    }

    return { deleted: true, id: id.toString() };
  }
}
