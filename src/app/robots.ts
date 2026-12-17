import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://omnibid.ghulam-mustafa.com';
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/dashboard', '/history', '/profile', '/traces', '/sign-in', '/sign-up', '/success', '/api/'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
