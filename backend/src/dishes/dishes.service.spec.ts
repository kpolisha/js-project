import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DishesService } from './dishes.service';
import { PrismaService } from '../prisma/prisma.service';

const now = new Date('2026-01-01T00:00:00.000Z');

const restaurant = {
  id: 10n,
  name: 'Ресторан',
  address: 'ул. Мира, 1',
  phone: null,
  isActive: true,
  ratingAvg: '4.50',
  ratingCount: 2,
  createdAt: now,
  updatedAt: now,
};

function makeDish(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    restaurantId: 10n,
    name: 'Пицца',
    description: 'Описание',
    price: '500.00',
    stock: 5,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    restaurant,
    ...overrides,
  };
}

function createPrismaMock() {
  const prisma: any = {
    dish: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    restaurant: {
      findUnique: jest.fn(),
    },
  };

  return prisma;
}

describe('DishesService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: DishesService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new DishesService(prisma as unknown as PrismaService);
  });

  it('lists only active dishes of active restaurants', async () => {
    prisma.dish.findMany.mockResolvedValue([makeDish()]);

    const result = await service.findAllPublic();

    expect(prisma.dish.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
          restaurant: { isActive: true },
        },
      }),
    );
    expect(result[0]).toMatchObject({
      id: '1',
      title: 'Пицца',
      price: 500,
      isAvailable: true,
      restaurantName: 'Ресторан',
    });
  });

  it('filters public dishes by restaurant id', async () => {
    prisma.dish.findMany.mockResolvedValue([]);

    await service.findAllPublic('10');

    expect(prisma.dish.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
          restaurant: { isActive: true },
          restaurantId: 10n,
        },
      }),
    );
  });

  it('rejects creating a dish in a missing restaurant', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(null);

    await expect(
      service.create({
        restaurantId: '10',
        name: 'Пицца',
        price: 500,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects creating a dish in an inactive restaurant', async () => {
    prisma.restaurant.findUnique.mockResolvedValue({
      ...restaurant,
      isActive: false,
    });

    await expect(
      service.create({
        restaurantId: '10',
        name: 'Пицца',
        price: 500,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates a dish with a formatted price and default stock', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(restaurant);
    prisma.dish.create.mockImplementation(async ({ data }: any) =>
      makeDish({
        name: data.name,
        description: data.description,
        price: String(data.price),
        stock: data.stock,
        isActive: data.isActive,
      }),
    );

    const result = await service.create({
      restaurantId: '10',
      name: '  Бургер ',
      description: ' Вкусный ',
      price: 300.5,
    });

    expect(prisma.dish.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          restaurantId: 10n,
          name: 'Бургер',
          description: 'Вкусный',
          price: '300.50',
          stock: 0,
          isActive: true,
        },
      }),
    );
    expect(result).toMatchObject({
      id: '1',
      title: 'Бургер',
      price: 300.5,
      stock: 0,
    });
  });

  it('maps duplicate dish name to ConflictException', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(restaurant);
    prisma.dish.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.create({
        restaurantId: '10',
        name: 'Пицца',
        price: 500,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a negative stock update', async () => {
    await expect(service.updateStock('1', -1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.dish.update).not.toHaveBeenCalled();
  });

  it('rejects a non-integer stock update', async () => {
    await expect(service.updateStock('1', 1.5)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('updates dish stock', async () => {
    prisma.dish.findUnique.mockResolvedValue(makeDish());
    prisma.dish.update.mockResolvedValue(makeDish({ stock: 20 }));

    const result = await service.updateStock('1', 20);

    expect(prisma.dish.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1n },
        data: { stock: 20 },
      }),
    );
    expect(result.stock).toBe(20);
  });

  it('rejects stock update for a missing dish', async () => {
    prisma.dish.findUnique.mockResolvedValue(null);

    await expect(service.updateStock('1', 5)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects deleting a dish referenced by orders', async () => {
    prisma.dish.findUnique.mockResolvedValue(makeDish());
    prisma.dish.delete.mockRejectedValue({ code: 'P2003' });

    await expect(service.remove('1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('marks a dish as unavailable when stock is zero', async () => {
    prisma.dish.findMany.mockResolvedValue([makeDish({ stock: 0 })]);

    const result = await service.findAllPublic();

    expect(result[0].isAvailable).toBe(false);
  });
});
