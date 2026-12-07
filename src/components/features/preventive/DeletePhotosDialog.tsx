import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, Trash2, X } from 'lucide-react';
import type { SavedPhoto } from '../../../lib/utils/preventiveStatus';
import { cloudinaryThumbUrl } from '../../../lib/utils/cloudinaryThumb';

interface Props {
  title: string;
  equipmentNumber: string;
  photos: SavedPhoto[];
  /** Mengembalikan true bila semua foto terpilih terhapus; dialog lalu ditutup. */
  onConfirm: (indexes: number[]) => Promise<boolean>;
  onClose: () => void;
}

const THUMB_PX = 96;

/**
 * Pilih foto yang akan dihapus. Satu foto: langsung konfirmasi. Beberapa foto: centang yang dihapus
 * (tidak ada yang tercentang di awal, supaya tidak ada foto terhapus karena salah ketuk).
 */
export const DeletePhotosDialog: React.FC<Props> = ({ title, equipmentNumber, photos, onConfirm, onClose }) => {
  const single = photos.length === 1;
  const [selected, setSelected] = useState<Set<number>>(() => new Set(single ? [photos[0].index] : []));
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  // Foto yang hilang dari daftar (mis. terhapus dari perangkat lain) tidak boleh tetap terpilih.
  const present = useMemo(() => new Set(photos.map((p) => p.index)), [photos]);
  const chosen = [...selected].filter((i) => present.has(i)).sort((a, b) => a - b);

  const toggle = (index: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const confirm = async () => {
    if (chosen.length === 0 || busy) return;
    setBusy(true);
    const ok = await onConfirm(chosen);
    setBusy(false);
    if (ok) onClose();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={busy ? undefined : onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Hapus foto ${title}`}
        data-testid="delete-photos-dialog"
        className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-slate-800 break-words">Hapus foto {title}</h3>
            <p className="mt-0.5 font-mono text-xs text-slate-500 break-all">{equipmentNumber}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup"
            className="shrink-0 min-h-[44px] min-w-[44px] -my-2 -mr-2 inline-flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-lg hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs font-medium text-slate-600">
          {single ? 'Foto ini akan dihapus permanen dari Preventive.' : `Pilih foto yang akan dihapus (${photos.length} foto). Foto yang tidak dipilih tetap tersimpan.`}
        </p>

        <ul className="grid grid-cols-3 gap-2" role={single ? undefined : 'group'} aria-label="Foto tersimpan">
          {photos.map((p, i) => {
            const on = selected.has(p.index);
            return (
              <li key={p.index}>
                <button
                  type="button"
                  role={single ? undefined : 'checkbox'}
                  aria-checked={single ? undefined : on}
                  aria-label={`Foto ke-${i + 1}${single ? '' : on ? ', dipilih untuk dihapus' : ''}`}
                  disabled={busy || single}
                  onClick={() => toggle(p.index)}
                  className={`relative block w-full aspect-square rounded-xl overflow-hidden border-2 bg-slate-200 transition-colors ${
                    on ? 'border-red-600' : 'border-slate-300'
                  } ${single ? 'cursor-default' : 'hover:border-red-400 active:scale-95'}`}
                >
                  <img
                    src={cloudinaryThumbUrl(p.secureUrl, THUMB_PX * 2)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.src !== p.secureUrl) img.src = p.secureUrl;
                    }}
                  />
                  {!single && (
                    <span
                      className={`absolute top-1 left-1 w-6 h-6 rounded-md border-2 inline-flex items-center justify-center ${
                        on ? 'bg-red-600 border-red-600 text-white' : 'bg-white/90 border-slate-400'
                      }`}
                      aria-hidden="true"
                    >
                      {on && <Check className="w-4 h-4" strokeWidth={3} />}
                    </span>
                  )}
                  <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1.5 text-[10px] font-bold text-white">{i + 1}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          {!single && photos.length > 1 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setSelected(chosen.length === photos.length ? new Set() : new Set(photos.map((p) => p.index)))}
              className="min-h-[44px] px-3 rounded-lg text-xs font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
            >
              {chosen.length === photos.length ? 'Batal pilih semua' : 'Pilih semua'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              ref={cancelRef}
              type="button"
              onClick={onClose}
              disabled={busy}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={busy || chosen.length === 0}
              className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-bold inline-flex items-center gap-1.5 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Trash2 className="w-4 h-4" aria-hidden="true" />}
              {busy ? 'Menghapus…' : `Hapus ${chosen.length > 0 ? chosen.length : ''} foto`.replace('  ', ' ')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
