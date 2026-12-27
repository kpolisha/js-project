import { ConflictException, NotFoundException } from '@nestjs/common';
import { AddressesService } from './addresses.service';
import { PrismaService } from '../prisma/prisma.service';

const now = new Date('2026-01-01T00:00:00.000Z');

const address = {
  id: 1n,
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
};

function createPrismaMock() {
  const prisma: any = {
    deliveryAddress: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  return prisma;
}

describe('AddressesService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: AddressesService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new AddressesService(prisma as unknown as PrismaService);
  });

  it('lists only addresses of the current user', async () => {
    prisma.deliveryAddress.findMany.mockResolvedValue([address]);

    const result = await service.findAll('5');

    expect(prisma.deliveryAddress.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 5n } }),
    );
    expect(result[0]).toMatchObject({ id: '1', userId: '5' });
  });

  it('creates an address with default country', async () => {
    prisma.deliveryAddress.create.mockImplementation(async ({ data }: any) => ({
      ...address,
      ...data,
    }));

    const result = await service.create('5', {
      street: ' ул. Ленина ',
      houseNumber: ' 10 ',
      apartment: '8',
      city: ' Москва ',
    });

    expect(prisma.deliveryAddress.create).toHaveBeenCalledWith({
      data: {
        userId: 5n,
        street: 'ул. Ленина',
        houseNumber: '10',
        entrance: null,
        floor: null,
        apartment: '8',
        city: 'Москва',
        country: 'Russia',
      },
    });
    expect(result.id).toBe('1');
  });

  it('maps a duplicate address to ConflictException', async () => {
    prisma.deliveryAddress.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.create('5', {
        street: 'ул. Ленина',
        houseNumber: '10',
        city: 'Москва',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not expose another user address', async () => {
    prisma.deliveryAddress.findFirst.mockResolvedValue(null);

    await expect(service.findOne('5', '1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.deliveryAddress.findFirst).toHaveBeenCalledWith({
      where: { id: 1n, userId: 5n },
    });
  });

  it('rejects deleting an address used by orders', async () => {
    prisma.deliveryAddress.findFirst.mockResolvedValue(address);
    prisma.deliveryAddress.delete.mockRejectedValue({ code: 'P2003' });

    await expect(service.remove('5', '1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('updates an address', async () => {
    prisma.deliveryAddress.findFirst.mockResolvedValue(address);
    prisma.deliveryAddress.update.mockResolvedValue({
      ...address,
      apartment: '12',
    });

    const result = await service.update('5', '1', { apartment: ' 12 ' });

    expect(prisma.deliveryAddress.update).toHaveBeenCalledWith({
      where: { id: 1n },
      data: { apartment: '12' },
    });
    expect(result.apartment).toBe('12');
  });
});
