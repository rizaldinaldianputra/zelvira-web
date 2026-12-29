'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ProductDetail from '@/components/storefront/ProductDetail';
import FeaturedProducts from '@/components/storefront/FeaturedProducts';
import { ProductService } from '@/services/product.service';
import { Product } from '@/types/product';
import ProductReviews from '@/components/storefront/ProductReviews';
import { MerchantChatDialog } from '@/components/storefront/MerchantChatDialog';
import Link from 'next/link';
import { Store, MapPin, MessageCircle, ArrowRight } from 'lucide-react';

export default function ProductPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    const loadProduct = async () => {
      try {
        setIsLoading(true);
        const data = await ProductService.getBySlug(slug);
        setProduct(data);
        if (data && typeof window !== 'undefined') {
          try {
            const key = 'zelixa_recent_views';
            const existing = JSON.parse(localStorage.getItem(key) || '[]');
            const filtered = existing.filter((p: any) => p.id !== data.id);
            const updated = [{
              id: data.id,
              name: data.name,
              slug: data.slug,
              price: data.price,
              imageUrl: data.imageUrl,
              categoryName: (data as any).categoryName || (data as any).category?.name || 'Collection',
              viewedAt: new Date().toISOString()
            }, ...filtered].slice(0, 12);
            localStorage.setItem(key, JSON.stringify(updated));
          } catch (e) {
            // ignore
          }
        }
      } catch (error) {
        console.error('Failed to load product:', error);
      } finally {
        setIsLoading(false);
      }
    };
    if (slug) {
      loadProduct();
    }
  }, [slug]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-pink-500"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <h1 className="text-2xl font-black text-neutral-900 tracking-tight">Product Not Found</h1>
        <p className="text-neutral-500">The product you are looking for does not exist.</p>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <ProductDetail product={product as any} />

      {/* Store Info & Chat Dialog Trigger */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="rounded-2xl border border-neutral-200 bg-slate-50/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 rounded-2xl bg-pink-500/10 text-pink-600 flex items-center justify-center shrink-0">
              <Store className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-neutral-500">Dijual oleh</p>
              <Link
                href={`/merchant/${(product as any).merchantSlug || 'zelvira-official'}`}
                className="font-bold text-base text-neutral-900 hover:text-pink-600 transition inline-flex items-center gap-1 truncate"
              >
                {(product as any).merchantName || 'Zelvira Official'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {(product as any).merchantCity && (
                <p className="text-xs text-neutral-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="h-3 w-3 text-pink-500" /> {(product as any).merchantCity}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/merchant/${(product as any).merchantSlug || 'zelvira-official'}`}
              className="rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-700 hover:border-pink-400 transition"
            >
              Kunjungi Toko
            </Link>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 px-4 py-2.5 text-xs font-semibold text-white transition"
            >
              <MessageCircle className="h-4 w-4" /> Chat Toko
            </button>
          </div>
        </div>
      </div>

      <MerchantChatDialog
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        merchantId={Number((product as any).merchantId || 1)}
        storeName={(product as any).merchantName || 'Zelvira Official'}
        productName={product.name}
        productImage={
          product.thumbnailUrl ||
          product.imageUrl ||
          (Array.isArray(product.images) ? product.images[0] : undefined)
        }
        productPrice={Number(product.price || 0)}
        productSlug={product.slug}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <ProductReviews productId={product.id} />
      </div>

      {/* Related Products */}
      <div className="border-t border-neutral-100 mt-20">
        <FeaturedProducts />
      </div>
    </div>
  );
}
