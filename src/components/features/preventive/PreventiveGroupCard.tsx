import React from 'react';
import { CheckCircle2, ChevronDown, Images, MapPin, QrCode } from 'lucide-react';
import type { PreventivePeriod } from '../../../lib/data/preventiveTypes';
import type { PreventiveAsset, RowStatus } from '../../../lib/utils/preventiveGrouping';
import { rowKey } from '../../../lib/utils/preventiveStatus';
import type { LocalEntry, SavedEntry } from '../../../lib/utils/preventiveStatus';
import { PreventiveAssetRow } from './PreventiveAssetRow';

export interface CardSection {
  key: string;
  label: string;
  total: number;
  saved: number;
  assets: PreventiveAsset[];
}

/**
 * Satu kartu yang bisa dibuka/tutup. Kartu 'lokasi': judul jenis, bagian per lokasi.
 * Kartu 'flat' (group asset Access Control System, peralatan pemeriksaan per tempat): satu daftar aset tanpa judul bagian.
 */
export interface CardGroup {
  key: string;
  title: string;
  total: number;
  saved: number;
  sectionKind: 'lokasi' | 'flat';
  sections: CardSection[];
}

interface Props {
  period: PreventivePeriod;
  group: CardGroup;
  open: boolean;
  onToggle: (assetType: string) => void;
  statusFor: (asset: PreventiveAsset) => RowStatus;
  saved: Record<string, SavedEntry>;
  locals: Record<string, LocalEntry>;
  warnings: Record<string, string>;
  /** Nomor equipment → URL gambar QR code di Cloudinary. */
  qrUrls: Record<string, string>;
  /** URL gambar QR code kartu group asset OPTIMA (hanya kartu group Access Control System). */
  groupQrUrl?: string;
  disabled: boolean;
  onPick: (asset: PreventiveAsset, file: File) => void;
  onRetry: (asset: PreventiveAsset) => Promise<boolean>;
  onDeletePhotos?: (asset: PreventiveAsset, indexes: number[]) => Promise<boolean>;
  /** Mode "1 foto → beberapa": alat yang dicentang (kunci = nomor equipment). */
  selection?: { selected: Set<string>; toggle: (asset: PreventiveAsset) => void } | null;
  /** Unggah banyak foto sekaligus, satu foto per peralatan di kartu ini. */
  onBulkPick?: (cardKey: string, files: File[]) => void;
}

const percent = (saved: number, total: number): number => (total === 0 ? 0 : Math.round((saved / total) * 100));

export const PreventiveGroupCard: React.FC<Props> = ({ period, group, open, onToggle, statusFor, saved, locals, warnings, qrUrls, groupQrUrl, disabled, onPick, onRetry, onDeletePhotos, selection, onBulkPick }) => {
  const label = group.title;
  const complete = group.total > 0 && group.saved === group.total;
  const panelId = `prev-${period}-${group.key.replace(/[^A-Za-z0-9]+/g, '-')}`;

  return (
    <section className="rounded-2xl border border-slate-300 bg-white shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => onToggle(group.key)}
        aria-expanded={open}
        aria-controls={panelId}
        className={`w-full min-h-[56px] flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${complete ? 'bg-emerald-50 hover:bg-emerald-100' : 'bg-slate-50 hover:bg-slate-100'}`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">{label}</h3>
            {complete && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-label="Semua tersimpan" />}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
              <div className={`h-full rounded-full transition-all ${complete ? 'bg-emerald-500' : 'bg-blue-600'}`} style={{ width: `${percent(group.saved, group.total)}%` }} />
            </div>
            <span className="text-xs font-bold tabular-nums text-slate-700 shrink-0">
              {group.saved}/{group.total}
            </span>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-slate-500 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div id={panelId} className="border-t border-slate-300">
          {groupQrUrl && (
            <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-50/60">
              <a
                href={groupQrUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Lihat QR code group asset ${label}`}
                data-testid="preventive-group-qr"
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-blue-700 underline-offset-2 hover:underline"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                QR code group asset
              </a>
            </div>
          )}
          {onBulkPick && !selection && group.total > 1 && (
            <div className="px-3.5 py-2.5 border-b border-slate-200">
              <label
                className={`min-h-[44px] rounded-xl bg-blue-700 text-white text-[13px] font-bold flex items-center justify-center gap-1.5 px-2 text-center shadow-sm ${
                  disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer hover:bg-blue-800'
                }`}
              >
                <Images className="w-4 h-4 shrink-0" aria-hidden="true" />
                Unggah banyak foto {label}
                {/* Tanpa "image/*": iOS Safari mengubah HEIC menjadi JPEG hanya bila accept menyebut format spesifik. */}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  aria-label={`Pilih banyak foto untuk ${label}, satu foto untuk satu peralatan`}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = '';
                    if (files.length > 0) onBulkPick(group.key, files);
                  }}
                />
              </label>
            </div>
          )}
          {group.sections.map((loc) => (
            <div key={loc.key}>
              {group.sectionKind === 'lokasi' && (
                <div className="flex items-center justify-between gap-2 bg-blue-50/70 px-3.5 py-1.5 border-b border-slate-200">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-blue-900 min-w-0">
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{loc.label}</span>
                  </h4>
                  <span className="text-[11px] font-bold tabular-nums text-blue-900 shrink-0">
                    {loc.saved}/{loc.total}
                  </span>
                </div>
              )}
              <ul>
                {loc.assets.map((asset) => {
                  const k = rowKey(period, asset.equipmentNumber);
                  return (
                    <PreventiveAssetRow
                      key={asset.equipmentNumber}
                      asset={asset}
                      status={statusFor(asset)}
                      local={locals[k]}
                      saved={saved[k]}
                      qrUrl={qrUrls[asset.equipmentNumber]}
                      warning={warnings[k]}
                      disabled={disabled}
                      onPick={onPick}
                      onRetry={onRetry}
                      onDeletePhotos={onDeletePhotos}
                      selectable={!!selection}
                      selected={selection?.selected.has(asset.equipmentNumber)}
                      onToggleSelect={selection?.toggle}
                    />
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
