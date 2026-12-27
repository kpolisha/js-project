import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrdersService, GUEST_USER_EMAIL } from './orders.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';

const now = new Date('2026-01-01T00:00:00.000Z');

function makeRestaurant(overrides: Record<string, unknown> = {}) {
  return {
    id: 10n,
    name: 'Тестовый ресторан',
    address: 'ул. Тестовая, 1',
    phone: null,
    isActive: true,
    ratingAvg: '4.50',
    ratingCount: 2,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeDish(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    restaurantId: 10n,
    name: 'Пицца',
    description: 'Вкусная пицца',
    price: '300.00',
    stock: 5,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    restaurant: makeRestaurant(),
    ...overrides,
  };
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    orderNumber: 'ORD-TEST',
    restaurantId: 10n,
    userId: 5n,
    deliveryAddressId: 7n,
    assignedCourierId: null,
    status: 'paid',
    totalPrice: '799.00',
    createdAt: now,
    updatedAt: now,
    restaurant: makeRestaurant(),
    user: {
      id: 5n,
      email: 'client@test.com',
      passwordHash: 'hash',
      role: 'client',
      createdAt: now,
      updatedAt: now,
    },
    deliveryAddress: {
      id: 7n,
      userId: 5n,
      street: 'ул. Ленина',
      houseNumber: '10',
      entrance: null,
      floor: null,
      apartment: '8',
      city: 'Москва',
      country: 'Russia',
      createdAt: now,
      updatedAt: now,
    },
    assignedCourier: null,
    orderItems: [
      {
        id: 1n,
        orderId: 1n,
        dishId: 1n,
        quantity: 2,
        priceAtOrder: '300.00',
        createdAt: now,
        dish: makeDish(),
      },
    ],
    ...overrides,
  };
}

function createPrismaMock() {
  const prisma: any = {
    $transaction: jest.fn(async (callback: (tx: any) => unknown) =>
      callback(prisma),
    ),
    user: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
    dish: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    deliveryAddress: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    order: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };

  return prisma;
}

const clientUser: AuthUser = {
  id: '5',
  email: 'client@test.com',
  role: 'client',
};

describe('OrdersService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: OrdersService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new OrdersService(prisma as unknown as PrismaService);
  });

  describe('quote', () => {
    it('calculates subtotal, discount, delivery fee and total on the server', async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish({ price: '590.00', stock: 10 }),
      ]);

      const quote = await service.quote({
        items: [{ dishId: '1', quantity: 2 }],
        promoCode: 'skidka10',
      });

      expect(quote).toEqual({
        subtotal: 1180,
        discount: 118,
        deliveryFee: 0,
        total: 1062,
      });
    });

    it('adds delivery fee for cheap orders', async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish({ price: '100.00', stock: 10 }),
      ]);

      const quote = await service.quote({
        items: [{ dishId: '1', quantity: 2 }],
      });

      expect(quote).toEqual({
        subtotal: 200,
        discount: 0,
        deliveryFee: 199,
        total: 399,
      });
    });

    it('merges duplicated dish items', async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish({ price: '200.00', stock: 10 }),
      ]);

      const quote = await service.quote({
        items: [
          { dishId: '1', quantity: 2 },
          { dishId: '1', quantity: 3 },
        ],
      });

      expect(quote.subtotal).toBe(1000);
    });

    it('rejects unknown promo codes', async () => {
      prisma.dish.findMany.mockResolvedValue([makeDish()]);

      await expect(
        service.quote({
          items: [{ dishId: '1', quantity: 1 }],
          promoCode: 'UNKNOWN',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects dishes from different restaurants', async () => {
      prisma.dish.findMany.mockResolvedValue([
        makeDish({ id: 1n, restaurantId: 10n }),
        makeDish({
          id: 2n,
          restaurantId: 20n,
          name: 'Бургер',
          restaurant: makeRestaurant({ id: 20n, name: 'Другой' }),
        }),
      ]);

      await expect(
        service.quote({
          items: [
            { dishId: '1', quantity: 1 },
            { dishId: '2', quantity: 1 },
          ],
        }),
      ).rejects.toThrow('Все блюда заказа должны быть из одного ресторана');
    });

    it('rejects an empty cart', async () => {
      await expect(
        service.quote({ items: [] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when requested quantity exceeds stock', async () => {
      prisma.dish.findMany.mockResolvedValue([makeDish({ stock: 1 })]);

      await expect(
        service.quote({ items: [{ dishId: '1', quantity: 2 }] }),
      ).rejects.toThrow('Недостаточно порций');
    });

    it('rejects inactive dishes', async () => {
      prisma.dish.findMany.mockResolvedValue([makeDish({ isActive: false })]);

      await expect(
        service.quote({ items: [{ dishId: '1', quantity: 1 }] }),
      ).rejects.toThrow('недоступно');
    });
  });

  describe('create', () => {
    it('creates an order with server-calculated total and fixed priceAtOrder', async () => {
      prisma.dish.findMany.mockResolvedValue([makeDish({ price: '300.00' })]);
      prisma.dish.updateMany.mockResolvedValue({ count: 1 });
      prisma.deliveryAddress.upsert.mockResolvedValue({
        id: 7n,
        userId: 5n,
        street: 'ул. Ленина',
        houseNumber: '10',
        entrance: null,
        floor: null,
        apartment: '8',
        city: 'Москва',
        country: 'Russia',
        createdAt: now,
        updatedAt: now,
      });
      prisma.order.create.mockImplementation(async ({ data }: any) =>
        makeOrder({
          status: data.status,
          totalPrice: data.totalPrice,
          orderNumber: data.orderNumber,
          orderItems: data.orderItems.create.map((item: any, index: number) => ({
            id: BigInt(index + 1),
            orderId: 1n,
            dishId: item.dishId,
            quantity: item.quantity,
            priceAtOrder: item.priceAtOrder,
            createdAt: now,
            dish: makeDish(),
          })),
        }),
      );

      const result = await service.create(clientUser, {
        items: [{ dishId: '1', quantity: 2 }],
        address: 'ул. Ленина, 10, кв. 8',
        payment: 'card',
      });

      expect(prisma.dish.updateMany).toHaveBeenCalledWith({
        where: { id: 1n, stock: { gte: 2 } },
        data: { stock: { decrement: 2 } },
      });
      expect(prisma.order.create).toHaveBeenCalledTimes(1);
      const createArgs = prisma.order.create.mock.calls[0][0];
      expect(createArgs.data).toMatchObject({
        userId: 5n,
        restaurantId: 10n,
        deliveryAddressId: 7n,
        status: 'paid',
        totalPrice: '799.00',
      });
      expect(createArgs.data.orderItems.create).toEqual([
        { dishId: 1n, quantity: 2, priceAtOrder: '300.00' },
      ]);
      expect(result).toMatchObject({
        id: '1',
        status: 'paid',
        total: 799,
        totalPrice: 799,
      });
    });

    it('keeps the price fixed at order time even if the dish price changes later', async () => {
      prisma.dish.findMany.mockResolvedValue([makeDish({ price: '300.00' })]);
      prisma.dish.updateMany.mockResolvedValue({ count: 1 });
      prisma.deliveryAddress.upsert.mockResolvedValue({
        id: 7n,
        userId: 5n,
        street: 'ул. Ленина',
        houseNumber: '10',
        entrance: null,
        floor: null,
        apartment: null,
        city: 'Москва',
        country: 'Russia',
        createdAt: now,
        updatedAt: now,
      });
      prisma.order.create.mockImplementation(async ({ data }: any) =>
        makeOrder({
          totalPrice: data.totalPrice,
          orderItems: [
            {
              id: 1n,
              orderId: 1n,
              dishId: 1n,
              quantity: 1,
              priceAtOrder: data.orderItems.create[0].priceAtOrder,
              createdAt: now,
              dish: makeDish({ price: '999.00' }),
            },
          ],
        }),
      );

      const created = await service.create(clientUser, {
        items: [{ dishId: '1', quantity: 1 }],
        address: 'ул. Ленина, 10',
        payment: 'cash',
      });

      expect(created.items?.[0].priceAtOrder).toBe(300);
      expect(created.total).toBe(499);
    });

    it('uses a guest user for an unauthenticated order', async () => {
      prisma.user.upsert.mockResolvedValue({
        id: 99n,
        email: GUEST_USER_EMAIL,
        passwordHash: 'guest-disabled',
        role: 'client',
        createdAt: now,
        updatedAt: now,
      });
      prisma.dish.findMany.mockResolvedValue([makeDish({ price: '300.00' })]);
      prisma.dish.updateMany.mockResolvedValue({ count: 1 });
      prisma.deliveryAddress.upsert.mockResolvedValue({
        id: 7n,
        userId: 99n,
        street: 'ул. Ленина',
        houseNumber: '10',
        entrance: null,
        floor: null,
        apartment: null,
        city: 'Москва',
        country: 'Russia',
        createdAt: now,
        updatedAt: now,
      });
      prisma.order.create.mockImplementation(async ({ data }: any) =>
        makeOrder({
          userId: data.userId,
          totalPrice: data.totalPrice,
          orderItems: [],
        }),
      );

      const result = await service.create(undefined, {
        items: [{ dishId: '1', quantity: 2 }],
        address: 'ул. Ленина, 10',
        payment: 'cash',
      });

      expect(prisma.user.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { email: GUEST_USER_EMAIL } }),
      );
      expect(prisma.order.create.mock.calls[0][0].data.userId).toBe(99n);
      expect(result.userId).toBe('99');
    });

    it('rejects non-client users', async () => {
      await expect(
        service.create(
          { id: '6', email: 'courier@test.com', role: 'courier' },
          {
            items: [{ dishId: '1', quantity: 1 }],
            address: 'ул. Ленина, 10',
            payment: 'cash',
          },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects an order without an address', async () => {
      await expect(
        service.create(clientUser, {
          items: [{ dishId: '1', quantity: 1 }],
          payment: 'cash',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an order when stock changed during checkout', async () => {
      prisma.dish.findMany.mockResolvedValue([makeDish({ stock: 5 })]);
      prisma.dish.updateMany.mockResolvedValue({ count: 0 });
      prisma.deliveryAddress.upsert.mockResolvedValue({ id: 7n });

      await expect(
        service.create(clientUser, {
          items: [{ dishId: '1', quantity: 2 }],
          address: 'ул. Ленина, 10',
          payment: 'cash',
        }),
      ).rejects.toThrow('Недостаточно порций');
      expect(prisma.order.create).not.toHaveBeenCalled();
    });

    it('rejects an order with zero total', async () => {
      prisma.dish.findMany.mockResolvedValue([makeDish({ price: '0.00' })]);

      await expect(
        service.create(clientUser, {
          items: [{ dishId: '1', quantity: 1 }],
          address: 'ул. Ленина, 10',
          payment: 'cash',
        }),
      ).rejects.toThrow('Сумма заказа должна быть больше 0');
    });
  });

  describe('pay', () => {
    it('marks an awaiting order as paid', async () => {
      prisma.order.findUnique.mockResolvedValue(
        makeOrder({ status: 'awaiting_payment' }),
      );
      prisma.order.update.mockResolvedValue(makeOrder({ status: 'paid' }));

      const result = await service.pay(clientUser, '1');

      expect(prisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1n },
          data: { status: 'paid' },
        }),
      );
      expect(result.status).toBe('paid');
    });

    it('rejects paying an order that is not awaiting payment', async () => {
      prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'paid' }));

      await expect(service.pay(clientUser, '1')).rejects.toThrow(
        'Заказ не ожидает оплаты',
      );
    });

    it('rejects paying someone else order', async () => {
      prisma.order.findUnique.mockResolvedValue(
        makeOrder({ userId: 77n, status: 'awaiting_payment' }),
      );

      await expect(service.pay(clientUser, '1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('updateStatus', () => {
    it('allows a valid transition and normalizes Russian status', async () => {
      prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'paid' }));
      prisma.order.update.mockResolvedValue(
        makeOrder({ status: 'accepted' }),
      );

      const result = await service.updateStatus('1', { status: 'принят' });

      expect(prisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1n },
          data: { status: 'accepted' },
        }),
      );
      expect(result.status).toBe('accepted');
      expect(result.statusRu).toBe('принят');
    });

    it('rejects an invalid transition', async () => {
      prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'paid' }));

      await expect(
        service.updateStatus('1', { status: 'delivered' }),
      ).rejects.toThrow('Недопустимый переход статуса');
      expect(prisma.order.update).not.toHaveBeenCalled();
    });

    it('rejects an unknown status value', async () => {
      await expect(
        service.updateStatus('1', { status: 'invalid_status' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.order.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('access control', () => {
    it('allows the owner to read an order', async () => {
      prisma.order.findUnique.mockResolvedValue(makeOrder({ userId: 5n }));

      const result = await service.findOne(clientUser, '1');

      expect(result.id).toBe('1');
    });

    it('forbids another client from reading an order', async () => {
      prisma.order.findUnique.mockResolvedValue(makeOrder({ userId: 77n }));

      await expect(service.findOne(clientUser, '1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('filters client orders by user id', async () => {
      prisma.order.findMany.mockResolvedValue([]);

      await service.findAll(clientUser);

      expect(prisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 5n },
        }),
      );
    });
  });
});
