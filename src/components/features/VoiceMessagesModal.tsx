import { useRef, useState } from 'react';
import { Mic, Square, X } from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';

export function VoiceMessagesModal() {
  const activeModal = useAppStore((s) => s.activeModal);
  const setActiveModal = useAppStore((s) => s.setActiveModal);
  const voiceMessages = useAppStore((s) => s.voiceMessages);
  const setVoiceMessages = useAppStore((s) => s.setVoiceMessages);
  const showErrorToast = useAppStore((s) => s.showErrorToast);

  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef<number>(0);

  if (activeModal !== 'voice') return null;

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const durationSec = Math.max(1, (Date.now() - startedAtRef.current) / 1000);
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        setBusy(true);
        try {
          const res = await api.uploadVoiceMessage(blob, durationSec);
          setVoiceMessages(res.voiceMessages);
        } catch (err) {
          showErrorToast(err instanceof Error ? err.message : 'Failed to save voice note');
        } finally {
          setBusy(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      showErrorToast('Microphone access is needed to record a voice note.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Voice Messages"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-3xl bg-[#1a1117] border border-rose-200/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-200/10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-rose-50">
              Voice Notes
            </h2>
            <p className="text-xs text-rose-200/70">
              Leave a gentle voice message for your partner to hear anytime
            </p>
          </div>
          <button
            type="button"
            aria-label="Close voice messages"
            onClick={() => setActiveModal(null)}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto custom-scroll">
          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#24161f] border border-rose-200/15">
            <div>
              <p className="text-sm font-medium text-rose-50">
                {recording ? 'Recording your voice...' : 'Record a New Voice Message'}
              </p>
              <p className="text-xs text-rose-200/65 mt-0.5">
                Stored privately inside your couple home
              </p>
            </div>
            {!recording ? (
              <button
                type="button"
                disabled={busy}
                onClick={startRecording}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Mic className="w-4 h-4" />
                <span>{busy ? 'Saving...' : 'Record'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 text-[#1b1008] text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Square className="w-4 h-4" />
                <span>Stop &amp; Save</span>
              </button>
            )}
          </div>

          {voiceMessages.length === 0 ? (
            <p className="text-sm text-rose-200/60 text-center py-6">
              No voice messages yet. Record a sweet note above.
            </p>
          ) : (
            <div className="space-y-3">
              {voiceMessages.map((vm) => (
                <div
                  key={vm.id}
                  className="p-4 rounded-2xl bg-[#22161e] border border-rose-200/10 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-rose-200/75">
                    <span className="font-semibold text-rose-50">{vm.senderName}</span>
                    <span className="tabular-nums">
                      {vm.durationSec}s · {new Date(vm.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <audio controls src={vm.storagePath} className="w-full h-10" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
