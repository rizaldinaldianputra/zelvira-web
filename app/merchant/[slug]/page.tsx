"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Store,
  MapPin,
  Package,
  ArrowLeft,
  Star,
  Clock,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  BadgeCheck,
  Search,
  Share2,
  Check,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import ProductCard from "@/components/storefront/ProductCard";
import { MerchantChatDialog } from "@/components/storefront/MerchantChatDialog";
import type { Product } from "@/types/product";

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

type SortOption = "DEFAULT" | "PRICE_ASC" | "PRICE_DESC" | "RATING_DESC";

const PAGE_SIZE = 12;

export default function MerchantStorePage() {
  const { slug } = useParams<{ slug: string }>();
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("DEFAULT");
  const [copiedLink, setCopiedLink] = useState(false);

  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.zelvira.co.id/api";

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    fetch(`${baseUrl}/merchants/slug/${slug}`)
      .then((r) => r.json())
      .then((mJson) => {
        const mData = mJson?.data ?? mJson;
        setMerchant(mData?.id ? mData : null);
        setPage(0);
      })
      .catch(() => setMerchant(null))
      .finally(() => setLoading(false));
  }, [slug, baseUrl]);

  useEffect(() => {
    if (!merchant?.id) return;
    let active = true;
    setLoadingProducts(true);

    const normalize = (list: any[]) =>
      list.map((p: any) => ({
        ...p,
        merchantId: p.merchantId ?? merchant.id,
        merchantName: p.merchantName ?? merchant.name,
        merchantSlug: p.merchantSlug ?? merchant.slug,
        merchantCity: p.merchantCity ?? merchant.cityName,
      }));

    (async () => {
      try {
        const res = await fetch(
          `${baseUrl}/merchants/${merchant.id}/products?page=${page}&size=${PAGE_SIZE}`,
        );
        if (!res.ok) throw new Error("Merchant products endpoint error");
        const pJson = await res.json();
        const pData = pJson?.data ?? pJson;
        if (!Array.isArray(pData?.content)) throw new Error("Invalid products payload");
        if (!active) return;
        const items = normalize(pData.content);
        setProducts(items);
        setTotalPages(Number(pData?.totalPages ?? 1));
        setTotalElements(Number(pData?.totalElements ?? items.length));
      } catch {
        try {
          const fallbackRes = await fetch(`${baseUrl}/v1/products?page=0&size=100`);
          const fbJson = await fallbackRes.json();
          const all: any[] = Array.isArray(fbJson?.content)
            ? fbJson.content
            : Array.isArray(fbJson?.data?.content)
              ? fbJson.data.content
              : [];
          const filtered = normalize(
            all.filter((p: any) => Number(p?.merchantId) === Number(merchant.id)),
          );
          const start = page * PAGE_SIZE;
          if (!active) return;
          setProducts(filtered.slice(start, start + PAGE_SIZE));
          setTotalPages(Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
          setTotalElements(filtered.length);
        } catch {
          if (!active) return;
          setProducts([]);
          setTotalPages(0);
          setTotalElements(0);
        }
      } finally {
        if (active) setLoadingProducts(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [merchant, page, baseUrl]);

  const storeStats = useMemo(() => {
    const rated = products.filter((p: any) => Number(p?.averageRating) > 0);
    const avg =
      rated.length > 0
        ? rated.reduce((s, p: any) => s + Number(p.averageRating), 0) / rated.length
        : 0;
    const totalReviews = products.reduce((s, p: any) => s + Number(p?.reviewCount || 0), 0);
    return {
      avgRating: avg > 0 ? avg.toFixed(1) : "Baru",
      hasRating: avg > 0,
      totalReviews,
    };
  }, [products]);

  const displayedProducts = useMemo(() => {
    let list = [...products];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p: any) =>
          String(p?.name || "")
            .toLowerCase()
            .includes(q) ||
          String(p?.category?.name || "")
            .toLowerCase()
            .includes(q),
      );
    }
    if (sortBy === "PRICE_ASC") {
      list.sort((a: any, b: any) => Number(a?.price || 0) - Number(b?.price || 0));
    } else if (sortBy === "PRICE_DESC") {
      list.sort((a: any, b: any) => Number(b?.price || 0) - Number(a?.price || 0));
    } else if (sortBy === "RATING_DESC") {
      list.sort((a: any, b: any) => Number(b?.averageRating || 0) - Number(a?.averageRating || 0));
    }
    return list;
  }, [products, searchQuery, sortBy]);

  const handleShare = () => {
    if (typeof window === "undefined") return;
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50/70 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8 animate-pulse">
          <div className="h-72 rounded-3xl bg-neutral-200/80 dark:bg-slate-800" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-72 rounded-2xl bg-neutral-200/70 dark:bg-slate-800" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!merchant) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 bg-neutral-50/50 dark:bg-slate-950">
        <div className="max-w-md w-full rounded-3xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 p-10 text-center space-y-4 shadow-sm">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-pink-50 dark:bg-pink-950/40 text-pink-500 flex items-center justify-center">
            <Store className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
            Toko Tidak Ditemukan
          </h1>
          <p className="text-sm text-neutral-500 dark:text-slate-400">
            Toko merchant yang Anda cari mungkin belum aktif atau alamat URL berubah.
          </p>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-pink-600 dark:hover:bg-pink-500 px-5 py-2.5 text-sm font-semibold text-white transition"
          >
            <ArrowLeft size={16} /> Jelajahi Produk Lain
          </Link>
        </div>
      </div>
    );
  }

  const isOfficial = merchant.id === 1;

  return (
    <div className="min-h-screen bg-neutral-50/70 dark:bg-slate-950 pb-20">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 space-y-8">
        {/* Top Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/products"
            className="inline-flex items-center gap-2 rounded-full border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-neutral-700 dark:text-slate-200 hover:border-pink-400 hover:text-pink-600 transition shadow-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Katalog
          </Link>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-neutral-600 dark:text-slate-300 hover:border-pink-400 hover:text-pink-600 transition shadow-xs"
          >
            {copiedLink ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            {copiedLink ? "Tautan Disalin" : "Bagikan Toko"}
          </button>
        </div>

        {/* Store Hero Card */}
        <section className="rounded-3xl overflow-hidden border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 shadow-lg shadow-neutral-200/40 dark:shadow-none">
          {/* Cover Banner */}
          <div className="relative h-48 sm:h-60 lg:h-64 w-full bg-linear-to-r from-pink-600 via-rose-500 to-amber-400 overflow-hidden">
            {merchant.bannerUrl ? (
              <img
                src={merchant.bannerUrl}
                alt={`Banner ${merchant.name}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_20%_20%,white_0%,transparent_40%),radial-gradient(circle_at_80%_70%,white_0%,transparent_35%)]" />
            )}
            <div className="absolute inset-0 bg-linear-to-t from-black/60 via-black/15 to-transparent" />

            {/* Floating Official / Status Pill */}
            <div className="absolute top-4 right-4 flex items-center gap-2">
              {isOfficial && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 text-pink-600 px-3 py-1 text-[11px] font-bold shadow-md backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5" /> Official Store
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold shadow-md backdrop-blur-sm ${
                  merchant.isHolidayMode
                    ? "bg-amber-500/95 text-white"
                    : "bg-emerald-500/95 text-white"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                {merchant.isHolidayMode ? "Sedang Libur" : "Toko Buka"}
              </span>
            </div>
          </div>

          {/* Profile Body */}
          <div className="px-6 pb-7 sm:px-8 sm:pb-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 -mt-14 relative">
              {/* Avatar + Name */}
              <div className="flex flex-col sm:flex-row sm:items-end gap-5 min-w-0">
                <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-3xl border-4 border-white dark:border-slate-900 bg-white dark:bg-slate-800 text-pink-500 flex items-center justify-center shrink-0 overflow-hidden shadow-xl">
                  {merchant.logoUrl ? (
                    <img
                      src={merchant.logoUrl}
                      alt={merchant.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Store className="h-11 w-11" />
                  )}
                </div>

                <div className="space-y-2 min-w-0 pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white truncate">
                      {merchant.name}
                    </h1>
                    <BadgeCheck className="h-5 w-5 text-pink-500 shrink-0" />
                  </div>

                  {merchant.description && (
                    <p className="text-sm text-neutral-500 dark:text-slate-400 max-w-2xl line-clamp-2 leading-relaxed">
                      {merchant.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-neutral-500 dark:text-slate-400 pt-0.5">
                    {(merchant.cityName || merchant.provinceName) && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-pink-500 shrink-0" />
                        {[merchant.cityName, merchant.provinceName].filter(Boolean).join(", ")}
                      </span>
                    )}
                    {merchant.operatingHours && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-pink-500 shrink-0" />
                        {merchant.operatingHours}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action CTA */}
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-pink-600/25 transition active:scale-95"
                >
                  <MessageCircle className="h-4 w-4" /> Chat Toko
                </button>
              </div>
            </div>

            {/* Clean Stats Bar */}
            <div className="mt-7 grid grid-cols-3 divide-x divide-neutral-200/80 dark:divide-white/10 rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-neutral-50/80 dark:bg-slate-800/50 py-4">
              <div className="text-center px-3">
                <p className="inline-flex items-center justify-center gap-1.5 text-lg sm:text-xl font-extrabold text-neutral-900 dark:text-white">
                  <Star
                    className={`h-4 w-4 sm:h-5 sm:w-5 ${storeStats.hasRating ? "fill-amber-400 text-amber-400" : "text-neutral-300"}`}
                  />
                  {storeStats.avgRating}
                </p>
                <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400 mt-0.5">
                  Rating Toko
                </p>
              </div>
              <div className="text-center px-3">
                <p className="text-lg sm:text-xl font-extrabold text-neutral-900 dark:text-white">
                  {storeStats.totalReviews}
                </p>
                <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400 mt-0.5">
                  Total Ulasan
                </p>
              </div>
              <div className="text-center px-3">
                <p className="text-lg sm:text-xl font-extrabold text-neutral-900 dark:text-white">
                  {totalElements}
                </p>
                <p className="text-[11px] font-medium text-neutral-500 dark:text-slate-400 mt-0.5">
                  Produk Aktif
                </p>
              </div>
            </div>
          </div>
        </section>

        <MerchantChatDialog
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          merchantId={merchant.id}
          storeName={merchant.name}
        />

        {/* Products Section */}
        <section className="space-y-6">
          {/* Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-4 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-pink-50 dark:bg-pink-950/40 text-pink-500 flex items-center justify-center">
                <Package className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-neutral-900 dark:text-white">
                  Etalase Produk
                </h2>
                <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                  Menampilkan {displayedProducts.length} dari {totalElements} produk
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari di toko ini..."
                  className="h-10 w-full sm:w-56 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800 pl-9 pr-3 text-xs font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:border-pink-500 focus:outline-none transition"
                />
              </div>

              <div className="relative inline-flex items-center">
                <SlidersHorizontal className="absolute left-3 h-3.5 w-3.5 text-neutral-400 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="h-10 w-full sm:w-auto rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800 pl-8 pr-8 text-xs font-semibold text-neutral-700 dark:text-slate-200 focus:border-pink-500 focus:outline-none transition"
                >
                  <option value="DEFAULT">Urutan Default</option>
                  <option value="PRICE_ASC">Harga Terendah</option>
                  <option value="PRICE_DESC">Harga Tertinggi</option>
                  <option value="RATING_DESC">Rating Tertinggi</option>
                </select>
              </div>
            </div>
          </div>

          {/* Grid */}
          {loadingProducts ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 rounded-2xl bg-white dark:bg-slate-900 border border-neutral-200/70 dark:border-white/10 animate-pulse p-3 space-y-3"
                >
                  <div className="h-44 rounded-xl bg-neutral-200/70 dark:bg-slate-800" />
                  <div className="h-3.5 w-3/4 rounded bg-neutral-200/70 dark:bg-slate-800" />
                  <div className="h-4 w-1/2 rounded bg-neutral-200/70 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-neutral-300 dark:border-white/15 bg-white dark:bg-slate-900/60 py-16 px-6 text-center space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-neutral-100 dark:bg-slate-800 text-neutral-400 flex items-center justify-center">
                <Package className="h-7 w-7" />
              </div>
              <p className="text-sm font-semibold text-neutral-700 dark:text-slate-200">
                {searchQuery ? "Produk tidak ditemukan" : "Belum ada produk di toko ini"}
              </p>
              <p className="text-xs text-neutral-400">
                {searchQuery
                  ? `Tidak ada hasil untuk kata kunci "${searchQuery}".`
                  : "Nantikan koleksi terbaru dari toko ini segera."}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {displayedProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                  <button
                    type="button"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-neutral-700 dark:text-slate-200 disabled:opacity-40 hover:border-pink-500 transition shadow-xs"
                  >
                    <ChevronLeft className="h-4 w-4" /> Sebelumnya
                  </button>

                  {Array.from({ length: totalPages })
                    .slice(0, 7)
                    .map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPage(idx)}
                        className={`h-9 w-9 rounded-xl text-xs font-bold transition ${
                          idx === page
                            ? "bg-pink-600 text-white shadow-md shadow-pink-600/20"
                            : "border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-600 dark:text-slate-300 hover:border-pink-400"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}

                  <button
                    type="button"
                    disabled={page + 1 >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-neutral-700 dark:text-slate-200 disabled:opacity-40 hover:border-pink-500 transition shadow-xs"
                  >
                    Selanjutnya <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
