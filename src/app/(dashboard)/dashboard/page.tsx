import { redirect } from 'next/navigation';

// Dashboard and History showed the same list. There is one place now: My checks.
export default function DashboardPage() {
  redirect('/history');
}
