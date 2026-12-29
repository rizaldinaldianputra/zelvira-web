'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Package, Truck, CheckCircle2,
  XCircle, Clock, ChevronRight,
  CreditCard, ExternalLink,
  Loader2, Wallet, RefreshCw, Printer, X
} from 'lucide-react';
import Link from 'next/link';
import Script from 'next/script';
import { toast } from 'sonner';
import { Order, OrderItem, OrderStatus, OrderTab } from '@/types/order';
import { authService } from '@/services/auth.service';
import { AuthUser } from '@/types/auth';
import { OrderService } from '@/services/order.service';
import { formatImageUrl } from '@/lib/url-utils';
import { OrderInvoiceModal } from '@/components/storefront/OrderInvoiceModal';

const orderTabs: OrderTab[] = [
  { id: 'all', label: 'Semua' },
  { id: 'PENDING', label: 'Belum Bayar' },
  { id: 'PROCESSING', label: 'Diproses' },
  { id: 'DELIVERING', label: 'Dikirim' },
  { id: 'COMPLETED', label: 'Selesai' },
  { id: 'CANCELLED', label: 'Dibatalkan' },
];

const PAYMENT_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 jam (default Midtrans Snap)

function getPaymentExpiryInfo(order: Order, nowMs: number) {
  const createdMs = order.createdAt ? new Date(order.createdAt).getTime() : 0;
  if (!createdMs || Number.isNaN(createdMs)) {
    return { expiresAt: null as Date | null, isExpired: false, remainingLabel: '' };
  }
  const expiresMs = createdMs + PAYMENT_EXPIRY_MS;
  const diff = expiresMs - nowMs;
  const expiresAt = new Date(expiresMs);
  if (diff <= 0) {
    return { expiresAt, isExpired: true, remainingLabel: 'Kadaluarsa' };
  }
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const remainingLabel = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return { expiresAt, isExpired: false, remainingLabel };
}

function formatExpiryDate(date: Date): string {
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusMeta(status: string) {
  const s = String(status || '').toUpperCase();
  switch (s) {
    case 'COMPLETED':
      return { label: 'Selesai', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 };
    case 'DELIVERING':
      return { label: 'Dikirim', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: Truck };
    case 'PROCESSING':
      return { label: 'Diproses', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Clock };
    case 'PAID':
      return { label: 'Dibayar', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 };
    case 'PENDING':
      return { label: 'Menunggu Bayar', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: Wallet };
    case 'CANCELLED':
      return { label: 'Dibatalkan', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle };
    default:
      return { label: s || 'Status', cls: 'bg-neutral-100 text-neutral-600 border-neutral-200', icon: Package };
  }
}

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState<OrderStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [syncingOrderId, setSyncingOrderId] = useState<number | string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setUser(authService.getUser());
    loadOrders();
    const handleAuthChange = () => {
      setUser(authService.getUser());
      loadOrders();
    };
    window.addEventListener('auth-change', handleAuthChange);
    return () => window.removeEventListener('auth-change', handleAuthChange);
  }, []);

  const loadOrders = async () => {
    if (!authService.isLoggedIn()) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await OrderService.getMyOrders();
      setOrders(
        data.sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        )
      );
    } catch {
      toast.error('Gagal memuat riwayat pesanan.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncPayment = async (order: Order) => {
    setSyncingOrderId(order.id);
    try {
      const updated = await OrderService.syncPayment(order.id);
      if (updated && (updated.status === 'PAID' || updated.status === 'PROCESSING')) {
        toast.success(`Pesanan #${order.orderNumber || order.id} terkonfirmasi LUNAS!`);
      } else {
        toast.info(`Status pesanan: ${updated?.status || 'PENDING'}.`);
      }
      await loadOrders();
      if (selectedOrder && selectedOrder.id === order.id) {
        setSelectedOrder(updated);
      }
    } catch {
      toast.error('Gagal memeriksa status pembayaran.');
    } finally {
      setSyncingOrderId(null);
    }
  };

  const handlePayNow = async (order: Order) => {
    const expiry = getPaymentExpiryInfo(order, nowMs);
    if (expiry.isExpired) {
      toast.error('Batas waktu pembayaran untuk pesanan ini sudah habis.');
      return;
    }

    let token = order.paymentToken;
    let paymentUrl = order.paymentUrl;

    if (!token && order.id) {
      try {
        toast.info('Menyiapkan gerbang pembayaran...');
        const tokenRes = await OrderService.getPaymentToken(order.id);
        if (tokenRes?.paymentToken) {
          token = tokenRes.paymentToken;
          order.paymentToken = token;
        }
        if (tokenRes?.paymentUrl) {
          paymentUrl = tokenRes.paymentUrl;
          order.paymentUrl = paymentUrl;
        }
      } catch (err) {
        console.error('Failed to get payment token:', err);
      }
    }

    // If backend paymentUrl explicitly points to a different Midtrans env than snap.js, open paymentUrl directly
    const frontendIsProd = process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION !== 'false';
    const urlIsSandbox = !!paymentUrl && paymentUrl.includes('sandbox.midtrans.com');
    const urlIsProd = !!paymentUrl && paymentUrl.includes('app.midtrans.com') && !urlIsSandbox;
    const envMismatch = (frontendIsProd && urlIsSandbox) || (!frontendIsProd && urlIsProd);

    if (envMismatch && paymentUrl) {
      window.open(paymentUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (token && window.snap) {
      window.snap.pay(token, {
        onSuccess: async function () {
          toast.success('Pembayaran berhasil!');
          try {
            await OrderService.syncPayment(order.id);
          } catch {}
          await loadOrders();
          setSelectedOrder(null);
        },
        onPending: async function () {
          toast.info('Menunggu pembayaran.');
          try {
            await OrderService.syncPayment(order.id);
          } catch {}
          await loadOrders();
        },
        onError: function () {
          toast.error('Pembayaran gagal atau dibatalkan.');
        },
        onClose: function () {
          toast.info('Popup ditutup. Anda bisa bayar lagi sebelum waktu habis.');
        },
      });
    } else if (paymentUrl) {
      window.open(paymentUrl, '_blank', 'noopener,noreferrer');
    } else if (!window.snap) {
      toast.error('Sistem pembayaran sedang memuat. Mohon coba sebentar lagi.');
    } else {
      toast.error('Token pembayaran tidak ditemukan.');
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesTab = activeTab === 'all' || order.status === activeTab;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      String(order.orderNumber || order.id).toLowerCase().includes(q) ||
      order.items.some((item) => (item.productName || '').toLowerCase().includes(q));
    return matchesTab && matchesSearch;
  });

  if (!user && !isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center space-y-3">
        <Package size={44} className="text-neutral-300" />
        <h2 className="text-xl font-bold text-neutral-900">Silakan login untuk melihat pesanan</h2>
        <Link href="/login?redirect=/orders" className="rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-pink-500 transition">
          Masuk Sekarang
        </Link>
      </div>
    );
  }

  return (
    <>
      <Script
        src={
          process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION !== 'false'
            ? 'https://app.midtrans.com/snap/snap.js'
            : 'https://app.sandbox.midtrans.com/snap/snap.js'
        }
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
        strategy="afterInteractive"
      />

      <div className="min-h-screen bg-neutral-50/70 pb-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight">
                Riwayat Pesanan
              </h1>
              <p className="text-sm text-neutral-500 mt-0.5">
                Pantau status pesanan dan selesaikan pembayaran Anda.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Cari nomor pesanan atau produk..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-10 pr-4 bg-white border border-neutral-200 rounded-xl outline-none focus:border-pink-500 text-xs font-medium transition shadow-xs"
              />
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex overflow-x-auto gap-1.5 pb-1 no-scrollbar">
            {orderTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-neutral-900 text-white shadow-sm'
                      : 'bg-white text-neutral-500 hover:text-neutral-900 border border-neutral-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Orders List */}
          <div className="space-y-3.5">
            {isLoading ? (
              <div className="py-20 flex items-center justify-center">
                <Loader2 className="animate-spin text-pink-500" size={28} />
              </div>
            ) : filteredOrders.length > 0 ? (
              filteredOrders.map((order) => {
                const statusMeta = getStatusMeta(order.status);
                const StatusIcon = statusMeta.icon;
                const firstItem = order.items[0];
                const exp = order.status === 'PENDING' ? getPaymentExpiryInfo(order, nowMs) : null;

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-neutral-200/80 p-4 sm:p-5 shadow-xs hover:border-neutral-300 transition space-y-4"
                  >
                    {/* Card Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
                      <div className="flex items-center gap-2.5 text-xs">
                        <span className="font-mono font-bold text-neutral-700">
                          {order.orderNumber || `#${order.id}`}
                        </span>
                        <span className="text-neutral-300">•</span>
                        <span className="text-neutral-500">
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {exp?.expiresAt && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold font-mono border ${
                              exp.isExpired
                                ? 'bg-rose-50 text-rose-600 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            <Clock size={11} />
                            {exp.isExpired ? 'Kadaluarsa' : exp.remainingLabel}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${statusMeta.cls}`}
                        >
                          <StatusIcon size={11} />
                          {statusMeta.label}
                        </span>
                      </div>
                    </div>

                    {/* Card Main Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={formatImageUrl(firstItem?.imageUrl || firstItem?.img || '/placeholder.png')}
                          alt={firstItem?.productName || 'Produk'}
                          className="w-16 h-16 rounded-xl object-cover bg-neutral-100 shrink-0 border border-neutral-100"
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-neutral-900 truncate">
                            {firstItem?.productName || firstItem?.name || 'Produk'}
                          </h3>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {order.items.length > 1
                              ? `${order.items.length} produk`
                              : `${firstItem?.quantity || firstItem?.qty || 1} pcs`}
                            {order.shippingService ? ` · ${order.shippingService}` : ''}
                          </p>
                          {exp?.expiresAt && !exp.isExpired && (
                            <p className="text-[11px] text-amber-600 mt-1">
                              Bayar sebelum {formatExpiryDate(exp.expiresAt)} WIB
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-neutral-100">
                        <div className="sm:text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                            Total
                          </p>
                          <p className="text-base font-extrabold text-neutral-900">
                            Rp {(order.totalAmount || order.total || 0).toLocaleString('id-ID')}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {order.status === 'PENDING' && (
                            <>
                              <button
                                onClick={() => handleSyncPayment(order)}
                                disabled={syncingOrderId === order.id}
                                title="Cek status pembayaran"
                                className="h-9 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 transition"
                              >
                                <RefreshCw size={13} className={syncingOrderId === order.id ? 'animate-spin' : ''} />
                                <span className="hidden md:inline">Cek Status</span>
                              </button>
                              {!exp?.isExpired && (
                                <button
                                  onClick={() => handlePayNow(order)}
                                  className="h-9 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold transition shadow-sm"
                                >
                                  Bayar Sekarang
                                </button>
                              )}
                            </>
                          )}
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="h-9 px-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold flex items-center gap-1 transition"
                          >
                            Detail <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-20 bg-white rounded-2xl border border-dashed border-neutral-200 text-center space-y-2">
                <Package size={32} className="text-neutral-300 mx-auto" />
                <p className="text-sm font-semibold text-neutral-700">Belum ada pesanan</p>
                <p className="text-xs text-neutral-400">Pesanan Anda akan muncul di sini.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Order Detail Modal — Positioned cleanly BELOW fixed Navbar (z-[100]) */}
      <AnimatePresence>
        {selectedOrder && (() => {
          const meta = getStatusMeta(selectedOrder.status);
          const StatusIcon = meta.icon;
          const exp = selectedOrder.status === 'PENDING' ? getPaymentExpiryInfo(selectedOrder, nowMs) : null;
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-x-0 top-[76px] bottom-0 bg-black/45 backdrop-blur-xs z-[90] flex items-center justify-center p-3 sm:p-6"
              onClick={() => setSelectedOrder(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                className="bg-white w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl border border-neutral-200 flex flex-col max-h-[calc(100dvh-108px)]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div className="shrink-0 px-6 py-4 border-b border-neutral-200 bg-white flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Detail Pesanan
                    </p>
                    <h3 className="text-base sm:text-lg font-extrabold font-mono text-neutral-900 truncate">
                      {selectedOrder.orderNumber || `#${selectedOrder.id}`}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setInvoiceOrder(selectedOrder);
                        setShowInvoiceModal(true);
                      }}
                      className="h-9 px-3 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Printer size={14} className="text-pink-500" />
                      <span className="hidden sm:inline">Invoice</span>
                    </button>
                    <button
                      onClick={() => setSelectedOrder(null)}
                      className="h-9 w-9 rounded-xl border border-neutral-200 hover:bg-neutral-100 text-neutral-500 flex items-center justify-center transition"
                      aria-label="Tutup detail"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Modal Body */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                  {/* Status Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-neutral-50 border border-neutral-200/80">
                    <div className="flex items-center gap-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${meta.cls}`}>
                        <StatusIcon size={13} />
                        {meta.label}
                      </span>
                      {exp?.expiresAt && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono font-bold ${
                            exp.isExpired ? 'text-rose-600' : 'text-amber-700'
                          }`}
                        >
                          <Clock size={12} />
                          {exp.isExpired ? 'Kadaluarsa' : `Sisa ${exp.remainingLabel}`}
                        </span>
                      )}
                    </div>

                    {selectedOrder.status === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleSyncPayment(selectedOrder)}
                          disabled={syncingOrderId === selectedOrder.id}
                          className="h-8 px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <RefreshCw size={12} className={syncingOrderId === selectedOrder.id ? 'animate-spin' : ''} />
                          Cek Status
                        </button>
                        {!exp?.isExpired && (
                          <button
                            onClick={() => handlePayNow(selectedOrder)}
                            className="h-8 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold"
                          >
                            Bayar Sekarang
                          </button>
                        )}
                      </div>
                    )}
                    {selectedOrder.status === 'COMPLETED' && (
                      <Link
                        href={`/orders/${selectedOrder.id}/complete`}
                        className="h-8 px-4 rounded-xl bg-neutral-900 text-white text-xs font-bold inline-flex items-center"
                      >
                        Beri Ulasan
                      </Link>
                    )}
                  </div>

                  {/* Items */}
                  <div className="space-y-2.5">
                    <h5 className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                      Produk Pesanan
                    </h5>
                    {selectedOrder.items.map((item: OrderItem, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl border border-neutral-100 bg-white">
                        <img
                          src={formatImageUrl(item.imageUrl || item.img || '/placeholder.png')}
                          alt={item.productName || item.name}
                          className="w-12 h-12 rounded-lg object-cover bg-neutral-100 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-neutral-900 truncate">
                            {item.productName || item.name}
                          </p>
                          <p className="text-[11px] text-neutral-500">
                            {item.quantity || item.qty} x Rp {Number(item.price || 0).toLocaleString('id-ID')}
                          </p>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-neutral-900 shrink-0">
                          Rp {((item.quantity || item.qty || 1) * item.price).toLocaleString('id-ID')}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Shipping & Payment Info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Pengiriman</p>
                      <p className="text-xs font-bold text-neutral-900">
                        {selectedOrder.shippingRecipient || user?.fullName || '-'}
                      </p>
                      <p className="text-[11px] text-neutral-600 inline-flex items-center gap-1">
                        <Truck size={12} className="text-blue-500" />
                        {selectedOrder.shippingService || selectedOrder.courier || 'Kurir Reguler'}
                      </p>
                      {selectedOrder.trackingNumber && (
                        <p className="text-[11px] font-mono text-neutral-700">
                          Resi: <strong>{selectedOrder.trackingNumber}</strong>
                        </p>
                      )}
                    </div>
                    <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Pembayaran</p>
                      <p className="text-xs font-bold text-neutral-900 inline-flex items-center gap-1.5">
                        <CreditCard size={12} className="text-neutral-500" />
                        {selectedOrder.paymentMethod || 'Midtrans'}
                      </p>
                      <p className={`text-[11px] font-semibold ${selectedOrder.status === 'PENDING' ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {selectedOrder.status === 'PENDING' ? 'Menunggu Pembayaran' : 'Terverifikasi'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="shrink-0 px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                      Total Pembayaran
                    </p>
                    <p className="text-lg font-extrabold text-pink-600">
                      Rp {(selectedOrder.totalAmount || selectedOrder.total || 0).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <Link
                    href={`/orders/${selectedOrder.id}`}
                    className="h-10 px-5 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                  >
                    Lacak Lengkap <ExternalLink size={13} />
                  </Link>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      <OrderInvoiceModal
        order={invoiceOrder}
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        customerName={user?.fullName}
      />
    </>
  );
}
