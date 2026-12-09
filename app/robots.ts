import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/_next/',
          '/api/',
          '/checkout',
          '/orders',
          '/profile',
          '/addresses',
          '/wishlist',
          '/payment/',
          '/login',
          '/register',
        ],
      },
    ],
    sitemap: 'https://store.zelvira.co.id/sitemap.xml',
  };
}
