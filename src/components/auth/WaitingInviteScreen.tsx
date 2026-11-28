import { useEffect, useState } from 'react';
import { Check, Copy, Heart, Lock, LogOut, MessageCircle, Sparkles } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';
import { socketClient } from '../../multiplayer/socketClient';
import { soundEngine } from '../../services/audio';

export function WaitingInviteScreen() {
  const user = useAppStore((s) => s.user);
  const room = useAppStore((s) => s.room);
  const partner = useAppStore((s) => s.partner);
  const setAuthSession = useAppStore((s) => s.setAuthSession);
  const setRoomData = useAppStore((s) => s.setRoomData);
  const showCelebrationBanner = useAppStore((s) => s.showCelebrationBanner);
  const clearSession = useAppStore((s) => s.clearSession);

  const [copied, setCopied] = useState(false);

  const inviteCode = room?.inviteCode || '';
  const inviteUrl = inviteCode ? `${window.location.origin}/?invite=${encodeURIComponent(inviteCode)}` : '';
  const whatsappText = inviteUrl
    ? `Hey love ❤️ Join me inside our private 3D Forever Home ("${room?.roomName || 'Our Forever Home'}"): ${inviteUrl}`
    : '';
  const whatsappHref = whatsappText
    ? `https://wa.me/?text=${encodeURIComponent(whatsappText)}`
    : '#';

  // Fallback 3-second session poll in case WebSocket partner:joined event is missed/delayed
  useEffect(() => {
    if (!user || partner) return;
    let cancelled = false;

    const timer = setInterval(async () => {
      try {
        const res = await api.restoreSession();
        if (cancelled || !res.partner) return;
        setAuthSession(res);
        const roomData = await api.fetchRoomState();
        if (cancelled) return;
        setRoomData(roomData);
        showCelebrationBanner(`${res.partner.displayName} joined your Forever Home! ❤️`);
        soundEngine.playRomanceSparkle();
      } catch {
        // Ignore transient poll errors
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user, partner, setAuthSession, setRoomData, showCelebrationBanner]);

  const handleCopyLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = inviteUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleSignOut = async () => {
    socketClient.disconnect();
    await api.logout().catch(() => {});
    clearSession();
  };

  if (!user || !room) return null;

  return (
    <main className="fixed inset-0 z-30 flex items-center justify-center bg-[#120b10] px-4 py-6 overflow-y-auto custom-scroll">
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 22% 22%, rgba(190, 82, 114, 0.28), transparent 50%), radial-gradient(circle at 80% 75%, rgba(218, 165, 96, 0.2), transparent 52%)',
        }}
      />

      <section
        data-testid="waiting-invite-screen"
        className="relative w-full max-w-xl rounded-3xl border border-rose-200/15 bg-[#1b1117]/95 p-6 sm:p-8 shadow-2xl space-y-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-widest text-amber-200/80 uppercase font-medium">
              {room.roomName}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-rose-50 mt-1.5 leading-tight">
              Welcome, {user.displayName} ❤️
            </h1>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-rose-950/60 border border-rose-200/15 text-xs font-medium text-rose-200 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-[#22151c] border border-rose-200/15 flex items-center gap-3.5">
          <span className="relative flex h-3 w-3 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
          </span>
          <div className="text-sm text-rose-100/90 leading-snug">
            <p className="font-medium text-rose-50">Waiting for your Girlfriend to join...</p>
            <p className="text-xs text-rose-200/70 mt-0.5">
              As soon as she creates her account through this private link, both of you will enter your 3D Forever Home together.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-rose-200/75">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Private One-Time Invitation Link</span>
            </span>
            <span className="text-amber-200 font-mono text-[11px]">Single-use · 1/2 Joined</span>
          </div>

          <input
            type="text"
            readOnly
            aria-label="Private invitation link"
            data-testid="waiting-invite-link"
            value={inviteUrl}
            onClick={(e) => e.currentTarget.select()}
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-xs text-rose-50 font-mono focus:outline-none focus:border-rose-400"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleCopyLink}
              data-testid="copy-invite-button"
              className="min-h-[48px] px-4 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied Link!' : 'Copy Link'}</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="whatsapp-share-button"
              className="min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Share on WhatsApp</span>
            </a>
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-xs text-rose-100/55 pt-2 border-t border-rose-200/10">
          <Lock className="w-3.5 h-3.5" />
          <span>Once your Girlfriend joins, this invitation link permanently locks</span>
          <Heart className="w-3.5 h-3.5 text-rose-400" />
        </p>
      </section>
    </main>
  );
}
