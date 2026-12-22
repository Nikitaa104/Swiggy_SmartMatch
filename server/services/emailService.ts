import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface EmailSendResult {
  delivered: boolean;
  configured: boolean;
  reason?: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_FROM);
}

/**
 * Sends a password reset email using configured SMTP settings (nodemailer).
 * Never pretends an email was sent when SMTP is not configured.
 */
export async function sendPasswordResetEmail(
  recipientEmail: string,
  recipientName: string,
  resetUrl: string
): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    logger.warn('SMTP_HOST/SMTP_FROM not configured; password reset email cannot be delivered');
    return {
      delivered: false,
      configured: false,
      reason: 'SMTP_NOT_CONFIGURED',
    };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 587,
    secure: (env.SMTP_PORT ?? 587) === 465,
    auth:
      env.SMTP_USER && env.SMTP_PASS
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
  });

  try {
    await transporter.sendMail({
      from: env.SMTP_FROM,
      to: recipientEmail,
      subject: 'Reset your Swiggy SmartMatch password',
      text: [
        `Hi ${recipientName},`,
        '',
        'We received a request to reset your Swiggy SmartMatch password.',
        `Reset your password using this link (valid for 15 minutes): ${resetUrl}`,
        '',
        'If you did not request this, you can safely ignore this email.',
      ].join('\n'),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #282C3F;">
          <h2 style="color: #FC8019;">Swiggy SmartMatch</h2>
          <p>Hi ${recipientName},</p>
          <p>We received a request to reset your SmartMatch password. This link is valid for 15 minutes and can only be used once.</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="background: #FC8019; color: #ffffff; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: bold;">
              Reset Password
            </a>
          </p>
          <p style="font-size: 12px; color: #686B78;">If you did not request a password reset, you can safely ignore this email.</p>
        </div>
      `,
    });

    return { delivered: true, configured: true };
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Failed to deliver password reset email via SMTP');
    return {
      delivered: false,
      configured: true,
      reason: 'SMTP_DELIVERY_FAILED',
    };
  }
}
