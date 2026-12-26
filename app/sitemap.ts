import type { MetadataRoute } from 'next';
import { getServerEnv } from '@/lib/env';
import { DOC_ARTICLES } from '@/content/public';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getServerEnv().SITE_URL.replace(/\/$/, '');

  const staticRoutes = [
    '/',
    '/examples',
    '/docs',
    '/architecture',
    '/about',
    '/changelog',
    '/status',
    '/privacy',
    '/terms',
    '/security',
    '/accessibility',
    '/sign-in',
  ];

  const docRoutes = DOC_ARTICLES.map((d) => `/docs/${d.slug}`);

  return [...staticRoutes, ...docRoutes].map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: route === '/status' ? 'hourly' : 'weekly',
    priority: route === '/' ? 1 : route.startsWith('/docs') ? 0.8 : 0.7,
  }));
}
