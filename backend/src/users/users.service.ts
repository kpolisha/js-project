import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { mapUser } from '../common/utils/mappers';
import { parseId } from '../common/utils/ids';
import { isPrismaError } from '../common/utils/prisma-errors';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return users.map(mapUser);
  }

  async findOne(idRaw: string) {
    const id = parseId(idRaw, 'userId');
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return mapUser(user);
  }

  async remove(idRaw: string) {
    const id = parseId(idRaw, 'userId');
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    try {
      await this.prisma.user.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, 'P2003') || isPrismaError(error, 'P2014')) {
        throw new ConflictException(
          'Нельзя удалить пользователя, у которого есть связанные заказы или адреса',
        );
      }

      throw error;
    }

    return { deleted: true, id: id.toString() };
  }
}
