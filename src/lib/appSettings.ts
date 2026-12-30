import { currentUser } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { isAdminEmail, validateFreeLimit, bonusForToday, effectiveDailyLimit } from '@/lib/admin';
import { FREE_DAILY_LIMIT } from '@/lib/freeLimit';

/**
 * Server-only admin helpers.
 * Admin = signed-in email is in ADMIN_EMAILS (Vercel setting, comma list).
 * Settings live in the AppSetting table. If the table is not there yet
 * (first deploy), we fall back to safe defaults — checks never break.
 */

export async function getAdminUser(): Promise<{ userId: string; email: string } | null> {
  try {
    const user = await currentUser();
    if (!user) return null;
    const email = user.emailAddresses?.[0]?.emailAddress ?? null;
    if (!isAdminEmail(email, process.env.ADMIN_EMAILS)) return null;
    return { userId: user.id, email: email as string };
  } catch {
    return null;
  }
}

async function getSetting(key: string): Promise<string | null> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key } });
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

/** Free checks per day, from admin setting. Default 5. */
export async function getFreeDailyLimit(): Promise<number> {
  return validateFreeLimit(await getSetting('freeDailyLimit')) ?? FREE_DAILY_LIMIT;
}

/** Payment switch for later. No payment gateway is connected yet. */
export async function getPaymentOn(): Promise<boolean> {
  return (await getSetting('paymentOn')) === 'true';
}

export interface UserLimitInfo {
  limit: number;
  blocked: boolean;
}

/** One user's limit today: base limit + today's bonus. Plus blocked flag. */
export async function getUserLimitInfo(userId: string, timeZone: unknown = 'UTC'): Promise<UserLimitInfo> {
  const base = await getFreeDailyLimit();
  try {
    const state = await prisma.userAdminState.findUnique({ where: { userId } });
    return {
      limit: effectiveDailyLimit(base, bonusForToday(state, new Date(), timeZone)),
      blocked: state?.blocked ?? false,
    };
  } catch {
    return { limit: base, blocked: false };
  }
}
