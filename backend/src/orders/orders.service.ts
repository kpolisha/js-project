import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { CartItemDto } from './dto/cart-item.dto';
import { QuoteOrderDto } from './dto/quote-order.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { parseId } from '../common/utils/ids';
import {
  roundMoney,
  toDecimal,
  toMoneyNumber,
  toMoneyString,
  ZERO,
} from '../common/utils/money';
import {
  canTransition,
  normalizeOrderStatus,
  OrderStatusValue,
} from '../common/utils/status';
import { parseAddressLine } from '../common/utils/address';
import { mapOrder } from '../common/utils/mappers';

export const FREE_DELIVERY_THRESHOLD = new Decimal(1000);
export const DELIVERY_FEE = new Decimal(199);
export const PROMO_CODES: Record<string, number> = {
  SKIDKA10: 10,
  SKIDKA20: 20,
};
export const GUEST_USER_EMAIL = 'guest@local';

interface NormalizedItem {
  dishId: bigint;
  quantity: number;
}

interface PricedItem extends NormalizedItem {
  dish: {
    id: bigint;
    restaurantId: bigint;
    name: string;
    price: { toString(): string } | string | number;
  };
}

const ORDER_INCLUDE = {
  orderItems: { include: { dish: true } },
  restaurant: true,
  deliveryAddress: true,
  assignedCourier: true,
  user: true,
};

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async quote(dto: QuoteOrderDto) {
    const normalized = this.normalizeItems(dto.items);
    const priced = await this.loadAndPriceDishes(this.prisma, normalized);
    const totals = this.calculateTotals(
      priced.items.map((item) => ({
        quantity: item.quantity,
        price: item.dish.price,
      })),
      dto.promoCode,
    );

    return this.serializeQuote(totals);
  }

  async create(user: AuthUser | undefined, dto: CreateOrderDto) {
    if (user && user.role !== 'client') {
      throw new ForbiddenException(
        'Оформлять заказ могут только клиенты',
      );
    }

    const authenticatedUserId = user ? parseId(user.id, 'userId') : null;
    const normalized = this.normalizeItems(dto.items);

    if (!dto.address && !dto.deliveryAddressId) {
      throw new BadRequestException(
        'Укажите адрес доставки (address или deliveryAddressId)',
      );
    }

    const existingAddressId = dto.deliveryAddressId
      ? parseId(dto.deliveryAddressId, 'deliveryAddressId')
      : null;
    const parsedAddress =
      !existingAddressId && dto.address
        ? parseAddressLine(dto.address)
        : null;

    const order = await this.prisma.$transaction(async (tx) => {
      let userId = authenticatedUserId;

      if (!userId) {
        const guest = await tx.user.upsert({
          where: { email: GUEST_USER_EMAIL },
          update: {},
          create: {
            email: GUEST_USER_EMAIL,
            passwordHash: 'guest-disabled',
            role: 'client',
          },
        });

        userId = guest.id;
      }

      if (existingAddressId) {
        const address = await tx.deliveryAddress.findUnique({
          where: { id: existingAddressId },
        });

        if (!address || address.userId !== userId) {
          throw new NotFoundException('Адрес доставки не найден');
        }
      }

      const priced = await this.loadAndPriceDishes(tx, normalized);
      const totals = this.calculateTotals(
        priced.items.map((item) => ({
          quantity: item.quantity,
          price: item.dish.price,
        })),
        dto.promoCode,
      );

      for (const item of priced.items) {
        const updated = await tx.dish.updateMany({
          where: {
            id: item.dish.id,
            stock: { gte: item.quantity },
          },
          data: { stock: { decrement: item.quantity } },
        });

        if (updated.count !== 1) {
          throw new ConflictException(
            `Недостаточно порций блюда «${item.dish.name}» в наличии`,
          );
        }
      }

      let deliveryAddressId = existingAddressId;

      if (!deliveryAddressId && parsedAddress) {
        const address = await tx.deliveryAddress.upsert({
          where: {
            userId_street_houseNumber: {
              userId,
              street: parsedAddress.street,
              houseNumber: parsedAddress.houseNumber,
            },
          },
          update: {
            city: parsedAddress.city,
            country: parsedAddress.country,
            apartment: parsedAddress.apartment ?? null,
            entrance: parsedAddress.entrance ?? null,
            floor: parsedAddress.floor ?? null,
          },
          create: {
            userId,
            street: parsedAddress.street,
            houseNumber: parsedAddress.houseNumber,
            apartment: parsedAddress.apartment ?? null,
            entrance: parsedAddress.entrance ?? null,
            floor: parsedAddress.floor ?? null,
            city: parsedAddress.city,
            country: parsedAddress.country,
          },
        });

        deliveryAddressId = address.id;
      }

      if (!deliveryAddressId) {
        throw new BadRequestException('Укажите адрес доставки');
      }

      const status: OrderStatusValue =
        dto.payment === 'card' ? 'paid' : 'awaiting_payment';

      return tx.order.create({
        data: {
          orderNumber: this.generateOrderNumber(),
          restaurantId: priced.restaurantId,
          userId,
          deliveryAddressId,
          status,
          totalPrice: toMoneyString(totals.total),
          orderItems: {
            create: priced.items.map((item) => ({
              dishId: item.dish.id,
              quantity: item.quantity,
              priceAtOrder: toMoneyString(item.dish.price),
            })),
          },
        },
        include: ORDER_INCLUDE,
      });
    });

    return mapOrder(order);
  }

  async findAll(user: AuthUser, statusRaw?: string) {
    const where: Record<string, unknown> = {};

    if (statusRaw !== undefined && statusRaw !== '') {
      const status = normalizeOrderStatus(statusRaw);

      if (!status) {
        throw new BadRequestException('Недопустимый статус заказа');
      }

      where.status = status;
    }

    if (user.role === 'client') {
      where.userId = parseId(user.id, 'userId');
    } else if (user.role === 'courier') {
      where.assignedCourierId = parseId(user.id, 'userId');
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return orders.map(mapOrder);
  }

  async findOne(user: AuthUser, idRaw: string) {
    const id = parseId(idRaw, 'orderId');
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });

    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }

    const userId = parseId(user.id, 'userId');
    const isAdmin = user.role === 'admin';
    const isOwner = order.userId === userId;
    const isAssignedCourier =
      user.role === 'courier' && order.assignedCourierId === userId;

    if (!isAdmin && !isOwner && !isAssignedCourier) {
      throw new ForbiddenException('Нет доступа к этому заказу');
    }

    return mapOrder(order);
  }

  async pay(user: AuthUser, idRaw: string) {
    const id = parseId(idRaw, 'orderId');
    const userId = parseId(user.id, 'userId');
    const order = await this.prisma.order.findUnique({ where: { id } });

    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }

    if (order.userId !== userId) {
      throw new ForbiddenException('Можно оплатить только свой заказ');
    }

    if (order.status !== 'awaiting_payment') {
      throw new BadRequestException('Заказ не ожидает оплаты');
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: { status: 'paid' },
      include: ORDER_INCLUDE,
    });

    return mapOrder(updated);
  }

  async updateStatus(idRaw: string, dto: UpdateOrderStatusDto) {
    const id = parseId(idRaw, 'orderId');
    const targetStatus = normalizeOrderStatus(dto.status);

    if (!targetStatus) {
      throw new BadRequestException('Недопустимый статус заказа');
    }

    const order = await this.prisma.order.findUnique({ where: { id } });

    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }

    if (!canTransition(order.status, targetStatus)) {
      throw new BadRequestException(
        `Недопустимый переход статуса: ${order.status} -> ${targetStatus}`,
      );
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: { status: targetStatus },
      include: ORDER_INCLUDE,
    });

    return mapOrder(updated);
  }

  private normalizeItems(items: CartItemDto[]): NormalizedItem[] {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException(
        'Заказ должен содержать хотя бы одно блюдо',
      );
    }

    const grouped = new Map<string, NormalizedItem>();

    for (const item of items) {
      const dishId = parseId(item.dishId, 'dishId');
      const quantity = Number(item.quantity);

      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new BadRequestException(
          'Количество блюда должно быть положительным целым числом',
        );
      }

      const key = dishId.toString();
      const existing = grouped.get(key);

      if (existing) {
        existing.quantity += quantity;
      } else {
        grouped.set(key, { dishId, quantity });
      }
    }

    return [...grouped.values()];
  }

  private async loadAndPriceDishes(
    client: {
      dish: {
        findMany: (args: unknown) => Promise<any[]>;
      };
    },
    normalized: NormalizedItem[],
  ): Promise<{ items: PricedItem[]; restaurantId: bigint }> {
    const dishes = await client.dish.findMany({
      where: { id: { in: normalized.map((item) => item.dishId) } },
      include: { restaurant: true },
    });

    const byId = new Map<string, any>(
      dishes.map((dish) => [dish.id.toString(), dish]),
    );
    const items: PricedItem[] = [];
    let restaurantId: bigint | null = null;

    for (const item of normalized) {
      const dish = byId.get(item.dishId.toString());

      if (!dish) {
        throw new NotFoundException(`Блюдо с id ${item.dishId} не найдено`);
      }

      if (!dish.isActive) {
        throw new BadRequestException(`Блюдо «${dish.name}» недоступно`);
      }

      if (dish.restaurant && !dish.restaurant.isActive) {
        throw new BadRequestException(
          `Ресторан «${dish.restaurant.name}» недоступен`,
        );
      }

      if (dish.stock < item.quantity) {
        throw new BadRequestException(
          `Недостаточно порций блюда «${dish.name}» в наличии`,
        );
      }

      if (restaurantId === null) {
        restaurantId = dish.restaurantId;
      } else if (restaurantId !== dish.restaurantId) {
        throw new BadRequestException(
          'Все блюда заказа должны быть из одного ресторана',
        );
      }

      items.push({
        dishId: item.dishId,
        quantity: item.quantity,
        dish: {
          id: dish.id,
          restaurantId: dish.restaurantId,
          name: dish.name,
          price: dish.price,
        },
      });
    }

    if (restaurantId === null) {
      throw new NotFoundException('Блюда заказа не найдены');
    }

    return { items, restaurantId };
  }

  private calculateTotals(
    items: { quantity: number; price: { toString(): string } | string | number }[],
    promoCode?: string,
  ) {
    const subtotal = roundMoney(
      items.reduce(
        (sum, item) =>
          sum.plus(toDecimal(item.price).times(item.quantity)),
        ZERO,
      ),
    );

    if (!subtotal.greaterThan(0)) {
      throw new BadRequestException('Сумма заказа должна быть больше 0');
    }

    const discount = this.calculateDiscount(subtotal, promoCode);
    const deliveryFee = subtotal.greaterThanOrEqualTo(FREE_DELIVERY_THRESHOLD)
      ? ZERO
      : DELIVERY_FEE;
    const total = roundMoney(subtotal.minus(discount).plus(deliveryFee));

    if (!total.greaterThan(0)) {
      throw new BadRequestException('Сумма заказа должна быть больше 0');
    }

    return {
      subtotal,
      discount,
      deliveryFee,
      total,
    };
  }

  private calculateDiscount(subtotal: Decimal, promoCode?: string): Decimal {
    if (!promoCode || !promoCode.trim()) {
      return ZERO;
    }

    const normalizedCode = promoCode.trim().toUpperCase();
    const percent = PROMO_CODES[normalizedCode];

    if (percent === undefined) {
      throw new BadRequestException('Промокод не найден');
    }

    return roundMoney(subtotal.times(percent).div(100));
  }

  private serializeQuote(totals: {
    subtotal: Decimal;
    discount: Decimal;
    deliveryFee: Decimal;
    total: Decimal;
  }) {
    return {
      subtotal: toMoneyNumber(totals.subtotal),
      discount: toMoneyNumber(totals.discount),
      deliveryFee: toMoneyNumber(totals.deliveryFee),
      total: toMoneyNumber(totals.total),
    };
  }

  private generateOrderNumber(): string {
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    return `ORD-${Date.now().toString(36).toUpperCase()}-${suffix}`;
  }
}
