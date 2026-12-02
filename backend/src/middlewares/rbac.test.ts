import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { requirePermission, requireRole } from './rbac';

function runRoleGuard(userRole: Role, allowedRoles: Role[]) {
  const request = { user: { role: userRole } } as unknown as Request;
  const response = {} as Response;
  const next = vi.fn() as unknown as NextFunction;

  requireRole(...allowedRoles)(request, response, next);
  return next;
}

describe('requireRole exact allowlist', () => {
  it.each([Role.RELAY_AGENT, Role.TECHNICIAN])(
    'rejects peer role %s when it is not explicitly allowed',
    role => {
      expect(() => runRoleGuard(role, [Role.DELIVERY_AGENT])).toThrow(
        expect.objectContaining({ statusCode: 403, code: 'INSUFFICIENT_ROLE' })
      );
    }
  );

  it('does not allow higher roles unless explicitly included', () => {
    expect(() => runRoleGuard(Role.ADMIN, [Role.DELIVERY_AGENT])).toThrow(
      expect.objectContaining({ statusCode: 403, code: 'INSUFFICIENT_ROLE' })
    );
  });

  it('continues for explicitly allowed administrators', () => {
    const next = runRoleGuard(Role.ADMIN, [Role.ADMIN, Role.DELIVERY_AGENT]);

    expect(next).toHaveBeenCalledOnce();
  });
});

describe('requirePermission module permissions', () => {
  it.each([
    [Role.DIRECTION, 'orders.list'],
    [Role.STOCK_MANAGER, 'orders.view'],
    [Role.ACCOUNTANT, 'orders.view'],
    [Role.DIRECTION, 'packages.list'],
    [Role.LOGISTICS_MANAGER, 'packages.update'],
    [Role.DELIVERY_AGENT, 'packages.view'],
  ] as const)('allows %s to use %s', (role, permission) => {
    const request = { user: { role } } as unknown as Request;
    const response = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    requirePermission(permission)(request, response, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it.each([
    [Role.CLIENT, 'orders.list'],
    [Role.RELAY_AGENT, 'packages.update'],
    [Role.TECHNICIAN, 'users.list'],
  ] as const)('rejects %s for %s', (role, permission) => {
    const request = { user: { role } } as unknown as Request;
    const response = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    expect(() =>
      requirePermission(permission)(request, response, next)
    ).toThrow(
      expect.objectContaining({
        statusCode: 403,
        code: 'INSUFFICIENT_PERMISSIONS',
      })
    );
  });
});
