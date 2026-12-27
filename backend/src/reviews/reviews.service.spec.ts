import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';

const now = new Date('2026-01-01T00:00:00.000Z');
const user: AuthUser = { id: '5', email: 'client@test.com', role: 'client' };

function makeReview(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    userId: 5n,
    restaurantId: 10n,
    orderId: 1n,
    rating: 5,
    comment: 'Отлично',
    createdAt: now,
    user: { id: 5n, email: 'client@test.com' },
    order: { id: 1n, orderNumber: 'ORD-1' },
    ...overrides,
  };
}

function createPrismaMock() {
  const prisma: any = {
    $transaction: jest.fn(async (callback: (tx: any) => unknown) =>
      callback(prisma),
    ),
    order: {
      findUnique: jest.fn(),
    },
    review: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      aggregate: jest.fn(),
    },
    restaurant: {
      update: jest.fn(),
    },
  };

  return prisma;
}

describe('ReviewsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: ReviewsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new ReviewsService(prisma as unknown as PrismaService);
  });

  it('rejects a rating outside 1..5', async () => {
    await expect(
      service.create(user, { orderId: '1', rating: 6 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a review for a missing order', async () => {
    prisma.order.findUnique.mockResolvedValue(null);

    await expect(
      service.create(user, { orderId: '1', rating: 5 }),
    ).rejects.toThrow('Заказ не найден');
  });

  it('rejects a review for another user order', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 1n,
      userId: 77n,
      restaurantId: 10n,
    });

    await expect(
      service.create(user, { orderId: '1', rating: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a second review for the same order', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 1n,
      userId: 5n,
      restaurantId: 10n,
    });
    prisma.review.findUnique.mockResolvedValue(makeReview());

    await expect(
      service.create(user, { orderId: '1', rating: 4 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates a review and recalculates restaurant rating in a transaction', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 1n,
      userId: 5n,
      restaurantId: 10n,
    });
    prisma.review.findUnique.mockResolvedValue(null);
    prisma.review.create.mockResolvedValue(makeReview({ rating: 4 }));
    prisma.review.aggregate.mockResolvedValue({
      _avg: { rating: 4.5 },
      _count: { _all: 2 },
    });
    prisma.restaurant.update.mockResolvedValue({});

    const result = await service.create(user, {
      orderId: '1',
      rating: 4,
      comment: '  Хорошо  ',
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.review.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 5n,
          restaurantId: 10n,
          orderId: 1n,
          rating: 4,
          comment: 'Хорошо',
        },
      }),
    );
    expect(prisma.review.aggregate).toHaveBeenCalledWith({
      where: { restaurantId: 10n },
      _avg: { rating: true },
      _count: { _all: true },
    });
    expect(prisma.restaurant.update).toHaveBeenCalledWith({
      where: { id: 10n },
      data: { ratingAvg: '4.50', ratingCount: 2 },
    });
    expect(result).toMatchObject({
      id: '1',
      rating: 4,
      orderId: '1',
      restaurantId: '10',
    });
  });

  it('maps a unique violation to ConflictException', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 1n,
      userId: 5n,
      restaurantId: 10n,
    });
    prisma.review.findUnique.mockResolvedValue(null);
    prisma.review.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.create(user, { orderId: '1', rating: 5 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('recalculates rating to zero when the last review is deleted', async () => {
    prisma.review.findUnique.mockResolvedValue(makeReview());
    prisma.review.delete.mockResolvedValue(makeReview());
    prisma.review.aggregate.mockResolvedValue({
      _avg: { rating: null },
      _count: { _all: 0 },
    });
    prisma.restaurant.update.mockResolvedValue({});

    await service.remove(user, '1');

    expect(prisma.review.delete).toHaveBeenCalledWith({
      where: { id: 1n },
    });
    expect(prisma.restaurant.update).toHaveBeenCalledWith({
      where: { id: 10n },
      data: { ratingAvg: '0.00', ratingCount: 0 },
    });
  });

  it('forbids deleting another user review', async () => {
    prisma.review.findUnique.mockResolvedValue(makeReview({ userId: 77n }));

    await expect(service.remove(user, '1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('lists reviews of a restaurant', async () => {
    prisma.review.findMany.mockResolvedValue([makeReview()]);

    const result = await service.findByRestaurant('10');

    expect(prisma.review.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { restaurantId: 10n },
      }),
    );
    expect(result[0]).toMatchObject({
      id: '1',
      rating: 5,
      user: { id: '5', email: 'client@test.com' },
    });
  });
});
