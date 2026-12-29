import Link from 'next/link';
import Logo from '@/components/Logo';
import LandingNav from '@/components/landing/LandingNav';
import LandingFooter from '@/components/landing/LandingFooter';

export default function NotFound() {
  return (
    <>
      <LandingNav />
      <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-4 pb-16 pt-28 text-center sm:px-6">
        <Logo size={48} />
        <p className="mt-6 text-sm font-bold uppercase tracking-widest text-amber-700 dark:text-amber-300">404</p>
        <h1 className="mt-2 text-3xl font-black text-slate-900 dark:text-white">We could not find this page.</h1>
        <p className="mt-3 max-w-md text-slate-700 dark:text-slate-300">The link may be old or typed wrong. Go home, or check a job instead.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-main inline-flex min-h-[44px] items-center rounded-xl px-5 py-2.5 font-bold">Go to home</Link>
          <Link href="/analyzer" className="btn-quiet inline-flex min-h-[44px] items-center rounded-xl px-5 py-2.5 font-bold">Check a job</Link>
        </div>
      </main>
      <LandingFooter />
    </>
  );
}
