import { NextResponse } from 'next/server';
import { getEvalData } from '@/lib/evalData';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = getEvalData();
    if (!data) return NextResponse.json({ error: 'Test data not found' }, { status: 404 });
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Failed to load evals:', error);
    return NextResponse.json({ error: 'Could not load test results' }, { status: 500 });
  }
}
