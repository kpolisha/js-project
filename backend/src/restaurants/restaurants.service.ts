import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { UpdateRestaurantDto } from './dto/update-restaurant.dto';
import { mapDish, mapRestaurant } from '../common/utils/mappers';
import { parseId } from '../common/utils/ids';
import { isPrismaError } from '../common/utils/prisma-errors';

@Injectable()
export class RestaurantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(includeInactive = false) {
    const restaurants = await this.prisma.restaurant.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { createdAt: 'desc' },
    });

    return restaurants.map(mapRestaurant);
  }

  async findOne(idRaw: string) {
    const id = parseId(idRaw, 'restaurantId');
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
      include: {
        dishes: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!restaurant) {
      throw new NotFoundException('Ресторан не найден');
    }

    const mapped = mapRestaurant(restaurant);

    return {
      ...mapped,
      dishes: (restaurant.dishes ?? []).map((dish) =>
        mapDish({ ...dish, restaurant }),
      ),
    };
  }

  async findDishes(idRaw: string) {
    const id = parseId(idRaw, 'restaurantId');
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id },
    });

    if (!restaurant) {
      throw new NotFoundException('Ресторан не найден');
    }

    const dishes = await this.prisma.dish.findMany({
      where: { restaurantId: id, isActive: true },
      orderBy: { name: 'asc' },
    });

    return dishes.map((dish) => mapDish({ ...dish, restaurant }));
  }

  async create(dto: CreateRestaurantDto) {
    const name = dto.name.trim();
    await this.ensureNameUnique(name);

    try {
      const restaurant = await this.prisma.restaurant.create({
        data: {
          name,
          address: dto.address.trim(),
          phone: dto.phone?.trim() || null,
          isActive: dto.isActive ?? true,
        },
      });

      return mapRestaurant(restaurant);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'Ресторан с таким названием уже существует',
        );
      }

      throw error;
    }
  }

  async update(idRaw: string, dto: UpdateRestaurantDto) {
    const id = parseId(idRaw, 'restaurantId');
    const existing = await this.prisma.restaurant.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Ресторан не найден');
    }

    const data: Record<string, unknown> = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      await this.ensureNameUnique(name, id);
      data.name = name;
    }

    if (dto.address !== undefined) {
      data.address = dto.address.trim();
    }

    if (dto.phone !== undefined) {
      data.phone = dto.phone.trim() || null;
    }

    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    try {
      const restaurant = await this.prisma.restaurant.update({
        where: { id },
        data,
      });

      return mapRestaurant(restaurant);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'Ресторан с таким названием уже существует',
        );
      }

      throw error;
    }
  }

  async remove(idRaw: string) {
    const id = parseId(idRaw, 'restaurantId');
    const existing = await this.prisma.restaurant.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Ресторан не найден');
    }

    try {
      await this.prisma.restaurant.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, 'P2003') || isPrismaError(error, 'P2014')) {
        throw new ConflictException(
          'Нельзя удалить ресторан, у которого есть блюда или связанные записи',
        );
      }

      throw error;
    }

    return { deleted: true, id: id.toString() };
  }

  private async ensureNameUnique(name: string, exceptId?: bigint) {
    const duplicate = await this.prisma.restaurant.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
    });

    if (duplicate) {
      throw new ConflictException('Ресторан с таким названием уже существует');
    }
  }
}
