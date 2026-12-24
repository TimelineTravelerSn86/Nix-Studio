import type { MetadataRoute } from 'next';
import { getServerEnv } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getServerEnv().SITE_URL.replace(/\/$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/app', '/app/', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
