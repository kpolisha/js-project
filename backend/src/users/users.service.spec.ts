import { ConflictException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';

const now = new Date('2026-01-01T00:00:00.000Z');

const user = {
  id: 1n,
  email: 'client@test.com',
  passwordHash: 'hash',
  role: 'client',
  createdAt: now,
  updatedAt: now,
};

function createPrismaMock() {
  const prisma: any = {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
  };

  return prisma;
}

describe('UsersService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: UsersService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new UsersService(prisma as unknown as PrismaService);
  });

  it('lists users without password hashes', async () => {
    prisma.user.findMany.mockResolvedValue([user]);

    const result = await service.findAll();

    expect(result).toEqual([
      {
        id: '1',
        email: 'client@test.com',
        role: 'client',
        createdAt: now,
        updatedAt: now,
      },
    ]);
    expect(result[0]).not.toHaveProperty('passwordHash');
  });

  it('throws NotFound for a missing user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.findOne('1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects deleting a user with related orders/addresses', async () => {
    prisma.user.findUnique.mockResolvedValue(user);
    prisma.user.delete.mockRejectedValue({ code: 'P2003' });

    await expect(service.remove('1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('deletes a courier without orders', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...user,
      id: 2n,
      role: 'courier',
    });
    prisma.user.delete.mockResolvedValue({});

    await expect(service.remove('2')).resolves.toEqual({
      deleted: true,
      id: '2',
    });
  });
});
