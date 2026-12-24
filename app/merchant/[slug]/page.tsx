'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Store, MapPin, Package } from 'lucide-react';

interface Merchant {
  id: number;
  name: string;
  slug: string;
  description?: string;
  cityName?: string;
  provinceName?: string;
}

interface Product {
  id: number;
  name: string;
  slug: string;
  price?: number;
  basePrice?: number;
  thumbnailUrl?: string;
}

export default function MerchantStorePage() {
  const { slug } = useParams<{ slug: string }>();
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
    (async () => {
      try {
        const mRes = await fetch(`${baseUrl}/merchants/slug/${slug}`);
        const mJson = await mRes.json();
        const mData = mJson?.data ?? mJson;
        setMerchant(mData);

        if (mData?.id) {
          const pRes = await fetch(`${baseUrl}/merchants/${mData.id}/products?page=0&size=24`);
          const pJson = await pRes.json();
          const pData = pJson?.data ?? pJson;
          setProducts(pData?.content || []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-neutral-400">Memuat toko...</div>;
  }

  if (!merchant) {
    return <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-neutral-400">Toko tidak ditemukan.</div>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="rounded-2xl border border-white/10 bg-neutral-900/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-14 w-14 rounded-2xl bg-pink-600/20 text-pink-400 flex items-center justify-center shrink-0">
            <Store className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{merchant.name}</h1>
            {merchant.description && <p className="text-sm text-neutral-400 mt-1">{merchant.description}</p>}
            {(merchant.cityName || merchant.provinceName) && (
              <p className="text-xs text-neutral-400 flex items-center gap-1 mt-2">
                <MapPin className="h-3.5 w-3.5 text-pink-400" />
                {[merchant.cityName, merchant.provinceName].filter(Boolean).join(', ')}
              </p>
            )}
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Package className="h-5 w-5 text-pink-400" /> Produk Toko ({products.length})
        </h2>
        {products.length === 0 ? (
          <p className="text-sm text-neutral-400 py-8 text-center">Belum ada produk di toko ini.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((p) => (
              <Link
                key={p.id}
                href={`/products/${p.slug}`}
                className="rounded-2xl border border-white/10 bg-neutral-900/50 p-3 hover:border-pink-500/50 transition block"
              >
                <div className="aspect-square rounded-xl bg-neutral-800 overflow-hidden mb-3">
                  {p.thumbnailUrl && (
                    <img src={p.thumbnailUrl} alt={p.name} className="h-full w-full object-cover" />
                  )}
                </div>
                <p className="text-sm font-medium text-white line-clamp-2">{p.name}</p>
                <p className="text-sm font-bold text-pink-400 mt-1">
                  Rp {Number(p.price ?? p.basePrice ?? 0).toLocaleString('id-ID')}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
