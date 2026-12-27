import { ConflictException, NotFoundException } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { PrismaService } from '../prisma/prisma.service';

const now = new Date('2026-01-01T00:00:00.000Z');

function makeRestaurant(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    name: 'Вкусно',
    address: 'ул. Ленина, 1',
    phone: '+79990000000',
    isActive: true,
    ratingAvg: '4.50',
    ratingCount: 2,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createPrismaMock() {
  const prisma: any = {
    restaurant: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    dish: {
      findMany: jest.fn(),
    },
  };

  return prisma;
}

describe('RestaurantsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: RestaurantsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new RestaurantsService(prisma as unknown as PrismaService);
  });

  it('returns only active restaurants by default', async () => {
    prisma.restaurant.findMany.mockResolvedValue([makeRestaurant()]);

    const result = await service.findAll();

    expect(prisma.restaurant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isActive: true } }),
    );
    expect(result[0]).toMatchObject({
      id: '1',
      name: 'Вкусно',
      ratingAvg: 4.5,
      ratingCount: 2,
    });
  });

  it('returns all restaurants including inactive for admin', async () => {
    prisma.restaurant.findMany.mockResolvedValue([]);

    await service.findAll(true);

    expect(prisma.restaurant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('returns a restaurant with active dishes', async () => {
    prisma.restaurant.findUnique.mockResolvedValue({
      ...makeRestaurant(),
      dishes: [
        {
          id: 2n,
          restaurantId: 1n,
          name: 'Пицца',
          description: null,
          price: '500.00',
          stock: 3,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
      ],
    });

    const result = await service.findOne('1');

    expect(result.dishes).toHaveLength(1);
    expect(result.dishes[0]).toMatchObject({
      id: '2',
      title: 'Пицца',
      price: 500,
      isAvailable: true,
    });
  });

  it('throws NotFound for a missing restaurant', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(null);

    await expect(service.findOne('999')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a duplicate restaurant name regardless of case', async () => {
    prisma.restaurant.findFirst.mockResolvedValue(makeRestaurant());

    await expect(
      service.create({
        name: '  вкусно ',
        address: 'ул. Новая, 2',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.restaurant.create).not.toHaveBeenCalled();
  });

  it('creates a restaurant with trimmed fields', async () => {
    prisma.restaurant.findFirst.mockResolvedValue(null);
    prisma.restaurant.create.mockImplementation(async ({ data }: any) =>
      makeRestaurant({
        name: data.name,
        address: data.address,
        phone: data.phone,
        isActive: data.isActive,
        ratingAvg: '0.00',
        ratingCount: 0,
      }),
    );

    const result = await service.create({
      name: '  Новая точка ',
      address: ' ул. Мира, 5 ',
      phone: ' ',
    });

    expect(prisma.restaurant.create).toHaveBeenCalledWith({
      data: {
        name: 'Новая точка',
        address: 'ул. Мира, 5',
        phone: null,
        isActive: true,
      },
    });
    expect(result).toMatchObject({
      id: '1',
      name: 'Новая точка',
      address: 'ул. Мира, 5',
      phone: null,
      ratingAvg: 0,
      ratingCount: 0,
    });
  });

  it('maps a database unique violation to ConflictException', async () => {
    prisma.restaurant.findFirst.mockResolvedValue(null);
    prisma.restaurant.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.create({ name: 'Вкусно', address: 'ул. Ленина, 1' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('checks another restaurant when updating the name', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(makeRestaurant());
    prisma.restaurant.findFirst.mockResolvedValue(makeRestaurant({ id: 2n }));

    await expect(
      service.update('1', { name: 'Другое имя' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.restaurant.findFirst).toHaveBeenCalledWith({
      where: {
        name: { equals: 'Другое имя', mode: 'insensitive' },
        NOT: { id: 1n },
      },
    });
  });

  it('updates only provided fields', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(makeRestaurant());
    prisma.restaurant.update.mockResolvedValue(
      makeRestaurant({ isActive: false }),
    );

    const result = await service.update('1', { isActive: false });

    expect(prisma.restaurant.update).toHaveBeenCalledWith({
      where: { id: 1n },
      data: { isActive: false },
    });
    expect(result.isActive).toBe(false);
  });

  it('rejects deleting a restaurant with related records', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(makeRestaurant());
    prisma.restaurant.delete.mockRejectedValue({ code: 'P2003' });

    await expect(service.remove('1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('deletes a restaurant', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(makeRestaurant());
    prisma.restaurant.delete.mockResolvedValue(makeRestaurant());

    await expect(service.remove('1')).resolves.toEqual({
      deleted: true,
      id: '1',
    });
  });

  it('returns dishes of a restaurant', async () => {
    prisma.restaurant.findUnique.mockResolvedValue(makeRestaurant());
    prisma.dish.findMany.mockResolvedValue([
      {
        id: 2n,
        restaurantId: 1n,
        name: 'Бургер',
        description: 'Описание',
        price: '350.00',
        stock: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const result = await service.findDishes('1');

    expect(prisma.dish.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { restaurantId: 1n, isActive: true },
      }),
    );
    expect(result[0]).toMatchObject({
      id: '2',
      title: 'Бургер',
      price: 350,
      isAvailable: false,
    });
  });
});
