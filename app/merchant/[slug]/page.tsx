'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Store, MapPin, Package, ArrowLeft, Star, Clock, MessageCircle } from 'lucide-react';
import ProductCard from '@/components/storefront/ProductCard';
import type { Product } from '@/types/product';

interface Merchant {
  id: number;
  name: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  bannerUrl?: string;
  cityName?: string;
  provinceName?: string;
  operatingHours?: string;
  isHolidayMode?: boolean;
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
          const pRes = await fetch(`${baseUrl}/merchants/${mData.id}/products?page=0&size=48`);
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

  const storeStats = useMemo(() => {
    const rated = products.filter((p: any) => Number(p?.averageRating) > 0);
    const avg =
      rated.length > 0
        ? rated.reduce((s, p: any) => s + Number(p.averageRating), 0) / rated.length
        : 0;
    const totalReviews = products.reduce((s, p: any) => s + Number(p?.reviewCount || 0), 0);
    return {
      avgRating: avg > 0 ? avg.toFixed(1) : 'Baru',
      totalReviews,
    };
  }, [products]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center text-sm text-neutral-400">
        Memuat etalase toko...
      </div>
    );
  }

  if (!merchant) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center space-y-4">
        <Store className="h-10 w-10 text-neutral-400 mx-auto" />
        <p className="text-sm text-neutral-400">Toko merchant tidak ditemukan atau belum aktif.</p>
        <Link href="/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-500 hover:underline">
          <ArrowLeft size={16} /> Kembali ke Produk
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Store Banner & Profile Card */}
      <div className="rounded-3xl overflow-hidden border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-sm">
        <div className="relative h-44 sm:h-56 w-full bg-gradient-to-r from-pink-600 via-rose-500 to-amber-400">
          {merchant.bannerUrl && (
            <img src={merchant.bannerUrl} alt={merchant.name} className="h-full w-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        </div>

        <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6 -mt-12 relative">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="h-24 w-24 rounded-2xl border-4 border-white dark:border-slate-900 bg-white dark:bg-slate-800 text-pink-500 flex items-center justify-center shrink-0 overflow-hidden shadow-lg">
              {merchant.logoUrl ? (
                <img src={merchant.logoUrl} alt={merchant.name} className="h-full w-full object-cover" />
              ) : (
                <Store className="h-10 w-10" />
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white">
                  {merchant.name}
                </h1>
                {merchant.isHolidayMode && (
                  <span className="rounded-full bg-amber-100 text-amber-700 px-2.5 py-0.5 text-[11px] font-bold">
                    Sedang Libur
                  </span>
                )}
              </div>
              {merchant.description && (
                <p className="text-sm text-neutral-500 dark:text-slate-400 max-w-2xl">
                  {merchant.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500 dark:text-slate-400 pt-1">
                {(merchant.cityName || merchant.provinceName) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-pink-500" />
                    {[merchant.cityName, merchant.provinceName].filter(Boolean).join(', ')}
                  </span>
                )}
                {merchant.operatingHours && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-pink-500" />
                    {merchant.operatingHours}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Store Rating Box */}
            <div className="flex items-center gap-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-white/10 px-4 py-3">
              <div className="text-center">
                <p className="inline-flex items-center gap-1 text-base font-extrabold text-amber-500">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {storeStats.avgRating}
                </p>
                <p className="text-[10px] text-neutral-500">{storeStats.totalReviews} ulasan</p>
              </div>
              <div className="h-8 w-px bg-neutral-200 dark:bg-white/10" />
              <div className="text-center">
                <p className="text-base font-extrabold text-neutral-900 dark:text-white">{products.length}</p>
                <p className="text-[10px] text-neutral-500">Produk</p>
              </div>
            </div>

            <Link
              href={`/chat?merchantId=${merchant.id}&store=${encodeURIComponent(merchant.name)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-pink-600 hover:bg-pink-500 px-4 py-3 text-xs font-bold text-white shadow-md shadow-pink-600/20 transition"
            >
              <MessageCircle className="h-4 w-4" /> Chat Toko
            </Link>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <div>
        <h2 className="text-lg font-bold text-neutral-900 dark:text-white mb-5 flex items-center gap-2">
          <Package className="h-5 w-5 text-pink-500" /> Produk Tersedia ({products.length})
        </h2>
        {products.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/50 py-14 text-center text-sm text-neutral-400">
            Belum ada produk yang tersedia di toko ini.
          </div>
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
