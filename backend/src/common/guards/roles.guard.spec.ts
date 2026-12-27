import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import type { AuthUser } from '../interfaces/auth-user.interface';

function makeContext(user?: AuthUser): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  function createGuard(requiredRoles?: string[]) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(requiredRoles),
    } as unknown as Reflector;

    return new RolesGuard(reflector);
  }

  it('allows routes without required roles', () => {
    const guard = createGuard(undefined);

    expect(guard.canActivate(makeContext())).toBe(true);
  });

  it('allows a user with the required role', () => {
    const guard = createGuard(['admin']);

    expect(
      guard.canActivate(
        makeContext({ id: '1', email: 'admin@test.com', role: 'admin' }),
      ),
    ).toBe(true);
  });

  it('rejects a user with another role', () => {
    const guard = createGuard(['admin']);

    expect(() =>
      guard.canActivate(
        makeContext({ id: '1', email: 'client@test.com', role: 'client' }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects an unauthenticated request on a protected role route', () => {
    const guard = createGuard(['courier']);

    expect(() => guard.canActivate(makeContext())).toThrow(ForbiddenException);
  });
});
