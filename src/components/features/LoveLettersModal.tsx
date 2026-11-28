import { useState } from 'react';
import { Mail, MailOpen, Send, X } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';

export function LoveLettersModal() {
  const activeModal = useAppStore((s) => s.activeModal);
  const setActiveModal = useAppStore((s) => s.setActiveModal);
  const letters = useAppStore((s) => s.letters);
  const setLetters = useAppStore((s) => s.setLetters);
  const user = useAppStore((s) => s.user);
  const showErrorToast = useAppStore((s) => s.showErrorToast);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (activeModal !== 'letters') return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setBusy(true);
    try {
      const res = await api.createLetter(title.trim(), content.trim());
      setLetters(res.letters);
      setTitle('');
      setContent('');
      setOpenedId(res.letter.id);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Could not send love letter');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenEnvelope = async (id: string, isRead: boolean, senderId: string) => {
    setOpenedId(openedId === id ? null : id);
    if (!isRead && senderId !== user?.id) {
      try {
        const res = await api.markLetterRead(id);
        setLetters(res.letters);
      } catch {
        // ignore read sync errors
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Private Love Letters"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl bg-[#1a1117] border border-rose-200/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-200/10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-rose-50">
              Love Letters
            </h2>
            <p className="text-xs text-rose-200/70">
              Private sealed envelopes shared only between the two of you
            </p>
          </div>
          <button
            type="button"
            aria-label="Close love letters"
            onClick={() => setActiveModal(null)}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto custom-scroll grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Compose Letter */}
          <form onSubmit={handleSend} className="md:col-span-5 space-y-3">
            <h3 className="text-sm font-semibold text-rose-100">Write a New Letter</h3>
            <div>
              <label htmlFor="letter-title" className="block text-xs text-rose-200/75 mb-1">
                Envelope Title
              </label>
              <input
                id="letter-title"
                type="text"
                placeholder="Open when you miss me..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
              />
            </div>
            <div>
              <label htmlFor="letter-body" className="block text-xs text-rose-200/75 mb-1">
                Your Words
              </label>
              <textarea
                id="letter-body"
                rows={6}
                placeholder="Write something from your heart..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
                className="w-full p-3.5 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{busy ? 'Sealing Envelope...' : 'Seal & Send Letter'}</span>
            </button>
          </form>

          {/* Animated Envelope Archive */}
          <div className="md:col-span-7 space-y-3">
            <h3 className="text-sm font-semibold text-rose-100">
              Your Envelopes ({letters.length})
            </h3>
            {letters.length === 0 ? (
              <p className="text-sm text-rose-200/60 py-6">
                No letters sealed yet. Write the very first love note for your partner.
              </p>
            ) : (
              <div className="space-y-3">
                {letters.map((letter) => {
                  const isOpen = openedId === letter.id;
                  return (
                    <div
                      key={letter.id}
                      className="rounded-2xl border border-rose-200/15 bg-[#23161e] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenEnvelope(letter.id, letter.isRead, letter.senderId)
                        }
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/5 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {isOpen ? (
                            <MailOpen className="w-5 h-5 text-amber-300 shrink-0" />
                          ) : (
                            <Mail className="w-5 h-5 text-rose-300 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-rose-50 truncate">
                              {letter.title}
                            </p>
                            <p className="text-xs text-rose-200/65">
                              From {letter.senderName} ·{' '}
                              {new Date(letter.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-amber-200/80 shrink-0">
                          {isOpen ? 'Close' : 'Open Envelope'}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="px-5 py-4 bg-[#f7efe9] text-[#2a1820] border-t border-rose-200/20">
                          <p className="font-display text-xl italic leading-relaxed whitespace-pre-wrap">
                            {letter.content}
                          </p>
                          <p className="mt-4 text-xs font-semibold text-rose-800">
                            Forever yours, {letter.senderName}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
