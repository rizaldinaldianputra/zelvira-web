'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { MessageCircle, Send, Store, X, Lock, RefreshCw } from 'lucide-react';

interface MyChatRoom {
  id: number;
  roomId: string;
  merchantId: number;
  merchantName?: string;
  merchantSlug?: string;
  merchantLogo?: string;
  lastMessage: string;
  updatedAt?: string;
}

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

export function MerchantChatInboxDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [rooms, setRooms] = useState<MyChatRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<MyChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const stompRef = useRef<Client | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'https://api.zelvira.co.id/api').replace(/\/$/, '');
  const wsBase = apiBase.replace(/\/api\/?$/, '');

  const loadRooms = async () => {
    const token = getAuthToken();
    if (!token) {
      setNeedsLogin(true);
      return;
    }
    setNeedsLogin(false);
    setLoadingRooms(true);
    try {
      const res = await fetch(`${apiBase}/v1/chat/my-rooms`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        setNeedsLogin(true);
        return;
      }
      const json = await res.json();
      const list = json?.data ?? json;
      const arr = Array.isArray(list) ? list : [];
      setRooms(arr);
      if (!activeRoom && arr.length > 0) setActiveRoom(arr[0]);
    } catch {
      setRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (open) loadRooms();
  }, [open]);

  useEffect(() => {
    if (!open || !activeRoom) return;
    const token = getAuthToken();
    if (!token) return;

    fetch(`${apiBase}/v1/chat/${activeRoom.roomId}/history`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => {
        const list = json?.data ?? json;
        setMessages(Array.isArray(list) ? list : []);
      })
      .catch(() => setMessages([]));

    const client = new Client({
      webSocketFactory: () => new SockJS(`${wsBase}/ws-chat`),
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe(`/topic/room/${activeRoom.roomId}`, (frame) => {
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
  }, [open, activeRoom?.roomId, apiBase, wsBase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeRoom) return;
    const content = draft.trim();
    const payload = {
      roomId: activeRoom.roomId,
      senderId: getUserName(),
      senderRole: 'USER',
      content,
      type: 'CHAT',
    };
    if (stompRef.current?.connected) {
      stompRef.current.publish({
        destination: `/app/chat/${activeRoom.roomId}/sendMessage`,
        body: JSON.stringify(payload),
      });
    } else {
      setMessages((prev) => [...prev, payload]);
    }
    setRooms((prev) =>
      prev.map((r) => (r.roomId === activeRoom.roomId ? { ...r, lastMessage: content } : r))
    );
    setDraft('');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 top-[76px] bottom-0 z-[90] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-4xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 shadow-2xl overflow-hidden flex flex-col h-full sm:h-[min(620px,calc(100dvh-116px))]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-white/10 flex items-center justify-between bg-gradient-to-r from-pink-600 to-rose-500 text-white">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="h-5 w-5" />
            <h3 className="font-bold text-sm sm:text-base">Chat Toko</h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={loadRooms}
              title="Refresh"
              className="p-2 rounded-xl hover:bg-white/15 transition"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/15 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {needsLogin ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-pink-500/10 text-pink-500 flex items-center justify-center">
              <Lock className="h-6 w-6" />
            </div>
            <p className="text-sm text-neutral-600 dark:text-slate-300">
              Silakan login untuk melihat riwayat chat dengan semua toko.
            </p>
            <Link
              href="/login"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl bg-pink-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-pink-500 transition"
            >
              Masuk Sekarang
            </Link>
          </div>
        ) : (
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-[280px_minmax(0,1fr)] min-h-0">
            {/* Store Conversation List */}
            <div className="border-b sm:border-b-0 sm:border-r border-neutral-200 dark:border-white/10 overflow-y-auto p-2.5 space-y-1.5 bg-white dark:bg-slate-900">
              {loadingRooms ? (
                <p className="text-xs text-neutral-400 text-center py-8">Memuat daftar chat...</p>
              ) : rooms.length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-8 px-3">
                  Belum ada riwayat chat toko. Buka halaman produk atau toko untuk mulai chat.
                </p>
              ) : (
                rooms.map((r) => (
                  <button
                    key={r.roomId}
                    type="button"
                    onClick={() => setActiveRoom(r)}
                    className={`w-full text-left p-2.5 rounded-xl flex items-center gap-2.5 transition border ${
                      activeRoom?.roomId === r.roomId
                        ? 'bg-pink-50 border-pink-200 dark:bg-pink-950/30 dark:border-pink-900'
                        : 'border-transparent hover:bg-neutral-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="h-9 w-9 rounded-xl bg-pink-500/10 text-pink-500 flex items-center justify-center shrink-0 overflow-hidden">
                      {r.merchantLogo ? (
                        <img src={r.merchantLogo} alt={r.merchantName || 'Toko'} className="h-full w-full object-cover" />
                      ) : (
                        <Store className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                        {r.merchantName || 'Zelvira Official'}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">{r.lastMessage}</p>
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Active Chat Window */}
            <div className="flex flex-col min-h-0 bg-slate-50/70 dark:bg-slate-950/50">
              {!activeRoom ? (
                <div className="flex-1 flex flex-col items-center justify-center text-neutral-400 p-6 text-center">
                  <MessageCircle className="h-10 w-10 mb-2 opacity-40" />
                  <p className="text-sm">Pilih toko untuk melihat &amp; membalas pesan.</p>
                </div>
              ) : (
                <>
                  <div className="px-4 py-3 border-b border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-sm text-neutral-900 dark:text-white">
                        {activeRoom.merchantName || 'Zelvira Official'}
                      </p>
                      <p className="text-[10px] text-emerald-500 font-medium">Chat Langsung Toko</p>
                    </div>
                    {activeRoom.merchantSlug && (
                      <Link
                        href={`/merchant/${activeRoom.merchantSlug}`}
                        onClick={onClose}
                        className="text-[11px] font-semibold text-pink-600 hover:underline"
                      >
                        Kunjungi Toko
                      </Link>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                    {messages.map((m, idx) => {
                      const isMe = m.senderRole === 'USER' || m.senderRole === 'CUSTOMER';
                      return (
                        <div key={m.id ?? idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                              isMe
                                ? 'bg-pink-600 text-white rounded-br-sm'
                                : 'bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white rounded-bl-sm'
                            }`}
                          >
                            {m.content}
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>

                  <form onSubmit={handleSend} className="border-t border-neutral-200 dark:border-white/10 p-3 flex gap-2 bg-white dark:bg-slate-900">
                    <input
                      type="text"
                      placeholder="Tulis pesan..."
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      className="flex-1 h-10 rounded-xl border border-neutral-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm outline-none focus:border-pink-500"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      className="inline-flex items-center gap-1 rounded-xl bg-pink-600 hover:bg-pink-500 disabled:opacity-50 px-4 h-10 text-xs font-semibold text-white transition"
                    >
                      <Send className="h-3.5 w-3.5" /> Kirim
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
