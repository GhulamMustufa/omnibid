import { MetadataRoute } from 'next';

const PRIVATE = ['/dashboard', '/history', '/profile', '/traces', '/sign-in', '/sign-up', '/success', '/admin', '/api/'];
// AI tools may read public pages so they describe OmniBid correctly.
// Private/app pages stay blocked for every crawler, AI included.
const AI_CRAWLERS = ['GPTBot', 'ChatGPT-User', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'Bingbot'];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://omnibid.ghulam-mustafa.com';
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      ...AI_CRAWLERS.map((userAgent) => ({ userAgent, allow: '/', disallow: PRIVATE })),
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
