import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Heart,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { api } from '../../services/api';
import { MEMORY_FRAME_PLACEMENTS } from '../../utils/houseLogic';

function AuthMemoryImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const authToken = useAppStore((s) => s.authToken);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(authToken ? null : src);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    fetch(src, {
      credentials: 'include',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    })
      .then((res) => (res.ok ? res.blob() : Promise.reject(new Error('Image fetch failed'))))
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setResolvedUrl(objectUrl);
      })
      .catch(() => {
        if (active) setResolvedUrl(src);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, authToken]);

  if (!resolvedUrl) return null;
  return <img src={resolvedUrl} alt={alt} className={className} />;
}

export function MemoryModal() {
  const memories = useAppStore((s) => s.memories);
  const selectedMemoryId = useAppStore((s) => s.selectedMemoryId);
  const activeModal = useAppStore((s) => s.activeModal);
  const openMemoryPopup = useAppStore((s) => s.openMemoryPopup);
  const closeMemoryPopup = useAppStore((s) => s.closeMemoryPopup);
  const setActiveModal = useAppStore((s) => s.setActiveModal);
  const setMemories = useAppStore((s) => s.setMemories);
  const showErrorToast = useAppStore((s) => s.showErrorToast);

  const selectedMemory = memories.find((m) => m.id === selectedMemoryId) || null;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [memoryDate, setMemoryDate] = useState('');
  const [caption, setCaption] = useState('');
  const [quote, setQuote] = useState('');
  const [busy, setBusy] = useState(false);
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedMemory) {
      setTitle(selectedMemory.title);
      setMemoryDate(selectedMemory.memoryDate);
      setCaption(selectedMemory.caption);
      setQuote(selectedMemory.quote);
      setEditing(false);
    }
  }, [selectedMemory?.id]);

  if (!selectedMemory && activeModal !== 'memories') return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemory) return;
    setBusy(true);
    try {
      const res = await api.updateMemory(selectedMemory.id, {
        title: title.trim() || selectedMemory.title,
        memoryDate: memoryDate.trim(),
        caption: caption.trim(),
        quote: quote.trim(),
      });
      setMemories(res.memories);
      setEditing(false);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Failed to save memory');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMemory) return;
    setBusy(true);
    try {
      const res = await api.uploadMemoryPhoto(selectedMemory.id, file);
      setMemories(res.memories);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleDeletePhoto = async () => {
    if (!selectedMemory) return;
    setBusy(true);
    try {
      const res = await api.deleteMemoryPhoto(selectedMemory.id);
      setMemories(res.memories);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Could not remove photo');
    } finally {
      setBusy(false);
    }
  };

  const handleSwapClick = async (targetId: string) => {
    if (!swapSourceId) {
      setSwapSourceId(targetId);
      return;
    }
    if (swapSourceId === targetId) {
      setSwapSourceId(null);
      return;
    }
    setBusy(true);
    try {
      const res = await api.swapMemories(swapSourceId, targetId);
      setMemories(res.memories);
      setSwapSourceId(null);
    } catch (err) {
      showErrorToast(err instanceof Error ? err.message : 'Failed to rearrange');
    } finally {
      setBusy(false);
    }
  };

  // Single Cinematic Memory Popup
  if (selectedMemory) {
    const idx = memories.findIndex((m) => m.id === selectedMemory.id);
    const prevMem = idx > 0 ? memories[idx - 1] : memories[memories.length - 1];
    const nextMem = idx < memories.length - 1 ? memories[idx + 1] : memories[0];
    const placement = MEMORY_FRAME_PLACEMENTS.find(
      (p) => p.slotIndex === selectedMemory.slotIndex,
    );

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={selectedMemory.title}
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      >
        <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto custom-scroll rounded-3xl bg-[#1a1117] border border-rose-200/20 shadow-2xl">
          <div className="flex items-center justify-between px-6 py-4 border-b border-rose-200/10">
            <div className="text-xs text-rose-200/75">
              Frame {selectedMemory.slotIndex} of 20
              {placement ? ` · ${placement.room}` : ''}
              {selectedMemory.memoryDate ? ` · ${selectedMemory.memoryDate}` : ''}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous memory"
                onClick={() => prevMem && openMemoryPopup(prevMem.id)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-rose-100 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next memory"
                onClick={() => nextMem && openMemoryPopup(nextMem.id)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-rose-100 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Close memory popup"
                onClick={closeMemoryPopup}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Large Photograph Frame */}
            <div className="md:col-span-7">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-amber-200/25 bg-[#120b10] flex items-center justify-center relative">
                {selectedMemory.imagePath ? (
                  <AuthMemoryImage
                    src={selectedMemory.imagePath}
                    alt={selectedMemory.title}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center px-6 py-8">
                    <Heart className="w-10 h-10 text-rose-300/60 mx-auto mb-3" />
                    <p className="font-display text-2xl text-rose-100">
                      {selectedMemory.title}
                    </p>
                    <p className="text-xs text-rose-200/60 mt-1">
                      Upload a cherished photograph for this frame
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors">
                  <Camera className="w-4 h-4" />
                  <span>{selectedMemory.imagePath ? 'Replace Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handlePhotoUpload}
                    disabled={busy}
                    className="sr-only"
                  />
                </label>
                {selectedMemory.imagePath && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeletePhoto}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-rose-950/70 border border-rose-200/15 text-xs text-rose-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Photo</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-rose-200/15 text-xs text-rose-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{editing ? 'Cancel Edit' : 'Edit Story'}</span>
                </button>
              </div>
            </div>

            {/* Title, Date, Caption, Quote or Edit Form */}
            <div className="md:col-span-5">
              {!editing ? (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-3xl font-semibold text-rose-50 leading-tight">
                      {selectedMemory.title}
                    </h2>
                    {selectedMemory.memoryDate && (
                      <p className="text-xs text-amber-200/80 mt-1">
                        {selectedMemory.memoryDate}
                      </p>
                    )}
                  </div>
                  <p className="text-sm text-rose-100/85 leading-relaxed">
                    {selectedMemory.caption || 'Add a personal caption about this day together.'}
                  </p>
                  {selectedMemory.quote && (
                    <blockquote className="pt-4 border-t border-rose-200/15 font-display text-xl italic text-rose-200">
                      {selectedMemory.quote}
                    </blockquote>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSave} className="space-y-3">
                  <div>
                    <label htmlFor="mem-title" className="block text-xs text-rose-200/80 mb-1">
                      Memory Title
                    </label>
                    <input
                      id="mem-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
                    />
                  </div>
                  <div>
                    <label htmlFor="mem-date" className="block text-xs text-rose-200/80 mb-1">
                      Date or Chapter
                    </label>
                    <input
                      id="mem-date"
                      type="text"
                      value={memoryDate}
                      onChange={(e) => setMemoryDate(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
                    />
                  </div>
                  <div>
                    <label htmlFor="mem-caption" className="block text-xs text-rose-200/80 mb-1">
                      Personal Caption
                    </label>
                    <textarea
                      id="mem-caption"
                      rows={3}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
                    />
                  </div>
                  <div>
                    <label htmlFor="mem-quote" className="block text-xs text-rose-200/80 mb-1">
                      Romantic Quote
                    </label>
                    <input
                      id="mem-quote"
                      type="text"
                      value={quote}
                      onChange={(e) => setQuote(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#120b10] border border-rose-200/20 text-sm text-rose-50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold cursor-pointer"
                  >
                    {busy ? 'Saving...' : 'Save Memory'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // All 20 Memories Grid Browser & Reorder Drawer
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Twenty Memory Frames"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-3xl bg-[#1a1117] border border-rose-200/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-rose-200/10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-rose-50">
              Our 20 Memory Frames
            </h2>
            <p className="text-xs text-rose-200/70 mt-0.5">
              {swapSourceId
                ? 'Select a second frame to swap positions'
                : 'Select any frame to upload photos, edit quotes, or swap order'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close memory gallery"
            onClick={() => setActiveModal(null)}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-rose-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto custom-scroll grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {memories.map((mem) => {
            const isSwapOrigin = swapSourceId === mem.id;
            const placement = MEMORY_FRAME_PLACEMENTS.find((p) => p.slotIndex === mem.slotIndex);
            return (
              <div
                key={mem.id}
                className={`rounded-2xl border p-3 flex flex-col justify-between transition-colors ${
                  isSwapOrigin
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-rose-200/15 bg-[#22161e]'
                }`}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => openMemoryPopup(mem.id)}
                    className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#150d12] border border-rose-200/10 mb-2.5 flex items-center justify-center cursor-pointer hover:opacity-90"
                  >
                    {mem.imagePath ? (
                      <AuthMemoryImage
                        src={mem.imagePath}
                        alt={mem.title}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="font-display text-lg text-rose-200/70 px-2 text-center">
                        #{mem.slotIndex} · {mem.title}
                      </span>
                    )}
                  </button>
                  <p className="text-xs text-rose-200/65">
                    Frame {mem.slotIndex} · {placement?.room || 'Gallery'}
                  </p>
                  <h3 className="text-sm font-semibold text-rose-50 truncate mt-0.5">
                    {mem.title}
                  </h3>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-rose-200/10">
                  <button
                    type="button"
                    onClick={() => openMemoryPopup(mem.id)}
                    className="text-xs font-medium text-rose-300 hover:text-rose-200 cursor-pointer py-1"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwapClick(mem.id)}
                    disabled={busy}
                    className="text-xs text-amber-200/80 hover:text-amber-100 flex items-center gap-1 cursor-pointer py-1"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>{isSwapOrigin ? 'Cancel' : swapSourceId ? 'Swap Here' : 'Reorder'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
