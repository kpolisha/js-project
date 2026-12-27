import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { CourierService } from './courier.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';

const now = new Date('2026-01-01T00:00:00.000Z');
const courier: AuthUser = {
  id: '20',
  email: 'courier@test.com',
  role: 'courier',
};

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    orderNumber: 'ORD-1',
    restaurantId: 10n,
    userId: 5n,
    deliveryAddressId: 7n,
    assignedCourierId: null,
    status: 'paid',
    totalPrice: '799.00',
    createdAt: now,
    updatedAt: now,
    orderItems: [],
    ...overrides,
  };
}

function createPrismaMock() {
  const prisma: any = {
    order: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  return prisma;
}

describe('CourierService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: CourierService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new CourierService(prisma as unknown as PrismaService);
  });

  it('lists available paid/accepted orders without a courier', async () => {
    prisma.order.findMany.mockResolvedValue([makeOrder()]);

    const result = await service.findAvailable();

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: { in: ['paid', 'accepted'] },
          assignedCourierId: null,
        },
      }),
    );
    expect(result[0].id).toBe('1');
  });

  it('lists only orders assigned to the current courier', async () => {
    prisma.order.findMany.mockResolvedValue([]);

    await service.findMy('20', 'delivering');

    expect(prisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { assignedCourierId: 20n, status: 'delivering' },
      }),
    );
  });

  it('accepts an available order and moves it to delivering', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder());
    prisma.order.update.mockResolvedValue(
      makeOrder({ assignedCourierId: 20n, status: 'delivering' }),
    );

    const result = await service.accept(courier, '1');

    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1n },
        data: { assignedCourierId: 20n, status: 'delivering' },
      }),
    );
    expect(result).toMatchObject({
      id: '1',
      status: 'delivering',
      assignedCourierId: '20',
    });
  });

  it('rejects accepting an order already assigned to another courier', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrder({ assignedCourierId: 30n, status: 'delivering' }),
    );

    await expect(service.accept(courier, '1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects accepting an order in the wrong status', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrder({ status: 'awaiting_payment' }),
    );

    await expect(service.accept(courier, '1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('marks an accepted order as delivered', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrder({ assignedCourierId: 20n, status: 'delivering' }),
    );
    prisma.order.update.mockResolvedValue(
      makeOrder({ assignedCourierId: 20n, status: 'delivered' }),
    );

    const result = await service.deliver(courier, '1');

    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'delivered' },
      }),
    );
    expect(result.status).toBe('delivered');
    expect(result.statusRu).toBe('доставлен');
  });

  it('forbids delivering an order of another courier', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrder({ assignedCourierId: 30n, status: 'delivering' }),
    );

    await expect(service.deliver(courier, '1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects delivering an order that is not in delivering status', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrder({ assignedCourierId: 20n, status: 'paid' }),
    );

    await expect(service.deliver(courier, '1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
