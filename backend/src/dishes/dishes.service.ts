import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { mapDish } from '../common/utils/mappers';
import { parseId } from '../common/utils/ids';
import { toMoneyString } from '../common/utils/money';
import { isPrismaError } from '../common/utils/prisma-errors';

@Injectable()
export class DishesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllPublic(restaurantIdRaw?: string) {
    const where: Record<string, unknown> = {
      isActive: true,
      restaurant: { isActive: true },
    };

    if (restaurantIdRaw !== undefined) {
      where.restaurantId = parseId(restaurantIdRaw, 'restaurantId');
    }

    const dishes = await this.prisma.dish.findMany({
      where,
      include: { restaurant: true },
      orderBy: { name: 'asc' },
    });

    return dishes.map(mapDish);
  }

  async findAllAdmin() {
    const dishes = await this.prisma.dish.findMany({
      include: { restaurant: true },
      orderBy: { createdAt: 'desc' },
    });

    return dishes.map(mapDish);
  }

  async findOne(idRaw: string) {
    const id = parseId(idRaw, 'dishId');
    const dish = await this.prisma.dish.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!dish) {
      throw new NotFoundException('Блюдо не найдено');
    }

    return mapDish(dish);
  }

  async create(dto: CreateDishDto) {
    const restaurantId = parseId(dto.restaurantId, 'restaurantId');
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new NotFoundException('Ресторан не найден');
    }

    if (!restaurant.isActive) {
      throw new BadRequestException(
        'Нельзя добавить блюдо в неактивный ресторан',
      );
    }

    const name = dto.name.trim();

    try {
      const dish = await this.prisma.dish.create({
        data: {
          restaurantId,
          name,
          description: dto.description?.trim() || null,
          price: toMoneyString(dto.price),
          stock: dto.stock ?? 0,
          isActive: dto.isActive ?? true,
        },
        include: { restaurant: true },
      });

      return mapDish(dish);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'Блюдо с таким названием уже есть в этом ресторане',
        );
      }

      throw error;
    }
  }

  async update(idRaw: string, dto: UpdateDishDto) {
    const id = parseId(idRaw, 'dishId');
    const existing = await this.prisma.dish.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!existing) {
      throw new NotFoundException('Блюдо не найдено');
    }

    const data: Record<string, unknown> = {};

    if (dto.restaurantId !== undefined) {
      const restaurantId = parseId(dto.restaurantId, 'restaurantId');
      const restaurant = await this.prisma.restaurant.findUnique({
        where: { id: restaurantId },
      });

      if (!restaurant) {
        throw new NotFoundException('Ресторан не найден');
      }

      if (!restaurant.isActive) {
        throw new BadRequestException(
          'Нельзя перенести блюдо в неактивный ресторан',
        );
      }

      data.restaurantId = restaurantId;
    }

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }

    if (dto.description !== undefined) {
      data.description = dto.description?.trim() || null;
    }

    if (dto.price !== undefined) {
      data.price = toMoneyString(dto.price);
    }

    if (dto.stock !== undefined) {
      if (dto.stock < 0) {
        throw new BadRequestException(
          'Количество порций не может быть отрицательным',
        );
      }
      data.stock = dto.stock;
    }

    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    try {
      const dish = await this.prisma.dish.update({
        where: { id },
        data,
        include: { restaurant: true },
      });

      return mapDish(dish);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException(
          'Блюдо с таким названием уже есть в этом ресторане',
        );
      }

      throw error;
    }
  }

  async updateStock(idRaw: string, stock: number) {
    if (!Number.isInteger(stock) || stock < 0) {
      throw new BadRequestException(
        'Количество порций должно быть неотрицательным целым числом',
      );
    }

    const id = parseId(idRaw, 'dishId');
    const existing = await this.prisma.dish.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Блюдо не найдено');
    }

    const dish = await this.prisma.dish.update({
      where: { id },
      data: { stock },
      include: { restaurant: true },
    });

    return mapDish(dish);
  }

  async remove(idRaw: string) {
    const id = parseId(idRaw, 'dishId');
    const existing = await this.prisma.dish.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Блюдо не найдено');
    }

    try {
      await this.prisma.dish.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, 'P2003') || isPrismaError(error, 'P2014')) {
        throw new ConflictException(
          'Нельзя удалить блюдо, которое есть в заказах',
        );
      }

      throw error;
    }

    return { deleted: true, id: id.toString() };
  }
}
