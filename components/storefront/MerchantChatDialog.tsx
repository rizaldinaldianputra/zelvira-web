'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { MessageCircle, Send, Store, X, Lock } from 'lucide-react';

interface ChatMsg {
  id?: number;
  senderId?: string;
  senderRole?: string;
  content: string;
  attachmentUrl?: string;
  createdAt?: string;
}

function isVideoUrl(url: string) {
  return /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url);
}

function isImageUrl(url: string) {
  return /\.(jpeg|jpg|gif|png|webp)(\?.*)?$/i.test(url);
}

function parseProductCard(content?: string) {
  if (!content || !content.startsWith('📦 Tanya Produk:')) return null;
  const lines = content.split('\n').map((l) => l.trim()).filter(Boolean);
  const name = lines[1] || '';
  const priceLine = lines.find((l) => l.startsWith('Harga:'))?.replace(/^Harga:\s*/, '') || '';
  const linkLine = lines.find((l) => l.startsWith('Link:'))?.replace(/^Link:\s*/, '') || '';
  return { name, price: priceLine, link: linkLine };
}

function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('zelixa_token') ||
    localStorage.getItem('zelvira_token') ||
    localStorage.getItem('token') ||
    null
  );
}

function getUserName(): string {
  if (typeof window === 'undefined') return 'Customer';
  try {
    const raw =
      localStorage.getItem('zelixa_user') ||
      localStorage.getItem('zelvira_user') ||
      localStorage.getItem('user');
    if (raw) {
      const u = JSON.parse(raw);
      return u?.fullName || u?.email || 'Customer';
    }
  } catch {}
  return 'Customer';
}

export function MerchantChatDialog({
  open,
  onClose,
  merchantId,
  storeName,
  productName,
  productImage,
  productPrice,
  productSlug,
}: {
  open: boolean;
  onClose: () => void;
  merchantId: number;
  storeName: string;
  productName?: string;
  productImage?: string;
  productPrice?: number;
  productSlug?: string;
}) {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState('');
  const [merchantOnline, setMerchantOnline] = useState(false);
  const [showProductFloat, setShowProductFloat] = useState(true);
  const stompRef = useRef<Client | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastEchoRef = useRef<number>(0);

  useEffect(() => {
    if (open && productName) {
      setShowProductFloat(true);
    }
  }, [open, productName]);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'https://api.zelvira.co.id/api').replace(/\/$/, '');
  const wsBase = apiBase.replace(/\/api\/?$/, '');

  useEffect(() => {
    if (!open) return;
    if (productName && !draft) {
      setDraft(`Halo ${storeName}, saya ingin bertanya tentang produk "${productName}".`);
    }
    const token = getAuthToken();
    if (!token) {
      setNeedsLogin(true);
      setLoading(false);
      return;
    }

    setNeedsLogin(false);
    setLoading(true);
    setError('');

    (async () => {
      try {
        const res = await fetch(`${apiBase}/v1/chat/rooms/merchant`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ merchantId }),
        });

        if (res.status === 401 || res.status === 403) {
          setNeedsLogin(true);
          return;
        }
        const json = await res.json();
        const data = json?.data ?? json;
        if (!data?.roomId) {
          setError(json?.message || 'Gagal membuka ruang chat toko.');
          return;
        }
        setRoomId(data.roomId);

        const hRes = await fetch(`${apiBase}/v1/chat/${data.roomId}/history`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const hJson = await hRes.json();
        const history = hJson?.data ?? hJson;
        setMessages(Array.isArray(history) ? history : []);
      } catch {
        setError('Tidak dapat terhubung ke server chat.');
      } finally {
        setLoading(false);
      }
    })();
  }, [open, merchantId, apiBase]);

  useEffect(() => {
    if (!open || !roomId) return;
    setMerchantOnline(false);

    const publishPresence = (client: Client, type: 'JOIN' | 'LEAVE') => {
      if (!client.connected) return;
      client.publish({
        destination: `/app/chat/${roomId}/sendMessage`,
        body: JSON.stringify({
          roomId,
          senderId: getUserName(),
          senderRole: 'USER',
          type,
        }),
      });
    };

    const client = new Client({
      webSocketFactory: () => new SockJS(`${wsBase}/ws-chat`),
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe(`/topic/room/${roomId}`, (frame) => {
          try {
            const payload = JSON.parse(frame.body);
            const role = String(payload?.senderRole || '').toUpperCase();
            const isPeer = role === 'CS' || role === 'ADMIN' || role === 'SELLER' || role === 'MERCHANT';

            if (payload?.type === 'JOIN') {
              if (isPeer) {
                setMerchantOnline(true);
                const now = Date.now();
                if (now - lastEchoRef.current > 2000) {
                  lastEchoRef.current = now;
                  publishPresence(client, 'JOIN');
                }
              }
              return;
            }
            if (payload?.type === 'LEAVE') {
              if (isPeer) setMerchantOnline(false);
              return;
            }
            if (payload?.type === 'TYPING' || payload?.type === 'MODE_CHANGE') {
              return;
            }
            if (isPeer) setMerchantOnline(true);
            setMessages((prev) => [...prev, payload]);
          } catch {}
        });
        publishPresence(client, 'JOIN');
      },
    });
    client.activate();
    stompRef.current = client;

    const handleBeforeUnload = () => publishPresence(client, 'LEAVE');
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      publishPresence(client, 'LEAVE');
      client.deactivate();
      stompRef.current = null;
    };
  }, [open, roomId, wsBase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendProductCard = () => {
    if (!roomId || !productName) return;
    const siteBase = typeof window !== 'undefined' ? window.location.origin : 'https://store.zelvira.co.id';
    const priceText = typeof productPrice === 'number' && productPrice > 0
      ? `Rp ${productPrice.toLocaleString('id-ID')}`
      : '';
    const linkText = productSlug ? `${siteBase}/products/${productSlug}` : '';
    const lines = [
      '📦 Tanya Produk:',
      productName,
      priceText ? `Harga: ${priceText}` : '',
      linkText ? `Link: ${linkText}` : '',
    ].filter(Boolean);

    const payload = {
      roomId,
      senderId: getUserName(),
      senderRole: 'USER',
      content: lines.join('\n'),
      attachmentUrl: productImage || undefined,
      type: 'CHAT',
    };
    if (stompRef.current?.connected) {
      stompRef.current.publish({
        destination: `/app/chat/${roomId}/sendMessage`,
        body: JSON.stringify(payload),
      });
    } else {
      setMessages((prev) => [...prev, payload]);
    }
    setShowProductFloat(false);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !roomId) return;
    const content = draft.trim();
    const payload = {
      roomId,
      senderId: getUserName(),
      senderRole: 'USER',
      content,
      type: 'CHAT',
    };
    if (stompRef.current?.connected) {
      stompRef.current.publish({
        destination: `/app/chat/${roomId}/sendMessage`,
        body: JSON.stringify(payload),
      });
    } else {
      setMessages((prev) => [...prev, payload]);
    }
    setDraft('');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 top-[76px] bottom-0 z-[90] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col h-full sm:h-[min(580px,calc(100dvh-116px))]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-pink-500/10 text-pink-500 flex items-center justify-center">
              <Store className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-neutral-900 dark:text-white">{storeName}</h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    merchantOnline
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                      : 'bg-neutral-100 text-neutral-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      merchantOnline ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-400'
                    }`}
                  />
                  {merchantOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-slate-400">Chat Langsung dengan Toko</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-neutral-400 hover:bg-neutral-100 dark:hover:bg-slate-800 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {needsLogin ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-pink-500/10 text-pink-500 flex items-center justify-center">
              <Lock className="h-6 w-6" />
            </div>
            <p className="text-sm text-neutral-600 dark:text-slate-300">
              Silakan login untuk mulai chat dengan <strong>{storeName}</strong>.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-pink-500 transition"
            >
              Masuk Sekarang
            </Link>
          </div>
        ) : loading ? (
          <div className="flex-1 flex items-center justify-center text-sm text-neutral-400">
            Menghubungkan ke toko...
          </div>
        ) : (
          <>
            {error && (
              <div className="m-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-2.5 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            )}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-neutral-400 text-center">
                  <MessageCircle className="h-8 w-8 mb-2 opacity-40" />
                  <p className="text-xs">Tanyakan stok, ukuran, atau pengiriman ke {storeName}.</p>
                </div>
              ) : (
                messages.map((m, idx) => {
                  const isMe = m.senderRole === 'USER' || m.senderRole === 'CUSTOMER';
                  const productCard = parseProductCard(m.content);
                  if (productCard) {
                    return (
                      <div key={m.id ?? idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                        <div className="w-64 rounded-2xl overflow-hidden bg-white dark:bg-slate-800 border border-pink-200/80 dark:border-pink-900/40 shadow-sm">
                          {m.attachmentUrl && (
                            <img
                              src={m.attachmentUrl}
                              alt={productCard.name}
                              className="h-36 w-full object-cover bg-neutral-100"
                            />
                          )}
                          <div className="p-3 space-y-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-pink-600">
                              Detail Produk
                            </p>
                            <p className="text-xs font-bold text-neutral-900 dark:text-white line-clamp-2">
                              {productCard.name}
                            </p>
                            {productCard.price && (
                              <p className="text-sm font-extrabold text-pink-600">{productCard.price}</p>
                            )}
                            {productCard.link && (
                              <a
                                href={productCard.link}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block mt-1 text-[11px] font-semibold text-pink-600 hover:underline"
                              >
                                Lihat Produk →
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div key={m.id ?? idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                          isMe
                            ? 'bg-pink-600 text-white rounded-br-sm'
                            : 'bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white rounded-bl-sm'
                        }`}
                      >
                        {m.content && <p className="whitespace-pre-wrap">{m.content}</p>}
                        {m.attachmentUrl && (
                          <div className="mt-2">
                            {isImageUrl(m.attachmentUrl) ? (
                              <a href={m.attachmentUrl} target="_blank" rel="noreferrer">
                                <img src={m.attachmentUrl} alt="lampiran" className="max-w-full max-h-56 rounded-xl object-cover" />
                              </a>
                            ) : isVideoUrl(m.attachmentUrl) ? (
                              <video src={m.attachmentUrl} controls className="max-w-full max-h-56 rounded-xl bg-black" />
                            ) : (
                              <a href={m.attachmentUrl} target="_blank" rel="noreferrer" className="text-xs underline">
                                📎 Lihat Lampiran
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {productName && showProductFloat && (
              <div className="mx-3 mb-2 rounded-2xl border border-pink-200/80 dark:border-pink-900/40 bg-pink-50/70 dark:bg-pink-950/30 p-2.5 flex items-center gap-3 shadow-sm">
                <div className="h-12 w-12 rounded-xl overflow-hidden bg-white dark:bg-slate-800 border border-neutral-200/70 dark:border-white/10 shrink-0">
                  {productImage ? (
                    <img
                      src={productImage}
                      alt={productName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-pink-400">
                      <Store className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-pink-600 dark:text-pink-400">
                    Menanyakan produk ini
                  </p>
                  {productSlug ? (
                    <Link
                      href={`/products/${productSlug}`}
                      className="text-xs font-bold text-neutral-900 dark:text-white truncate block hover:text-pink-600 transition"
                    >
                      {productName}
                    </Link>
                  ) : (
                    <p className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                      {productName}
                    </p>
                  )}
                  {typeof productPrice === 'number' && productPrice > 0 && (
                    <p className="text-[11px] font-extrabold text-pink-600 dark:text-pink-400">
                      Rp {productPrice.toLocaleString('id-ID')}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={sendProductCard}
                  className="rounded-xl bg-pink-600 hover:bg-pink-500 px-3 py-1.5 text-[11px] font-bold text-white shrink-0 transition"
                >
                  Kirim Produk
                </button>
                <button
                  type="button"
                  onClick={() => setShowProductFloat(false)}
                  aria-label="Tutup pratinjau produk"
                  className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-white/70 dark:hover:bg-slate-800 transition shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={handleSend} className="border-t border-neutral-200 dark:border-white/10 p-3 flex gap-2">
              <input
                type="text"
                placeholder={`Tulis pesan ke ${storeName}...`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="flex-1 h-10 rounded-xl border border-neutral-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                disabled={!roomId || !draft.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-50 px-4 h-10 text-xs font-semibold text-white transition"
              >
                <Send className="h-3.5 w-3.5" /> Kirim
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
