'use client';

import { useMemo, useState, useEffect } from 'react';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, Heart, Loader2, Store, MapPin, CheckCircle2 } from 'lucide-react';
import { useCart } from '@/contexts/CartContext';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { formatImageUrl } from '@/lib/url-utils';
import type { CartItemResponse } from '@/types/cart';

interface MerchantCartGroup {
  merchantId: number;
  merchantName: string;
  merchantSlug: string;
  merchantCity?: string;
  items: CartItemResponse[];
  subtotal: number;
  itemCount: number;
}

export default function CartPage() {
  const { cartItems, updateQuantity, removeFromCart, isLoading } = useCart();

  const groups = useMemo<MerchantCartGroup[]>(() => {
    const map = new Map<number, MerchantCartGroup>();
    cartItems.forEach((item) => {
      const mId = item.merchantId || 1;
      if (!map.has(mId)) {
        map.set(mId, {
          merchantId: mId,
          merchantName: item.merchantName || 'Zelvira Official',
          merchantSlug: item.merchantSlug || 'zelvira-official',
          merchantCity: item.merchantCity,
          items: [],
          subtotal: 0,
          itemCount: 0,
        });
      }
      const g = map.get(mId)!;
      g.items.push(item);
      g.subtotal += Number(item.discountPrice || item.price || 0) * item.quantity;
      g.itemCount += item.quantity;
    });
    return Array.from(map.values());
  }, [cartItems]);

  const [selectedMerchantId, setSelectedMerchantId] = useState<number | null>(null);

  useEffect(() => {
    if (groups.length === 0) {
      setSelectedMerchantId(null);
      return;
    }
    if (!selectedMerchantId || !groups.some((g) => g.merchantId === selectedMerchantId)) {
      setSelectedMerchantId(groups[0].merchantId);
    }
  }, [groups, selectedMerchantId]);

  const activeGroup = groups.find((g) => g.merchantId === selectedMerchantId) || groups[0] || null;

  if (isLoading && cartItems.length === 0) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="animate-spin text-pink-500" size={40} />
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 bg-neutral-100 rounded-full flex items-center justify-center mb-6"
        >
          <ShoppingBag size={40} className="text-neutral-300" />
        </motion.div>
        <h2 className="text-3xl font-black text-neutral-900 mb-2">Your cart is empty</h2>
        <p className="text-neutral-500 mb-8 max-w-sm">Looks like you haven&apos;t added anything to your cart yet. Time to go shopping!</p>
        <Link href="/products">
          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="bg-pink-500 text-white px-8 py-3.5 rounded-2xl font-black shadow-xl shadow-pink-100">
            Browse Products
          </motion.button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-neutral-900">Shopping Cart</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Produk dikelompokkan per toko. Pilih satu toko untuk melanjutkan checkout.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Merchant Groups */}
        <div className="lg:col-span-2 space-y-6">
          {groups.map((group) => {
            const isSelected = activeGroup?.merchantId === group.merchantId;
            return (
              <div
                key={group.merchantId}
                onClick={() => setSelectedMerchantId(group.merchantId)}
                className={`rounded-3xl border-2 transition-all overflow-hidden cursor-pointer bg-white ${
                  isSelected
                    ? 'border-pink-500 shadow-lg shadow-pink-500/10'
                    : 'border-neutral-100 hover:border-neutral-200'
                }`}
              >
                {/* Store Header */}
                <div className="px-5 py-4 bg-neutral-50/80 border-b border-neutral-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 transition ${
                        isSelected ? 'bg-pink-500 text-white' : 'border-2 border-neutral-300 bg-white'
                      }`}
                    >
                      {isSelected && <CheckCircle2 size={14} />}
                    </div>
                    <Store size={18} className="text-pink-500 shrink-0" />
                    <div className="min-w-0">
                      <Link
                        href={`/merchant/${group.merchantSlug}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-bold text-neutral-900 hover:text-pink-500 transition truncate block"
                      >
                        {group.merchantName}
                      </Link>
                      {group.merchantCity && (
                        <p className="text-[11px] text-neutral-500 flex items-center gap-1">
                          <MapPin size={11} /> {group.merchantCity}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-neutral-500">{group.itemCount} item</p>
                    <p className="text-sm font-black text-neutral-900">
                      Rp {group.subtotal.toLocaleString('id-ID')}
                    </p>
                  </div>
                </div>

                {/* Items in Store */}
                <div className="p-4 space-y-4">
                  <AnimatePresence mode="popLayout">
                    {group.items.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, x: -20 }}
                        className="flex gap-4 items-center pb-4 last:pb-0 border-b last:border-b-0 border-neutral-100"
                      >
                        <div className="w-20 h-24 md:w-24 md:h-28 rounded-2xl overflow-hidden flex-shrink-0 bg-neutral-50">
                          <img src={formatImageUrl(item.imageUrl)} alt={item.productName} className="w-full h-full object-cover" />
                        </div>

                        <div className="flex-1 flex flex-col min-w-0">
                          <div className="flex justify-between items-start mb-1">
                            <h3 className="font-bold text-neutral-900 text-sm md:text-base truncate">{item.productName}</h3>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFromCart(item.id);
                              }}
                              className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          <p className="text-xs text-neutral-500 mb-3">
                            {item.groupName && <span className="text-pink-500 font-bold">{item.groupName}</span>}
                            {item.groupName && ' · '}
                            {item.color} · {item.size}
                          </p>

                          <div className="flex items-center justify-between mt-auto">
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-3 bg-neutral-100 rounded-xl px-2.5 py-1"
                            >
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                className="p-1 hover:text-pink-500 transition-colors"
                              >
                                <Minus size={14} />
                              </button>
                              <span className="font-black text-neutral-900 text-sm w-4 text-center tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                className="p-1 hover:text-pink-500 transition-colors"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                            <span className="font-black text-neutral-900 text-base">
                              Rp {((item.discountPrice || item.price) * item.quantity).toLocaleString('id-ID')}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}

          <Link href="/products" className="inline-flex items-center gap-2 text-pink-500 font-bold hover:translate-x-1 transition-transform mt-2">
            <ArrowRight size={18} className="rotate-180" /> Continue Shopping
          </Link>
        </div>

        {/* Summary for Selected Merchant */}
        <div className="lg:col-span-1">
          <div className="bg-neutral-900 rounded-3xl p-8 text-white sticky top-24">
            <h2 className="text-xl font-black mb-2 flex items-center gap-2">
              Order Summary
              <span className="w-6 h-6 bg-pink-500 rounded-full flex items-center justify-center text-[10px]">
                {activeGroup?.itemCount || 0}
              </span>
            </h2>
            {activeGroup && (
              <p className="text-xs text-pink-300 mb-6 flex items-center gap-1.5">
                <Store size={13} /> Toko dipilih: {activeGroup.merchantName}
              </p>
            )}

            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-neutral-400 font-medium">
                <span>Subtotal Toko</span>
                <span className="text-white">
                  Rp {(activeGroup?.subtotal || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="flex justify-between text-neutral-400 font-medium">
                <span>Ongkos Kirim</span>
                <span className="text-neutral-300 text-xs">Dihitung saat checkout</span>
              </div>
              <div className="pt-4 border-t border-white/10 flex justify-between">
                <span className="text-lg font-bold">Total</span>
                <span className="text-2xl font-black text-pink-400">
                  Rp {(activeGroup?.subtotal || 0).toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <Link href={activeGroup ? `/checkout?merchantId=${activeGroup.merchantId}` : '/checkout'}>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full bg-white text-neutral-900 py-4 rounded-2xl font-black flex items-center justify-center gap-2 shadow-xl"
              >
                Checkout Toko Ini <ArrowRight size={20} />
              </motion.button>
            </Link>

            <div className="mt-6 pt-6 border-t border-white/10 flex items-center gap-4">
              <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center text-neutral-400">
                <Heart size={20} />
              </div>
              <p className="text-xs text-neutral-500 leading-relaxed">
                Save these items for later? Move them to your{' '}
                <Link href="/wishlist" className="text-pink-400 hover:underline">
                  Wishlist
                </Link>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
