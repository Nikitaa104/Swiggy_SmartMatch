import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { signAuthToken } from '../middleware/auth.js';
import { mapUserToProfile } from '../utils/mappers.js';
import { isSmtpConfigured, sendPasswordResetEmail } from './emailService.js';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  campusId?: string; // campus slug or UUID
  hostel?: string;
  year?: string;
  preferredBudget?: number;
  vegOnly?: boolean;
  favoriteCategories?: string[];
}

export interface LoginInput {
  email: string;
  password: string;
}

export async function registerStudent(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const campus = input.campusId
    ? await prisma.campus.findFirst({
        where: {
          OR: [{ slug: input.campusId }, { id: isUuid(input.campusId) ? input.campusId : undefined }],
        },
      })
    : await prisma.campus.findFirst({ orderBy: { createdAt: 'asc' } });

  if (!campus) {
    throw new AppError('Selected campus was not found.', 404, 'CAMPUS_NOT_FOUND');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      passwordHash,
      name: input.name.trim(),
      campusId: campus.id,
      hostel: input.hostel?.trim() || 'Campus Hostel',
      year: input.year?.trim() || '1st Year · B.Tech',
      preferredBudget: input.preferredBudget ?? 220,
      vegOnly: input.vegOnly ?? false,
      favoriteCategories: input.favoriteCategories ?? ['Momos', 'Burgers'],
    },
    include: { campus: true },
  });

  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    token,
    user: mapUserToProfile(user),
  };
}

export async function loginStudent(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: { campus: true },
  });

  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    token,
    user: mapUserToProfile(user),
  };
}

export async function getStudentProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { campus: true },
  });
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  return mapUserToProfile(user);
}

export async function updateStudentProfile(
  userId: string,
  partial: {
    name?: string;
    campusId?: string;
    hostel?: string;
    year?: string;
    preferredBudget?: number;
    vegOnly?: boolean;
    favoriteCategories?: string[];
  }
) {
  let resolvedCampusId: string | undefined;
  if (partial.campusId) {
    const campus = await prisma.campus.findFirst({
      where: {
        OR: [
          { slug: partial.campusId },
          { id: isUuid(partial.campusId) ? partial.campusId : undefined },
        ],
      },
    });
    if (!campus) {
      throw new AppError('Selected campus not found.', 404, 'CAMPUS_NOT_FOUND');
    }
    resolvedCampusId = campus.id;
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(partial.name !== undefined ? { name: partial.name.trim() } : {}),
      ...(resolvedCampusId ? { campusId: resolvedCampusId } : {}),
      ...(partial.hostel !== undefined ? { hostel: partial.hostel.trim() } : {}),
      ...(partial.year !== undefined ? { year: partial.year.trim() } : {}),
      ...(partial.preferredBudget !== undefined ? { preferredBudget: partial.preferredBudget } : {}),
      ...(partial.vegOnly !== undefined ? { vegOnly: partial.vegOnly } : {}),
      ...(partial.favoriteCategories !== undefined
        ? { favoriteCategories: partial.favoriteCategories }
        : {}),
    },
    include: { campus: true },
  });

  return mapUserToProfile(updated);
}

export async function completeOnboarding(
  userId: string,
  input: {
    campusId: string;
    hostel: string;
    year?: string;
    preferredBudget?: number;
    vegOnly?: boolean;
    favoriteCategories?: string[];
  }
) {
  const campus = await prisma.campus.findFirst({
    where: {
      OR: [{ slug: input.campusId }, { id: isUuid(input.campusId) ? input.campusId : undefined }],
    },
  });
  if (!campus) {
    throw new AppError('Selected campus not found.', 404, 'CAMPUS_NOT_FOUND');
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      campusId: campus.id,
      hostel: input.hostel.trim(),
      year: input.year?.trim() || '1st Year · B.Tech',
      preferredBudget: input.preferredBudget ?? 220,
      vegOnly: input.vegOnly ?? false,
      favoriteCategories:
        input.favoriteCategories && input.favoriteCategories.length > 0
          ? input.favoriteCategories
          : ['Momos', 'Burgers'],
      onboardingCompleted: true,
      onboardingCompletedAt: new Date(),
    },
    include: { campus: true },
  });

  return mapUserToProfile(updated);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CREDENTIALS');
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes

function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export async function requestPasswordReset(email: string): Promise<{
  accepted: boolean;
  emailConfigured: boolean;
  message: string;
}> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  const emailConfigured = isSmtpConfigured();

  if (!user) {
    // Always return generic confirmation to avoid email enumeration
    return {
      accepted: true,
      emailConfigured,
      message: emailConfigured
        ? 'If an account exists for that email, a password reset link has been sent.'
        : 'Password reset email service is not configured (SMTP_HOST/SMTP_FROM). Contact your administrator.',
    };
  }

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  const resetUrl = `${env.APP_URL.replace(/\/+$/, '')}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;
  const sendResult = await sendPasswordResetEmail(user.email, user.name, resetUrl);

  if (!sendResult.configured) {
    return {
      accepted: false,
      emailConfigured: false,
      message:
        'Password reset email could not be sent because SMTP_HOST and SMTP_FROM are not configured.',
    };
  }

  return {
    accepted: true,
    emailConfigured: true,
    message: 'If an account exists for that email, a password reset link has been sent.',
  };
}

export async function resetPasswordWithToken(token: string, newPassword: string): Promise<void> {
  const tokenHash = hashResetToken(token.trim());
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.usedAt !== null || record.expiresAt.getTime() < Date.now()) {
    throw new AppError('Reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);
}
