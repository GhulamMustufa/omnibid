import Link from 'next/link';
import Logo from '@/components/Logo';

export default function LandingFooter() {
  return (
    <footer className="bg-slate-100 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800/80 py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-3 gap-8 mb-10">
          {/* Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg overflow-hidden border border-warning/30 bg-slate-200 dark:bg-slate-800">
                <Logo size={28} />
              </div>
              <span className="font-bold text-slate-900 dark:text-white">OmniBid</span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Check a freelance job before you apply.
              <br />
              Know which jobs deserve your attention.
            </p>
          </div>

          {/* Product links */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Product</div>
            <div className="space-y-2">
              {[
                { label: 'Check a job', href: '/analyzer' },
                { label: 'Upwork Scam Job Checker', href: '/upwork-scam-job-checker' },
                { label: 'Freelance Job Checker', href: '/freelance-job-checker' },
                { label: 'Freelance Job Red Flags', href: '/freelance-job-red-flags' },
                { label: 'Test results', href: '/evals' },
              ].map((l) => (
                <div key={l.label}>
                  <Link href={l.href} className="flex min-h-[44px] items-center text-sm font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* Info links */}
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Info</div>
            <div className="space-y-2">
              {[
                { label: 'FAQ', href: '#faq' },
                { label: 'Privacy', href: '/privacy' },
                { label: 'Terms', href: '/terms' },
                { label: 'Contact: ghulammustafa.mf@gmail.com', href: 'mailto:ghulammustafa.mf@gmail.com' },
                { label: 'GitHub Repository', href: 'https://github.com/GhulamMustufa/omnibid' },
              ].map((l) => (
                <div key={l.label}>
                  <a href={l.href} className="flex min-h-[44px] items-center text-sm font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors" target={l.href.startsWith('http') ? '_blank' : undefined} rel={l.href.startsWith('http') ? 'noopener noreferrer' : undefined}>
                    {l.label}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            © {new Date().getFullYear()} OmniBid. Built for freelancers who value their time.
          </p>
          <Link
            href="/analyzer"
            className="inline-flex min-h-[44px] items-center text-sm px-4 py-2 bg-warning/10 border border-warning/30 text-slate-800 dark:text-warning hover:bg-warning/20 rounded-lg font-semibold transition-colors"
          >
            Check a job →
          </Link>
        </div>
      </div>
    </footer>
  );
}
