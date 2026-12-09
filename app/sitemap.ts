import type { MetadataRoute } from 'next';

const BASE_URL = 'https://store.zelvira.co.id';
const API_URL = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://api.zelvira.co.id/api';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    '',
    '/products',
    '/categories',
    '/deals',
    '/vouchers',
    '/news',
    '/about',
    '/contact',
    '/faq',
    '/help',
    '/privacy',
    '/terms',
  ].map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/products' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : route === '/products' ? 0.9 : 0.7,
  }));

  try {
    const res = await fetch(`${API_URL}/v1/products?size=100`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const json = await res.json();
      const items = json?.data?.content || json?.content || [];
      const productRoutes: MetadataRoute.Sitemap = items
        .filter((p: any) => p?.slug && p?.isActive !== false)
        .map((p: any) => ({
          url: `${BASE_URL}/products/${p.slug}`,
          lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
          changeFrequency: 'daily' as const,
          priority: 0.8,
        }));
      return [...staticRoutes, ...productRoutes];
    }
  } catch {
    // Fallback to static routes if API is unreachable during build
  }

  return staticRoutes;
}
