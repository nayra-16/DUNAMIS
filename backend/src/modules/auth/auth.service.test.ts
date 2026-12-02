import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthTokenType, UserStatus } from '@prisma/client';
import * as encryption from '../../utils/encryption';
import { sha256 } from '../../utils/encryption';

const mocks = vi.hoisted(() => {
  const transaction = {
    authToken: {
      findUnique: vi.fn(),
      deleteMany: vi.fn(),
      create: vi.fn(),
    },
    user: {
      create: vi.fn(),
      update: vi.fn(),
    },
    cart: {
      create: vi.fn(),
    },
    refreshToken: {
      updateMany: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (client: typeof transaction) => Promise<unknown>) =>
      callback(transaction)
    ),
    authToken: {
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    loginHistory: {
      create: vi.fn(),
    },
  };
  return { transaction, prisma };
});

vi.mock('../../config/database', () => ({ default: mocks.prisma }));
vi.mock('./email.service', () => ({
  emailService: {
    assertConfigured: vi.fn(),
    sendVerificationEmail: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
  },
}));

import { AuthService } from './auth.service';
import { emailService } from './email.service';

describe('AuthService one-time authentication tokens', () => {
  const service = new AuthService();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(async callback => callback(mocks.transaction));
  });

  it('creates new registrations pending email verification without creating a session', async () => {
    const user = {
      id: 'pending-user',
      email: 'new-client@example.com',
      firstName: 'New',
      lastName: 'Client',
      phone: '+22890000000',
      avatar: null,
      role: 'CLIENT',
      status: UserStatus.PENDING_VERIFICATION,
      emailVerified: false,
      phoneVerified: false,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mocks.transaction.user.create.mockResolvedValue(user);
    mocks.transaction.cart.create.mockResolvedValue({});
    mocks.transaction.authToken.create.mockResolvedValue({});
    vi.mocked(emailService.sendVerificationEmail).mockResolvedValue();

    const result = await service.register({
      email: user.email,
      password: 'StrongPassword123!',
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      acceptedTerms: true,
    });

    expect(mocks.transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: UserStatus.PENDING_VERIFICATION,
          emailVerified: false,
          legalAcceptedAt: expect.any(Date),
        }),
      })
    );
    expect(emailService.sendVerificationEmail).toHaveBeenCalledWith(
      user.email,
      user.firstName,
      expect.any(String)
    );
    expect(result).not.toHaveProperty('accessToken');
  });

  it('blocks password login for an unverified client even when the password is correct', async () => {
    const user = {
      id: 'pending-user',
      email: 'pending@example.com',
      passwordHash: 'stored-hash',
      role: 'CLIENT',
      status: UserStatus.PENDING_VERIFICATION,
      emailVerified: false,
    };
    mocks.prisma.user.findUnique.mockResolvedValue(user);
    mocks.prisma.loginHistory.create.mockResolvedValue({});
    vi.spyOn(encryption, 'verifyPassword').mockResolvedValue(true);

    await expect(
      service.login({ email: user.email, password: 'StrongPassword123!' })
    ).rejects.toMatchObject({ code: 'ACCOUNT_NOT_VERIFIED' });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('clears phone verification when the profile phone number changes', async () => {
    const currentUser = {
      id: 'client-id',
      email: 'client@example.com',
      firstName: 'Client',
      lastName: 'Test',
      phone: '+22890000000',
      avatar: null,
      role: 'CLIENT',
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mocks.prisma.user.findUnique.mockResolvedValue(currentUser);
    mocks.prisma.user.findFirst.mockResolvedValue(null);
    mocks.prisma.user.update.mockResolvedValue({
      ...currentUser,
      phone: '+22891111111',
      phoneVerified: false,
    });

    await service.updateProfile(currentUser.id, { phone: '+22891111111' });

    expect(mocks.prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          phone: '+22891111111',
          phoneVerified: false,
        }),
      })
    );
  });

  it('verifies an email once and activates a pending account', async () => {
    const token = 'one-time-verification-token';
    const user = {
      id: 'user-id',
      email: 'client@example.com',
      firstName: 'Client',
      lastName: 'Test',
      phone: '+22890000000',
      avatar: null,
      role: 'CLIENT',
      status: UserStatus.PENDING_VERIFICATION,
      emailVerified: false,
      phoneVerified: false,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mocks.transaction.authToken.findUnique.mockResolvedValue({
      id: 'token-id',
      userId: user.id,
      tokenHash: sha256(token),
      type: AuthTokenType.EMAIL_VERIFICATION,
      expiresAt: new Date(Date.now() + 60_000),
      user,
    });
    mocks.transaction.authToken.deleteMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    mocks.transaction.user.update.mockResolvedValue({
      ...user,
      status: UserStatus.ACTIVE,
      emailVerified: true,
    });

    const verified = await service.verifyEmail(token);

    expect(verified.emailVerified).toBe(true);
    expect(verified.status).toBe(UserStatus.ACTIVE);
    expect(mocks.transaction.authToken.deleteMany).toHaveBeenCalledTimes(2);
  });

  it('does not consume an expired verification token', async () => {
    mocks.transaction.authToken.findUnique.mockResolvedValue({
      id: 'expired-token',
      userId: 'user-id',
      tokenHash: sha256('expired'),
      type: AuthTokenType.EMAIL_VERIFICATION,
      expiresAt: new Date(Date.now() - 1_000),
      user: { status: UserStatus.PENDING_VERIFICATION },
    });

    await expect(service.verifyEmail('expired')).rejects.toMatchObject({
      code: 'INVALID_OR_EXPIRED_TOKEN',
    });
    expect(mocks.transaction.authToken.deleteMany).not.toHaveBeenCalled();
    expect(mocks.transaction.user.update).not.toHaveBeenCalled();
  });

  it('rotates a password-reset token and revokes existing sessions', async () => {
    const token = 'one-time-password-reset-token';
    mocks.prisma.authToken.findUnique.mockResolvedValue({
      id: 'reset-token-id',
      userId: 'user-id',
      tokenHash: sha256(token),
      type: AuthTokenType.PASSWORD_RESET,
      expiresAt: new Date(Date.now() + 60_000),
    });
    mocks.transaction.authToken.deleteMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    mocks.transaction.user.update.mockResolvedValue({});
    mocks.transaction.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    await service.resetPassword(token, 'StrongPassword123!');

    expect(mocks.transaction.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'user-id' } })
    );
    expect(mocks.transaction.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-id', revokedAt: null },
      })
    );
  });

  it('rejects a reset token already consumed by another request', async () => {
    mocks.prisma.authToken.findUnique.mockResolvedValue({
      id: 'reset-token-id',
      userId: 'user-id',
      tokenHash: sha256('consumed'),
      type: AuthTokenType.PASSWORD_RESET,
      expiresAt: new Date(Date.now() + 60_000),
    });
    mocks.transaction.authToken.deleteMany.mockResolvedValue({ count: 0 });

    await expect(service.resetPassword('consumed', 'StrongPassword123!')).rejects.toMatchObject({
      code: 'INVALID_OR_EXPIRED_TOKEN',
    });
    expect(mocks.transaction.user.update).not.toHaveBeenCalled();
    expect(mocks.transaction.refreshToken.updateMany).not.toHaveBeenCalled();
  });
});
