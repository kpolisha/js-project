import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { CreateReviewDto } from './dto/create-review.dto';
import { parseId } from '../common/utils/ids';
import { mapReview } from '../common/utils/mappers';
import { toMoneyString } from '../common/utils/money';
import { isPrismaError } from '../common/utils/prisma-errors';

const REVIEW_INCLUDE = {
  user: { select: { id: true, email: true } },
  order: { select: { id: true, orderNumber: true } },
};

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async findByRestaurant(restaurantIdRaw: string) {
    const restaurantId = parseId(restaurantIdRaw, 'restaurantId');
    const reviews = await this.prisma.review.findMany({
      where: { restaurantId },
      include: REVIEW_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return reviews.map(mapReview);
  }

  async findMine(userIdRaw: string) {
    const userId = parseId(userIdRaw, 'userId');
    const reviews = await this.prisma.review.findMany({
      where: { userId },
      include: REVIEW_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return reviews.map(mapReview);
  }

  async create(user: AuthUser, dto: CreateReviewDto) {
    const userId = parseId(user.id, 'userId');
    const orderId = parseId(dto.orderId, 'orderId');
    const rating = Number(dto.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Рейтинг должен быть от 1 до 5');
    }

    const order = await this.prisma.order.findUnique({ where: { id: orderId } });

    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }

    if (order.userId !== userId) {
      throw new ForbiddenException('Можно оставить отзыв только на свой заказ');
    }

    if (!order.restaurantId) {
      throw new BadRequestException('У заказа не указан ресторан');
    }

    const existing = await this.prisma.review.findUnique({
      where: { orderId },
    });

    if (existing) {
      throw new ConflictException('Отзыв на этот заказ уже существует');
    }

    const comment = dto.comment?.trim() || null;

    try {
      const review = await this.prisma.$transaction(async (tx) => {
        const created = await tx.review.create({
          data: {
            userId,
            restaurantId: order.restaurantId as bigint,
            orderId,
            rating,
            comment,
          },
          include: REVIEW_INCLUDE,
        });

        await this.recalculateRestaurantRating(
          tx,
          order.restaurantId as bigint,
        );

        return created;
      });

      return mapReview(review);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('Отзыв на этот заказ уже существует');
      }

      throw error;
    }
  }

  async remove(user: AuthUser, reviewIdRaw: string) {
    const userId = parseId(user.id, 'userId');
    const reviewId = parseId(reviewIdRaw, 'reviewId');
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Отзыв не найден');
    }

    if (review.userId !== userId && user.role !== 'admin') {
      throw new ForbiddenException('Можно удалить только свой отзыв');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.review.delete({ where: { id: reviewId } });
      await this.recalculateRestaurantRating(tx, review.restaurantId);
    });

    return { deleted: true, id: reviewId.toString() };
  }

  private async recalculateRestaurantRating(
    tx: {
      review: {
        aggregate: (args: unknown) => Promise<any>;
      };
      restaurant: {
        update: (args: unknown) => Promise<any>;
      };
    },
    restaurantId: bigint,
  ) {
    const aggregate = await tx.review.aggregate({
      where: { restaurantId },
      _avg: { rating: true },
      _count: { _all: true },
    });

    const average = aggregate?._avg?.rating ?? 0;
    const count = aggregate?._count?._all ?? 0;

    await tx.restaurant.update({
      where: { id: restaurantId },
      data: {
        ratingAvg: toMoneyString(Number(average)),
        ratingCount: count,
      },
    });
  }
}
