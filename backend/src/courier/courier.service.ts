import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/interfaces/auth-user.interface';
import { parseId } from '../common/utils/ids';
import { mapOrder } from '../common/utils/mappers';
import { normalizeOrderStatus } from '../common/utils/status';

const COURIER_ORDER_INCLUDE = {
  orderItems: { include: { dish: true } },
  restaurant: true,
  deliveryAddress: true,
  assignedCourier: true,
  user: true,
};

@Injectable()
export class CourierService {
  constructor(private readonly prisma: PrismaService) {}

  async findAvailable() {
    const orders = await this.prisma.order.findMany({
      where: {
        status: { in: ['paid', 'accepted'] },
        assignedCourierId: null,
      },
      include: COURIER_ORDER_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });

    return orders.map(mapOrder);
  }

  async findMy(userIdRaw: string, statusRaw?: string) {
    const courierId = parseId(userIdRaw, 'courierId');
    const where: Record<string, unknown> = { assignedCourierId: courierId };

    if (statusRaw !== undefined && statusRaw !== '') {
      const status = normalizeOrderStatus(statusRaw);

      if (!status) {
        throw new BadRequestException('Недопустимый статус заказа');
      }

      where.status = status;
    }

    const orders = await this.prisma.order.findMany({
      where,
      include: COURIER_ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return orders.map(mapOrder);
  }

  async accept(user: AuthUser, orderIdRaw: string) {
    const courierId = parseId(user.id, 'courierId');
    const orderId = parseId(orderIdRaw, 'orderId');
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });

    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }

    if (order.assignedCourierId !== null) {
      throw new ConflictException('Заказ уже назначен курьеру');
    }

    if (order.status !== 'paid' && order.status !== 'accepted') {
      throw new BadRequestException('Заказ нельзя принять в доставку');
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        assignedCourierId: courierId,
        status: 'delivering',
      },
      include: COURIER_ORDER_INCLUDE,
    });

    return mapOrder(updated);
  }

  async deliver(user: AuthUser, orderIdRaw: string) {
    const courierId = parseId(user.id, 'courierId');
    const orderId = parseId(orderIdRaw, 'orderId');
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });

    if (!order) {
      throw new NotFoundException('Заказ не найден');
    }

    if (order.assignedCourierId !== courierId) {
      throw new ForbiddenException('Заказ назначен другому курьеру');
    }

    if (order.status !== 'delivering') {
      throw new BadRequestException('Заказ не находится в доставке');
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'delivered' },
      include: COURIER_ORDER_INCLUDE,
    });

    return mapOrder(updated);
  }
}
