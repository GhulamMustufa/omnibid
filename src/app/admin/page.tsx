import type { Metadata } from 'next';
import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getAdminUser, getFreeDailyLimit, getPaymentOn, setSetting } from '@/lib/appSettings';
import { validateFreeLimit, bonusForToday, estimatedAiCostUsd } from '@/lib/admin';
import { startOfUtcDay } from '@/lib/freeLimit';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

/** Every action checks admin again on the server. Never trust the page. */
async function requireAdmin() {
  const admin = await getAdminUser();
  if (!admin) throw new Error('Not allowed.');
  return admin;
}

async function saveFreeLimit(formData: FormData) {
  'use server';
  await requireAdmin();
  const limit = validateFreeLimit(String(formData.get('freeDailyLimit') ?? ''));
  if (limit === null) return;
  await setSetting('freeDailyLimit', String(limit));
  revalidatePath('/admin');
}

async function savePaymentSwitch(formData: FormData) {
  'use server';
  await requireAdmin();
  await setSetting('paymentOn', formData.get('paymentOn') === 'on' ? 'true' : 'false');
  revalidatePath('/admin');
}

async function giveBonus(formData: FormData) {
  'use server';
  await requireAdmin();
  const userId = String(formData.get('userId') ?? '');
  if (!userId) return;
  const today = new Date().toISOString().slice(0, 10);
  const existing = await prisma.userAdminState.findUnique({ where: { userId } });
  const currentBonus = bonusForToday(existing);
  await prisma.userAdminState.upsert({
    where: { userId },
    create: { userId, bonusChecks: 5, bonusDate: today },
    update: { bonusChecks: currentBonus + 5, bonusDate: today },
  });
  revalidatePath('/admin');
}

async function toggleBlocked(formData: FormData) {
  'use server';
  await requireAdmin();
  const userId = String(formData.get('userId') ?? '');
  if (!userId) return;
  const existing = await prisma.userAdminState.findUnique({ where: { userId } });
  await prisma.userAdminState.upsert({
    where: { userId },
    create: { userId, blocked: true },
    update: { blocked: !(existing?.blocked ?? false) },
  });
  revalidatePath('/admin');
}

export default async function AdminPage() {
  const admin = await getAdminUser();
  if (!admin) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-black">Admin</h1>
        <p className="mt-4">This page is only for the OmniBid admin. Please sign in with the admin email.</p>
        <p className="mt-4"><Link href="/" className="underline">← OmniBid home</Link></p>
      </main>
    );
  }

  const [freeLimit, paymentOn, totalChecks, checksToday, checkUsers, profileUsers, states] =
    await Promise.all([
      getFreeDailyLimit(),
      getPaymentOn(),
      prisma.opportunity.count({ where: { status: 'DECIDED' } }),
      prisma.opportunity.count({
        where: { status: 'DECIDED', createdAt: { gte: startOfUtcDay() } },
      }),
      prisma.opportunity.groupBy({
        by: ['userId'],
        where: { userId: { not: null }, status: 'DECIDED' },
        _count: { _all: true },
        orderBy: { _count: { userId: 'desc' } },
        take: 20,
      }),
      prisma.freelancerProfile.findMany({
        where: { userId: { not: null } },
        select: { userId: true },
        distinct: ['userId'],
      }),
      prisma.userAdminState.findMany(),
    ]);

  const todayByUser = await prisma.opportunity.groupBy({
    by: ['userId'],
    where: { userId: { not: null }, status: 'DECIDED', createdAt: { gte: startOfUtcDay() } },
    _count: { _all: true },
  });
  const todayMap = new Map<string | null, number>(todayByUser.map((r: { userId: string | null; _count: { _all: number } }) => [r.userId, r._count._all]));
  const stateMap = new Map<string, { userId: string; bonusChecks: number; bonusDate: string | null; blocked: boolean }>(states.map((s: { userId: string; bonusChecks: number; bonusDate: string | null; blocked: boolean }) => [s.userId, s]));
  const allUserIds = new Set<string>([
    ...checkUsers.map((r: { userId: string | null }) => r.userId as string),
    ...profileUsers.map((r: { userId: string | null }) => r.userId as string),
  ]);

  const card = 'rounded-2xl border border-slate-200 p-5 dark:border-slate-800';
  const btn = 'rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950';
  const smallBtn = 'rounded-full border border-slate-300 px-3 py-1 text-sm font-semibold dark:border-slate-700';

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link href="/" className="text-sm underline">← OmniBid home</Link>
      <h1 className="mt-6 text-3xl font-black">Admin</h1>
      <p className="mt-2 text-sm text-slate-500">Signed in as {admin.email}. Only you can see this page.</p>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}><p className="text-sm text-slate-500">Total users</p><p className="mt-1 text-3xl font-black">{allUserIds.size}</p></div>
        <div className={card}><p className="text-sm text-slate-500">Checks today</p><p className="mt-1 text-3xl font-black">{checksToday}</p></div>
        <div className={card}><p className="text-sm text-slate-500">Total checks</p><p className="mt-1 text-3xl font-black">{totalChecks}</p></div>
        <div className={card}><p className="text-sm text-slate-500">Estimated AI cost</p><p className="mt-1 text-3xl font-black">${estimatedAiCostUsd(totalChecks).toFixed(2)}</p><p className="text-xs text-slate-500">Estimate only, about $0.007 per check.</p></div>
      </section>

      <section className={`${card} mt-6`}>
        <h2 className="text-xl font-bold">Free checks per day</h2>
        <p className="mt-1 text-sm text-slate-500">Now: {freeLimit} free checks a day for every signed-in user. Change it here, no code needed. Pick 1 to 100.</p>
        <form action={saveFreeLimit} className="mt-4 flex flex-wrap items-center gap-3">
          <input name="freeDailyLimit" type="number" min={1} max={100} defaultValue={freeLimit} className="w-28 rounded-xl border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-transparent" />
          <button type="submit" className={btn}>Save limit</button>
        </form>
      </section>

      <section className={`${card} mt-6`}>
        <h2 className="text-xl font-bold">Payment switch (for later)</h2>
        <p className="mt-1 text-sm text-slate-500">No payment is connected yet. This switch only saves your choice for later.</p>
        <form action={savePaymentSwitch} className="mt-4 flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input name="paymentOn" type="checkbox" defaultChecked={paymentOn} className="h-5 w-5" />
            Payment on
          </label>
          <button type="submit" className={btn}>Save switch</button>
        </form>
      </section>

      <section className={`${card} mt-6`}>
        <h2 className="text-xl font-bold">Recent users</h2>
        <p className="mt-1 text-sm text-slate-500">Give +5 checks for today, or pause a user who misuses the tool.</p>
        {checkUsers.length === 0 ? (
          <p className="mt-4 text-sm">No checks yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {checkUsers.map((row: { userId: string | null; _count: { _all: number } }) => {
              const userId = row.userId as string;
              const state = stateMap.get(userId);
              const bonus = bonusForToday(state);
              return (
                <li key={userId} className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="min-w-0 flex-1 break-all text-sm">
                    <span className="font-semibold">{userId}</span>
                    <span className="block text-slate-500">
                      {todayMap.get(userId) ?? 0} checks today · {row._count._all} total
                      {bonus > 0 ? ` · +${bonus} bonus today` : ''}
                      {state?.blocked ? ' · paused' : ''}
                    </span>
                  </span>
                  <form action={giveBonus}>
                    <input type="hidden" name="userId" value={userId} />
                    <button type="submit" className={smallBtn}>+5 checks today</button>
                  </form>
                  <form action={toggleBlocked}>
                    <input type="hidden" name="userId" value={userId} />
                    <button type="submit" className={smallBtn}>{state?.blocked ? 'Unpause user' : 'Pause user'}</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
