import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/** Poll for the background proposal draft of one of the user's checks. */
export async function GET(req: NextRequest) {
  const { userId } = await getAuthUser();
  if (!userId) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, error: 'Missing id' }, { status: 400 });
  }
  const opp = await prisma.opportunity.findFirst({
    where: { id, userId },
    select: { proposal: true },
  });
  if (!opp) {
    return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, proposal: opp.proposal });
}
