import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Heart, KeyRound, Lock, Sparkles, UserPlus } from 'lucide-react';
import { api } from '../../services/api';
import { useAppStore } from '../../stores/useAppStore';
import { socketClient } from '../../multiplayer/socketClient';
import type { CoupleRole, InvitePreview } from '../../types';

const formSchema = z.object({
  mode: z.enum(['create', 'join', 'login']),
  username: z.string().trim().min(2, 'Username must be at least 2 characters'),
  password: z.string().min(4, 'Password must be at least 4 characters'),
  displayName: z.string().trim().optional(),
  role: z.enum(['boyfriend', 'girlfriend']),
  roomName: z.string().trim().optional(),
  inviteCode: z.string().trim().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface AuthScreenProps {
  initialInviteCode?: string;
}

function extractInviteToken(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/[?&]invite=([A-Za-z0-9_-]+)/i);
  return match && match[1] ? match[1] : trimmed;
}

export function AuthScreen({ initialInviteCode }: AuthScreenProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [invitePreview, setInvitePreview] = useState<InvitePreview | null>(null);
  const [inviteStatusMessage, setInviteStatusMessage] = useState<string | null>(null);
  const [inviteChecking, setInviteChecking] = useState(false);
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      mode: initialInviteCode ? 'join' : 'create',
      username: '',
      password: '',
      displayName: '',
      role: initialInviteCode ? 'girlfriend' : 'boyfriend',
      roomName: 'Our Forever Home',
      inviteCode: initialInviteCode || '',
    },
  });

  const mode = watch('mode');
  const inviteCode = watch('inviteCode');

  // Keep role locked to the active mode (Boyfriend creates, Girlfriend joins via invite)
  useEffect(() => {
    if (mode === 'create') {
      setValue('role', 'boyfriend');
    } else if (mode === 'join') {
      setValue('role', 'girlfriend');
    }
  }, [mode, setValue]);

  // Validate invitation code/link live when in Join Invite mode
  useEffect(() => {
    const code = extractInviteToken(inviteCode || '');
    if (mode !== 'join' || code.length < 4) {
      setInvitePreview(null);
      setInviteStatusMessage(null);
      setInviteChecking(false);
      return;
    }

    let cancelled = false;
    setInviteChecking(true);
    setInviteStatusMessage(null);

    api
      .previewInvite(code)
      .then((res) => {
        if (cancelled) return;
        setInvitePreview(res);
        setInviteStatusMessage(null);
        setValue('role', 'girlfriend');
      })
      .catch((err) => {
        if (cancelled) return;
        setInvitePreview(null);
        setInviteStatusMessage(
          err instanceof Error
            ? err.message
            : 'This invitation link is invalid or has already been used.',
        );
      })
      .finally(() => {
        if (!cancelled) setInviteChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [inviteCode, mode, setValue]);

  const completeSession = async (res: Awaited<ReturnType<typeof api.login>>) => {
    const store = useAppStore.getState();
    store.setAuthSession(res);
    const roomData = await api.fetchRoomState();
    store.setRoomData(roomData);
    socketClient.connect(res.token);
  };

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    if (values.mode !== 'login' && (!values.displayName || values.displayName.trim().length < 1)) {
      setServerError('Please enter your display name.');
      return;
    }
    const extractedInvite = extractInviteToken(values.inviteCode || '');
    if (values.mode === 'join' && extractedInvite.length < 4) {
      setServerError('Please enter or paste the private invitation link.');
      return;
    }
    if (values.mode === 'join' && inviteStatusMessage) {
      setServerError(inviteStatusMessage);
      return;
    }

    setBusy(true);
    try {
      const lockedRole: CoupleRole = values.mode === 'create' ? 'boyfriend' : 'girlfriend';
      const res =
        values.mode === 'login'
          ? await api.login({ username: values.username, password: values.password })
          : await api.register({
              username: values.username,
              password: values.password,
              displayName: values.displayName!.trim(),
              role: lockedRole,
              mode: values.mode,
              roomName: values.roomName?.trim() || 'Our Forever Home',
              inviteCode: values.mode === 'join' ? extractedInvite : undefined,
            });
      await completeSession(res);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoEnter = async (role: CoupleRole) => {
    setServerError(null);
    setBusy(true);
    try {
      const res = await api.enterDemo(role);
      await completeSession(res);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Demo entry failed');
    } finally {
      setBusy(false);
    }
  };

  const joinBlocked = mode === 'join' && (inviteChecking || Boolean(inviteStatusMessage));

  return (
    <main className="fixed inset-0 z-30 flex items-center justify-center bg-[#120b10] px-4 py-6 overflow-y-auto custom-scroll">
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(190, 82, 114, 0.28), transparent 50%), radial-gradient(circle at 80% 75%, rgba(218, 165, 96, 0.2), transparent 52%)',
        }}
      />

      <section className="relative w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl border border-rose-200/15 bg-[#1b1117]/95 shadow-2xl overflow-hidden">
        {/* Left editorial story column */}
        <div className="lg:col-span-5 p-8 flex flex-col justify-between bg-[#22151c] border-b lg:border-b-0 lg:border-r border-rose-200/10">
          <div>
            <p className="text-xs tracking-widest text-rose-200/75 uppercase font-medium">
              Private Sanctuary for Two
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-rose-50 mt-3 leading-tight text-balance">
              Our Forever Home
            </h1>
            <p className="mt-4 text-sm text-rose-100/75 leading-relaxed">
              Step into a shared 3D sanctuary crafted exclusively for the two of you. Walk together through sunlit rooms, curate twenty cherished photographs, write private letters, and share real-time moments from anywhere.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-rose-200/10 space-y-3">
            <p className="text-xs text-rose-200/70">Quick preview</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoEnter('boyfriend')}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-200/25 bg-amber-300/10 hover:bg-amber-300/20 text-xs font-medium text-amber-100 transition-colors cursor-pointer"
              >
                Enter as Liam
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemoEnter('girlfriend')}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-300/25 bg-rose-400/10 hover:bg-rose-400/20 text-xs font-medium text-rose-100 transition-colors cursor-pointer"
              >
                Enter as Aria
              </button>
            </div>
          </div>
        </div>

        {/* Right authentication & private room form */}
        <div className="lg:col-span-7 p-6 sm:p-8">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#120b10] border border-rose-200/10 mb-6" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'create'}
              onClick={() => {
                setValue('mode', 'create');
                setServerError(null);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'create'
                  ? 'bg-rose-500 text-white'
                  : 'text-rose-100/70 hover:text-rose-50'
              }`}
            >
              Create Our Home
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'join'}
              onClick={() => {
                setValue('mode', 'join');
                setServerError(null);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'join'
                  ? 'bg-rose-500 text-white'
                  : 'text-rose-100/70 hover:text-rose-50'
              }`}
            >
              Join Invite
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setValue('mode', 'login');
                setServerError(null);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-rose-500 text-white'
                  : 'text-rose-100/70 hover:text-rose-50'
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {mode === 'join' && (
              <div>
                <label htmlFor="inviteCode" className="block text-xs font-medium text-rose-100/80 mb-1.5">
                  Private Invitation Link or Code
                </label>
                <input
                  id="inviteCode"
                  type="text"
                  placeholder="Paste private invite link or code"
                  {...register('inviteCode')}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50 tracking-wide focus:outline-none focus:border-rose-400"
                />
                {inviteChecking && (
                  <p className="mt-1.5 text-xs text-rose-200/75">
                    Validating private invitation...
                  </p>
                )}
                {!inviteChecking && invitePreview && invitePreview.status === 'available' && (
                  <div
                    data-testid="invite-valid-banner"
                    className="mt-2 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-300/30 text-xs text-amber-100"
                  >
                    Invited by <strong>{invitePreview.boyfriendName || 'your Boyfriend'}</strong> to join{' '}
                    <strong>&ldquo;{invitePreview.roomName}&rdquo;</strong> as Girlfriend ❤️
                  </div>
                )}
                {!inviteChecking && inviteStatusMessage && (
                  <div
                    role="alert"
                    data-testid="invite-error-banner"
                    className="mt-2 px-3.5 py-2.5 rounded-xl bg-rose-950/80 border border-rose-400/40 text-xs text-rose-200 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                    <span>{inviteStatusMessage}</span>
                  </div>
                )}
              </div>
            )}

            {mode === 'create' && (
              <div>
                <label htmlFor="roomName" className="block text-xs font-medium text-rose-100/80 mb-1.5">
                  Home Name
                </label>
                <input
                  id="roomName"
                  type="text"
                  placeholder="Our Forever Home"
                  {...register('roomName')}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50 focus:outline-none focus:border-rose-400"
                />
              </div>
            )}

            {mode !== 'login' && (
              <>
                <div className="px-3.5 py-2.5 rounded-xl bg-[#120b10] border border-rose-200/15 flex items-center justify-between">
                  <span className="text-xs font-medium text-rose-100/75">Assigned Role</span>
                  <span
                    className={`text-xs font-semibold ${
                      mode === 'create' ? 'text-amber-200' : 'text-rose-300'
                    }`}
                  >
                    {mode === 'create'
                      ? 'Boyfriend · Private Home Creator'
                      : 'Girlfriend · Private Invitation'}
                  </span>
                </div>

                <div>
                  <label htmlFor="displayName" className="block text-xs font-medium text-rose-100/80 mb-1.5">
                    Your Display Name
                  </label>
                  <input
                    id="displayName"
                    type="text"
                    placeholder={mode === 'create' ? 'How your girlfriend sees you' : 'How your boyfriend sees you'}
                    {...register('displayName')}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50 focus:outline-none focus:border-rose-400"
                  />
                </div>
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="username" className="block text-xs font-medium text-rose-100/80 mb-1.5">
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Private username"
                  {...register('username')}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50 focus:outline-none focus:border-rose-400"
                />
                {errors.username && (
                  <p className="mt-1 text-xs text-rose-300">{errors.username.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-medium text-rose-100/80 mb-1.5">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  {...register('password')}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50 focus:outline-none focus:border-rose-400"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-300">{errors.password.message}</p>
                )}
              </div>
            </div>

            {serverError && (
              <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-rose-950/80 border border-rose-400/40 text-xs text-rose-200">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || joinBlocked}
              data-testid="auth-submit-button"
              className="w-full min-h-[48px] mt-2 px-5 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {mode === 'create' && <Sparkles className="w-4 h-4" />}
              {mode === 'join' && <UserPlus className="w-4 h-4" />}
              {mode === 'login' && <KeyRound className="w-4 h-4" />}
              <span>
                {busy
                  ? 'Opening your world...'
                  : mode === 'create'
                  ? 'Create Our Home'
                  : mode === 'join'
                  ? 'Join Our Home'
                  : 'Enter Our Forever Home'}
              </span>
            </button>

            <p className="flex items-center justify-center gap-1.5 text-xs text-rose-100/55 pt-1">
              <Lock className="w-3.5 h-3.5" />
              <span>Strictly limited to two authorized members per home</span>
              <Heart className="w-3.5 h-3.5 text-rose-400" />
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
