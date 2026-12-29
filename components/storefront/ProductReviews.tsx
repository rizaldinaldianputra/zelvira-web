'use client';

import { useState, useEffect } from 'react';
import { Star, User, Loader2, ShieldCheck } from 'lucide-react';
import { ReviewService } from '@/services/review.service';
import { Review } from '@/types/review';

interface ProductReviewsProps {
  productId: number;
}

export default function ProductReviews({ productId }: ProductReviewsProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchReviews = async () => {
    try {
      setIsLoading(true);
      const res = await ReviewService.getByProductId(productId);
      setReviews(res.content || []);
    } catch (error) {
      console.error('Failed to fetch reviews:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [productId]);

  const avgRating = reviews.length > 0 
    ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length 
    : 0;

  return (
    <div className="py-12 border-t border-neutral-100">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-10">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-neutral-900 tracking-tight mb-2">Customer Reviews</h2>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <Star 
                  key={i} 
                  size={18} 
                  className={i < Math.floor(avgRating) ? 'fill-yellow-400 text-yellow-400' : 'text-neutral-200'}
                />
              ))}
            </div>
            <span className="text-sm font-semibold text-neutral-500">
              {reviews.length} {reviews.length === 1 ? 'Review' : 'Reviews'}
            </span>
          </div>
        </div>

        <p className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-50 border border-neutral-200 px-3.5 py-2 text-xs font-medium text-neutral-500">
          <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
          Ulasan hanya dapat diberikan setelah pesanan selesai melalui Riwayat Pesanan.
        </p>
      </div>

      <div className="space-y-8">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-neutral-300" size={32} />
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-12 bg-neutral-50 rounded-[2.5rem] border border-dashed border-neutral-200">
            <p className="text-neutral-400 font-medium">Belum ada ulasan produk dari pembeli.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {reviews.map((review) => (
              <motion.div
                key={review.id}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                className="bg-white border border-neutral-100 p-8 rounded-[2rem] shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-pink-50 flex items-center justify-center text-pink-500 font-bold">
                      <User size={20} />
                    </div>
                    <div>
                      <h4 className="font-bold text-neutral-900">{review.userName || 'Anonymous User'}</h4>
                      <p className="text-xs text-neutral-400 font-medium">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex">
                    {[...Array(5)].map((_, i) => (
                      <Star 
                        key={i} 
                        size={14} 
                        className={i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-neutral-100'}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-neutral-600 leading-relaxed italic text-sm">
                  "{review.comment}"
                </p>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
