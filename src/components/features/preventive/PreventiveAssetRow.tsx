import React, { useCallback, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Camera, Check, CheckCircle2, Circle, ExternalLink, FolderOpen, Loader2, Plus, QrCode, RotateCcw, Trash2 } from 'lucide-react';
import type { PreventiveAsset, RowStatus } from '../../../lib/utils/preventiveGrouping';
import { MAX_PHOTOS_PER_ASSET } from '../../../lib/data/preventiveTypes';
import type { LocalEntry, SavedEntry, SavedPhoto } from '../../../lib/utils/preventiveStatus';
import { cloudinaryThumbUrl } from '../../../lib/utils/cloudinaryThumb';
import { PhotoLightbox } from '../../shared/PhotoLightbox';
import { CopyPhotoLinkButton } from './CopyPhotoLinkButton';
import { DeletePhotosDialog } from './DeletePhotosDialog';

/** Sisi thumbnail di layar (px); Cloudinary diminta 2x agar tajam di layar retina. */
const THUMB_PX = 56;
/** Sisi thumbnail foto tambahan (foto ke-2 dan seterusnya). */
const EXTRA_THUMB_PX = 40;

const uploadedLabel = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const text = d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  return `Diunggah ${text} WIB`;
};

interface Props {
  asset: PreventiveAsset;
  /** Pengganti nomor equipment di baris (mis. baris foto group yang tidak punya nomor equipment). */
  idLabel?: string;
  status: RowStatus;
  /** Tersimpan karena foto group asset (aset ini belum punya foto sendiri). */
  viaGroup?: boolean;
  /** Percobaan unggah di perangkat ini (hanya periode berjalan): sedang berjalan atau gagal. */
  local?: LocalEntry;
  saved?: SavedEntry;
  /** URL gambar QR code peralatan di Cloudinary (PRIMA/QR CODE); kosong bila belum ada. */
  qrUrl?: string;
  /** Tautan "Link Group" (isi QR group) di samping QR code; hanya baris foto group. */
  groupLink?: string | null;
  /** Foto tersimpan, tetapi tanggalnya mencurigakan (hanya peringatan). */
  warning?: string;
  /** Data periode belum dimuat: tombol dinonaktifkan agar foto tidak masuk ke periode yang salah. */
  disabled: boolean;
  onPick: (asset: PreventiveAsset, file: File) => void;
  /** Mengembalikan false bila berkas percobaan sebelumnya sudah tidak ada -> baris meminta foto lagi. */
  onRetry: (asset: PreventiveAsset) => Promise<boolean>;
  /** Hapus foto bernomor tertentu; true bila semuanya terhapus. */
  onDeletePhotos?: (asset: PreventiveAsset, indexes: number[]) => Promise<boolean>;
  /** Mode "1 foto → beberapa": baris menampilkan kotak centang sebagai ganti tombol foto. */
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (asset: PreventiveAsset) => void;
}

const BADGE: Record<RowStatus, { label: string; className: string; icon: React.ReactNode }> = {
  idle: { label: 'Belum', className: 'bg-slate-100 text-slate-700 border-slate-300', icon: <Circle className="w-3.5 h-3.5" aria-hidden="true" /> },
  uploading: { label: 'Mengunggah…', className: 'bg-blue-50 text-blue-800 border-blue-300', icon: <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> },
  saved: { label: 'Tersimpan', className: 'bg-emerald-50 text-emerald-800 border-emerald-300', icon: <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> },
  failed: { label: 'Gagal tersimpan', className: 'bg-red-50 text-red-800 border-red-300', icon: <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" /> },
};

const Thumb: React.FC<{ url: string; px: number }> = ({ url, px }) => (
  <img
    src={cloudinaryThumbUrl(url, px * 2)}
    alt=""
    loading="lazy"
    decoding="async"
    width={px}
    height={px}
    className="w-full h-full object-cover"
    onError={(e) => {
      // Bila transformasi Cloudinary ditolak, tampilkan foto aslinya.
      const img = e.currentTarget;
      if (img.src !== url) img.src = url;
    }}
  />
);

const PreventiveAssetRowBase: React.FC<Props> = ({ asset, idLabel, status, viaGroup, local, saved, qrUrl, groupLink, warning, disabled, onPick, onRetry, onDeletePhotos, selectable, selected, onToggleSelect }) => {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const closePreview = useCallback(() => setPreviewIndex(null), []);
  const [deleting, setDeleting] = useState(false);
  const closeDelete = useCallback(() => setDeleting(false), []);
  // Status "Tersimpan" berlaku bila ada satu foto; unggahan tambahan yang berjalan/gagal ditampilkan terpisah.
  const busy = local?.status === 'uploading';
  const failed = local?.status === 'failed';
  const badge = BADGE[busy ? 'uploading' : status];
  const photos: SavedPhoto[] = saved?.photos ?? [];
  const cover = photos[0];
  const extras = photos.slice(1);
  const full = photos.length >= MAX_PHOTOS_PER_ASSET;
  const openCamera = () => cameraRef.current?.click();
  const openFile = () => fileRef.current?.click();

  const handleButton = async () => {
    if (failed) {
      const resumed = await onRetry(asset);
      if (!resumed) openCamera();
      return;
    }
    openCamera();
  };

  const button = failed
    ? { label: 'Retry', icon: <RotateCcw className="w-4 h-4" aria-hidden="true" />, className: 'bg-red-600 text-white border-red-700 hover:bg-red-700' }
    : photos.length > 0
      ? { label: 'Tambah', icon: <Plus className="w-4 h-4" aria-hidden="true" />, className: 'bg-white text-blue-800 border-blue-300 hover:bg-blue-50' }
      : { label: 'Kamera', icon: <Camera className="w-4 h-4" aria-hidden="true" />, className: 'bg-blue-700 text-white border-blue-800 hover:bg-blue-800' };
  // Batas foto tercapai: tidak ada lagi yang bisa ditambah (kecuali mengulang unggahan yang gagal).
  const blocked = busy || disabled || (full && !failed);

  return (
    <li className="flex items-start gap-3 px-3 py-3 border-t border-slate-200 first:border-t-0">
      {selectable && (
        <button
          type="button"
          role="checkbox"
          aria-checked={!!selected}
          aria-label={`Pilih ${asset.name}`}
          onClick={() => onToggleSelect?.(asset)}
          disabled={busy || disabled}
          className="shrink-0 min-h-[44px] min-w-[44px] -my-1 -ml-1 inline-flex items-center justify-center disabled:opacity-50"
        >
          <span className={`w-7 h-7 rounded-lg border-2 inline-flex items-center justify-center ${selected ? 'bg-blue-700 border-blue-700 text-white' : 'border-slate-400 bg-white'}`}>
            {selected && <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />}
          </span>
        </button>
      )}
      {cover && (
        <button
          type="button"
          onClick={() => setPreviewIndex(0)}
          aria-label={`Lihat foto ${asset.name} lebih besar`}
          title="Klik untuk melihat foto lebih besar"
          className="shrink-0 rounded-lg overflow-hidden border border-slate-300 bg-slate-200 transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          style={{ width: THUMB_PX, height: THUMB_PX }}
        >
          <Thumb url={cover.secureUrl} px={THUMB_PX} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-slate-900 leading-snug break-words">{asset.name}</p>
        <p className="mt-0.5 font-mono text-[11px] text-slate-500 tracking-tight">{idLabel ?? asset.equipmentNumber}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${badge.className}`}>
            {badge.icon}
            {badge.label}
          </span>
          {viaGroup && status === 'saved' && !busy && (
            <span className="inline-flex items-center rounded-full border border-teal-300 bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800" data-testid="preventive-via-group">
              lewat foto group
            </span>
          )}
          {photos.length > 1 && (
            <span className="inline-flex items-center rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700">
              {photos.length} foto
            </span>
          )}
          {qrUrl && (
            <a
              href={qrUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Lihat QR code ${asset.name}`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 underline-offset-2 hover:underline"
            >
              <QrCode className="w-3 h-3" aria-hidden="true" />
              QR code
            </a>
          )}
          {groupLink && (
            <a
              href={groupLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Link Group ${asset.locationGroup || asset.name}, buka OPTIMA di tab baru`}
              data-testid="preventive-group-link"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 underline-offset-2 hover:underline"
            >
              Link Group
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
        </div>
        {extras.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {extras.map((p, i) => (
              <button
                key={p.index}
                type="button"
                onClick={() => setPreviewIndex(i + 1)}
                aria-label={`Lihat foto ke-${i + 2} ${asset.name} lebih besar`}
                className="rounded-md overflow-hidden border border-slate-300 bg-slate-200 transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                style={{ width: EXTRA_THUMB_PX, height: EXTRA_THUMB_PX }}
              >
                <Thumb url={p.secureUrl} px={EXTRA_THUMB_PX} />
              </button>
            ))}
          </div>
        )}
        {full && !failed && <p className="mt-1.5 text-[11px] font-medium text-slate-500">Batas {MAX_PHOTOS_PER_ASSET} foto tercapai.</p>}
        {warning && !busy && (
          <p role="status" className="mt-1.5 flex items-start gap-1 text-xs font-medium text-amber-800 leading-snug">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />
            {warning}
          </p>
        )}
        {failed && local?.error && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-red-700 leading-snug">
            {local.error}
          </p>
        )}
      </div>

      {/* Tanpa "image/*": iOS Safari mengubah HEIC menjadi JPEG hanya bila accept menyebut format spesifik.
          Kamera memakai capture; Pilih file tidak, sehingga HP menawarkan galeri/berkas dan PC membuka dialog file. */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        aria-label={`Foto kamera ${asset.name}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onPick(asset, file);
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label={`Foto dari berkas ${asset.name}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onPick(asset, file);
        }}
      />
      <div className={`shrink-0 flex-col gap-1.5 ${selectable ? 'hidden' : 'flex'}`}>
        <button
          type="button"
          onClick={handleButton}
          disabled={blocked}
          aria-label={`${button.label} foto ${asset.name}`}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[104px] rounded-xl border px-3 text-sm font-bold shadow-sm transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${button.className}`}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : button.icon}
          {busy ? 'Tunggu' : button.label}
        </button>
        <button
          type="button"
          onClick={openFile}
          disabled={blocked}
          aria-label={`Pilih file foto ${asset.name}`}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[104px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FolderOpen className="w-4 h-4" aria-hidden="true" />
          Pilih file
        </button>
        {cover && (
          <CopyPhotoLinkButton
            url={cover.secureUrl}
            label={`foto ${asset.name}`}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[104px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 active:scale-95"
          />
        )}
        {onDeletePhotos && photos.length > 0 && (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            disabled={busy || disabled}
            aria-label={`Hapus foto ${asset.name}`}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[104px] rounded-xl border border-red-300 bg-white px-3 text-sm font-bold text-red-700 shadow-sm transition-colors hover:bg-red-50 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            Hapus foto
          </button>
        )}
      </div>
      {deleting && onDeletePhotos && photos.length > 0 && (
        <DeletePhotosDialog
          title={asset.name}
          equipmentNumber={idLabel ?? asset.equipmentNumber}
          photos={photos}
          onConfirm={(indexes) => onDeletePhotos(asset, indexes)}
          onClose={closeDelete}
        />
      )}
      {previewIndex !== null && photos[previewIndex] && (
        <PhotoLightbox
          url={photos[previewIndex].secureUrl}
          title={asset.name}
          subtitle={photos.length > 1 ? `${idLabel ?? asset.equipmentNumber} · foto ${previewIndex + 1} dari ${photos.length}` : (idLabel ?? asset.equipmentNumber)}
          caption={uploadedLabel(photos[previewIndex].uploadedAt)}
          action={
            <CopyPhotoLinkButton
              key={photos[previewIndex].index}
              url={photos[previewIndex].secureUrl}
              label={`foto ke-${previewIndex + 1} ${asset.name}`}
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 transition-colors"
            />
          }
          onClose={closePreview}
        />
      )}
    </li>
  );
};

export const PreventiveAssetRow = React.memo(PreventiveAssetRowBase);
