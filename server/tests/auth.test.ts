import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@127.0.0.1:5432/swiggy_smartmatch?schema=public';

const { prisma } = await import('../config/prisma.js');
const { AppError } = await import('../middleware/errorHandler.js');
const {
  registerStudent,
  loginStudent,
  requestPasswordReset,
  resetPasswordWithToken,
} = await import('../services/authService.js');
const { authenticate, signAuthToken, AUTH_COOKIE_NAME } = await import('../middleware/auth.js');

test('registerStudent hashes password, prevents duplicate emails, and issues JWT', async () => {
  const users = new Map<string, Record<string, unknown>>();
  const defaultCampus = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'oist-hostel-a',
    institution: 'OIST Bhopal',
    zone: 'Hostel A',
    label: 'OIST Bhopal | Hostel A',
    gateNote: 'Main Gate',
    activeDropsCount: 2,
    activeStudentsCount: 10,
  };

  const origCampusFindFirst = prisma.campus.findFirst;
  const origUserFindUnique = prisma.user.findUnique;
  const origUserCreate = prisma.user.create;

  (prisma.campus as unknown as Record<string, unknown>).findFirst = async () => defaultCampus;
  (prisma.user as unknown as Record<string, unknown>).findUnique = async ({
    where,
  }: {
    where: { email?: string };
  }) => (where.email ? users.get(where.email) ?? null : null);
  (prisma.user as unknown as Record<string, unknown>).create = async ({
    data,
  }: {
    data: Record<string, unknown>;
  }) => {
    const created = {
      id: '22222222-2222-4222-8222-222222222222',
      ...data,
      role: 'STUDENT',
      totalSaved: 0,
      ordersCompleted: 0,
      campus: defaultCampus,
    };
    users.set(String(data.email), created);
    return created;
  };

  try {
    const res = await registerStudent({
      name: 'Aarav Sharma',
      email: 'aarav@oist.edu.in',
      password: 'password123',
    });

    assert.ok(res.token);
    assert.equal(res.user.email, 'aarav@oist.edu.in');

    const stored = users.get('aarav@oist.edu.in')!;
    assert.notEqual(stored.passwordHash, 'password123');
    assert.equal(await bcrypt.compare('password123', String(stored.passwordHash)), true);

    // Duplicate email rejected
    await assert.rejects(
      () =>
        registerStudent({
          name: 'Aarav Duplicate',
          email: 'aarav@oist.edu.in',
          password: 'password123',
        }),
      (err: unknown) => err instanceof AppError && err.code === 'EMAIL_EXISTS'
    );

    // Valid login succeeds
    const loginRes = await loginStudent({
      email: 'aarav@oist.edu.in',
      password: 'password123',
    });
    assert.ok(loginRes.token);

    // Invalid password rejected
    await assert.rejects(
      () =>
        loginStudent({
          email: 'aarav@oist.edu.in',
          password: 'wrong-password',
        }),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_CREDENTIALS'
    );
  } finally {
    (prisma.campus as unknown as Record<string, unknown>).findFirst = origCampusFindFirst;
    (prisma.user as unknown as Record<string, unknown>).findUnique = origUserFindUnique;
    (prisma.user as unknown as Record<string, unknown>).create = origUserCreate;
  }
});

test('requestPasswordReset and resetPasswordWithToken enforce single-use time-limited tokens', async () => {
  const user = {
    id: '33333333-3333-4333-8333-333333333333',
    email: 'student@oist.edu.in',
    passwordHash: await bcrypt.hash('oldpass123', 10),
  };
  const tokens = new Map<
    string,
    { id: string; userId: string; tokenHash: string; expiresAt: Date; usedAt: Date | null }
  >();

  const origUserFind = prisma.user.findUnique;
  const origUserUpdate = prisma.user.update;
  const origResetUpdateMany = prisma.passwordResetToken.updateMany;
  const origResetCreate = prisma.passwordResetToken.create;
  const origResetFind = prisma.passwordResetToken.findUnique;
  const origResetUpdate = prisma.passwordResetToken.update;
  const origTx = prisma.$transaction;

  (prisma.user as unknown as Record<string, unknown>).findUnique = async ({
    where,
  }: {
    where: { email?: string };
  }) => (where.email === user.email ? user : null);
  (prisma.user as unknown as Record<string, unknown>).update = async ({
    data,
  }: {
    data: { passwordHash: string };
  }) => {
    user.passwordHash = data.passwordHash;
    return user;
  };
  (prisma.passwordResetToken as unknown as Record<string, unknown>).updateMany = async () => ({
    count: 0,
  });
  (prisma.passwordResetToken as unknown as Record<string, unknown>).create = async ({
    data,
  }: {
    data: { userId: string; tokenHash: string; expiresAt: Date };
  }) => {
    const rec = { id: 'tok-1', ...data, usedAt: null };
    tokens.set(data.tokenHash, rec);
    return rec;
  };
  (prisma.passwordResetToken as unknown as Record<string, unknown>).findUnique = async ({
    where,
  }: {
    where: { tokenHash: string };
  }) => tokens.get(where.tokenHash) ?? null;
  (prisma.passwordResetToken as unknown as Record<string, unknown>).update = async ({
    where,
    data,
  }: {
    where: { id: string };
    data: { usedAt: Date };
  }) => {
    for (const rec of tokens.values()) {
      if (rec.id === where.id) rec.usedAt = data.usedAt;
    }
    return {};
  };
  (prisma as unknown as Record<string, unknown>).$transaction = async (ops: Promise<unknown>[]) =>
    Promise.all(ops);

  try {
    const reqRes = await requestPasswordReset(user.email);
    assert.equal(reqRes.emailConfigured, false);
    assert.equal(reqRes.accepted, false);

    // Manually insert a valid hashed token to verify resetPasswordWithToken single-use behavior
    const crypto = await import('crypto');
    const rawToken = 'valid-test-reset-token-1234567890';
    const tokenHash = crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
    tokens.set(tokenHash, {
      id: 'tok-manual-1',
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });

    await resetPasswordWithToken(rawToken, 'newpass456');
    assert.equal(await bcrypt.compare('newpass456', user.passwordHash), true);

    // Reusing same token fails
    await assert.rejects(
      () => resetPasswordWithToken(rawToken, 'another789'),
      (err: unknown) => err instanceof AppError && err.code === 'INVALID_RESET_TOKEN'
    );
  } finally {
    (prisma.user as unknown as Record<string, unknown>).findUnique = origUserFind;
    (prisma.user as unknown as Record<string, unknown>).update = origUserUpdate;
    (prisma.passwordResetToken as unknown as Record<string, unknown>).updateMany = origResetUpdateMany;
    (prisma.passwordResetToken as unknown as Record<string, unknown>).create = origResetCreate;
    (prisma.passwordResetToken as unknown as Record<string, unknown>).findUnique = origResetFind;
    (prisma.passwordResetToken as unknown as Record<string, unknown>).update = origResetUpdate;
    (prisma as unknown as Record<string, unknown>).$transaction = origTx;
  }
});

test('authenticate middleware accepts HTTP-only cookie and rejects missing credentials', async () => {
  const token = signAuthToken({
    userId: '44444444-4444-4444-8444-444444444444',
    email: 'cookie@oist.edu.in',
    role: 'STUDENT',
  });

  const origUserFind = prisma.user.findUnique;
  (prisma.user as unknown as Record<string, unknown>).findUnique = async () => ({
    id: '44444444-4444-4444-8444-444444444444',
    email: 'cookie@oist.edu.in',
    role: 'STUDENT',
  });

  try {
    const reqWithCookie = {
      headers: { cookie: `${AUTH_COOKIE_NAME}=${token}` },
    } as unknown as Parameters<typeof authenticate>[0];
    let nextErr: unknown;
    await authenticate(reqWithCookie, {} as Parameters<typeof authenticate>[1], (err?: unknown) => {
      nextErr = err;
    });
    assert.equal(nextErr, undefined);
    assert.equal(reqWithCookie.user?.email, 'cookie@oist.edu.in');

    const reqWithoutAuth = { headers: {} } as unknown as Parameters<typeof authenticate>[0];
    let unauthErr: unknown;
    await authenticate(reqWithoutAuth, {} as Parameters<typeof authenticate>[1], (err?: unknown) => {
      unauthErr = err;
    });
    assert.ok(unauthErr instanceof AppError && unauthErr.statusCode === 401);
  } finally {
    (prisma.user as unknown as Record<string, unknown>).findUnique = origUserFind;
  }
});
