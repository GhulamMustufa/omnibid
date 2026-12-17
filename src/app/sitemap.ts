import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://omnibid.ghulam-mustafa.com';
  const pages = [
    { path: '', priority: 1 },
    { path: '/analyzer', priority: 0.9 },
    { path: '/upwork-scam-job-checker', priority: 0.8 },
    { path: '/freelance-job-checker', priority: 0.8 },
    { path: '/freelance-job-red-flags', priority: 0.8 },
    { path: '/evals', priority: 0.8 },
    { path: '/privacy', priority: 0.3 },
    { path: '/terms', priority: 0.3 },
  ];
  return pages.map(({ path, priority }) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority,
  }));
}
