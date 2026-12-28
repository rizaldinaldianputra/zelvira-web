'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Store, MapPin, Package, ArrowLeft } from 'lucide-react';
import ProductCard from '@/components/storefront/ProductCard';
import type { Product } from '@/types/product';

interface Merchant {
  id: number;
  name: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  cityName?: string;
  provinceName?: string;
}

export default function MerchantStorePage() {
  const { slug } = useParams<{ slug: string }>();
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.zelvira.co.id/api';
    (async () => {
      try {
        const mRes = await fetch(`${baseUrl}/merchants/slug/${slug}`);
        const mJson = await mRes.json();
        const mData = mJson?.data ?? mJson;
        setMerchant(mData?.id ? mData : null);

        if (mData?.id) {
          const pRes = await fetch(`${baseUrl}/merchants/${mData.id}/products?page=0&size=24`);
          const pJson = await pRes.json();
          const pData = pJson?.data ?? pJson;
          const items = (pData?.content || []).map((p: any) => ({
            ...p,
            merchantId: mData.id,
            merchantName: mData.name,
            merchantSlug: mData.slug,
            merchantCity: mData.cityName,
          }));
          setProducts(items);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center text-sm text-neutral-400">
        Memuat toko merchant...
      </div>
    );
  }

  if (!merchant) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center space-y-4">
        <p className="text-sm text-neutral-400">Toko merchant tidak ditemukan.</p>
        <Link href="/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-500 hover:underline">
          <ArrowLeft size={16} /> Kembali ke Produk
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="rounded-3xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/70 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="h-14 w-14 rounded-2xl bg-pink-500/15 text-pink-500 flex items-center justify-center shrink-0 overflow-hidden">
            {merchant.logoUrl ? (
              <img src={merchant.logoUrl} alt={merchant.name} className="h-full w-full object-cover" />
            ) : (
              <Store className="h-7 w-7" />
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">{merchant.name}</h1>
            {merchant.description && (
              <p className="text-sm text-neutral-500 dark:text-slate-400 mt-1">{merchant.description}</p>
            )}
            {(merchant.cityName || merchant.provinceName) && (
              <p className="text-xs text-neutral-500 dark:text-slate-400 flex items-center gap-1 mt-2">
                <MapPin className="h-3.5 w-3.5 text-pink-500" />
                {[merchant.cityName, merchant.provinceName].filter(Boolean).join(', ')}
              </p>
            )}
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
          <Package className="h-5 w-5 text-pink-500" /> Produk Toko ({products.length})
        </h2>
        {products.length === 0 ? (
          <p className="text-sm text-neutral-400 py-10 text-center">Belum ada produk di toko ini.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
