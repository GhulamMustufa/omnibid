import EvalsClient from './EvalsClient';
import { getEvalData } from '@/lib/evalData';

export const dynamic = 'force-dynamic';

export default function TestResultsPage() {
  const data = getEvalData();
  return <EvalsClient initialSummary={data?.summary ?? null} initialCases={data?.cases ?? []} />;
}
