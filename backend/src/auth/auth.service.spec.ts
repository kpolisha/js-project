jest.mock('@nestjs/jwt', () => ({
  JwtService: class JwtService {},
}));

import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { hashPassword, verifyPassword } from '../common/utils/password';

const now = new Date('2026-01-01T00:00:00.000Z');

function createPrismaMock() {
  const prisma: any = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  return prisma;
}

describe('AuthService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let jwtService: { signAsync: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    prisma = createPrismaMock();
    jwtService = { signAsync: jest.fn().mockResolvedValue('jwt-token') };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as any,
    );
  });

  it('registers a user with a hashed password and returns a token', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }: any) => ({
      id: 1n,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: now,
      updatedAt: now,
    }));

    const result = await service.register({
      email: '  Client@Test.com ',
      password: 'secret123',
    });

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        email: 'client@test.com',
        passwordHash: expect.any(String),
        role: 'client',
      },
    });

    const storedHash =
      prisma.user.create.mock.calls[0][0].data.passwordHash;
    expect(storedHash).not.toBe('secret123');
    expect(await verifyPassword('secret123', storedHash)).toBe(true);
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: '1',
      email: 'client@test.com',
      role: 'client',
    });
    expect(result).toMatchObject({
      accessToken: 'jwt-token',
      tokenType: 'Bearer',
      user: { id: '1', email: 'client@test.com', role: 'client' },
    });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('allows registering courier and admin roles', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }: any) => ({
      id: 2n,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: now,
      updatedAt: now,
    }));

    const courier = await service.register({
      email: 'courier@test.com',
      password: 'secret123',
      role: 'courier',
    });
    const admin = await service.register({
      email: 'admin@test.com',
      password: 'secret123',
      role: 'admin',
    });

    expect(courier.user.role).toBe('courier');
    expect(admin.user.role).toBe('admin');
  });

  it('rejects registration with an existing email', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 1n,
      email: 'client@test.com',
    });

    await expect(
      service.register({
        email: 'client@test.com',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('maps a unique constraint violation to ConflictException', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      service.register({
        email: 'client@test.com',
        password: 'secret123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in with valid credentials', async () => {
    const passwordHash = await hashPassword('secret123');
    prisma.user.findUnique.mockResolvedValue({
      id: 1n,
      email: 'client@test.com',
      passwordHash,
      role: 'client',
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.login({
      email: 'CLIENT@test.com',
      password: 'secret123',
    });

    expect(result.accessToken).toBe('jwt-token');
    expect(result.user.id).toBe('1');
  });

  it('rejects login with a wrong password', async () => {
    const passwordHash = await hashPassword('secret123');
    prisma.user.findUnique.mockResolvedValue({
      id: 1n,
      email: 'client@test.com',
      passwordHash,
      role: 'client',
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.login({ email: 'client@test.com', password: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects login for an unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({ email: 'unknown@test.com', password: 'secret123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns the current user without a password hash', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 1n,
      email: 'client@test.com',
      passwordHash: 'hash',
      role: 'client',
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.me('1');

    expect(result).toMatchObject({
      id: '1',
      email: 'client@test.com',
      role: 'client',
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('rejects /me for a deleted user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.me('1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
