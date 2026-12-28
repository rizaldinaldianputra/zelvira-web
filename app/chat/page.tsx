'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { ArrowLeft, MessageCircle, Send, Store, Lock } from 'lucide-react';

interface ChatMsg {
  id?: number;
  senderId?: string;
  senderRole?: string;
  content: string;
  createdAt?: string;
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

function MerchantChatContent() {
  const params = useSearchParams();
  const merchantId = Number(params.get('merchantId') || 1);
  const storeName = params.get('store') || 'Zelvira Store';

  const [roomId, setRoomId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState('');
  const stompRef = useRef<Client | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'https://api.zelvira.co.id/api').replace(/\/$/, '');
  const wsBase = apiBase.replace(/\/api\/?$/, '');

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setNeedsLogin(true);
      setLoading(false);
      return;
    }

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
  }, [merchantId, apiBase]);

  useEffect(() => {
    if (!roomId) return;
    const client = new Client({
      webSocketFactory: () => new SockJS(`${wsBase}/ws-chat`),
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe(`/topic/chat/${roomId}`, (frame) => {
          try {
            const payload = JSON.parse(frame.body);
            setMessages((prev) => [...prev, payload]);
          } catch {}
        });
      },
    });
    client.activate();
    stompRef.current = client;

    return () => {
      client.deactivate();
      stompRef.current = null;
    };
  }, [roomId, wsBase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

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

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center text-sm text-neutral-400">
        Menghubungkan ke chat {storeName}...
      </div>
    );
  }

  if (needsLogin) {
    return (
      <div className="mx-auto max-w-md px-4 py-24">
        <div className="rounded-3xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-pink-500/10 text-pink-500 flex items-center justify-center">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
            Login untuk Chat dengan {storeName}
          </h1>
          <p className="text-sm text-neutral-500">
            Silakan masuk ke akun Zelvira Anda agar percakapan dengan toko tersimpan aman.
          </p>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-xl bg-pink-600 px-5 py-3 text-sm font-semibold text-white hover:bg-pink-500 transition"
          >
            Masuk Sekarang
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <div className="rounded-3xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 overflow-hidden shadow-sm flex flex-col h-[75vh]">
        <div className="border-b border-neutral-200 dark:border-white/10 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/products" className="text-neutral-500 hover:text-pink-500 transition">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="h-10 w-10 rounded-xl bg-pink-500/10 text-pink-500 flex items-center justify-center">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">{storeName}</h1>
              <p className="text-[11px] text-emerald-500 font-medium">Chat Langsung dengan Toko</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="m-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-neutral-400 text-center">
              <MessageCircle className="h-10 w-10 mb-2 opacity-40" />
              <p className="text-sm">Mulai percakapan dengan {storeName}.</p>
            </div>
          ) : (
            messages.map((m, idx) => {
              const isMe = m.senderRole === 'USER' || m.senderRole === 'CUSTOMER';
              return (
                <div key={m.id ?? idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                      isMe
                        ? 'bg-pink-600 text-white rounded-br-sm'
                        : 'bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white rounded-bl-sm'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="border-t border-neutral-200 dark:border-white/10 p-3 flex gap-2 bg-white dark:bg-slate-900">
          <input
            type="text"
            placeholder={`Tulis pesan ke ${storeName}...`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 h-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 px-4 text-sm outline-none focus:border-pink-500"
          />
          <button
            type="submit"
            disabled={!roomId || !draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-50 px-4 h-11 text-sm font-semibold text-white transition"
          >
            <Send className="h-4 w-4" /> Kirim
          </button>
        </form>
      </div>
    </div>
  );
}

export default function MerchantChatPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-24 text-center text-sm text-neutral-400">
          Memuat chat...
        </div>
      }
    >
      <MerchantChatContent />
    </Suspense>
  );
}
