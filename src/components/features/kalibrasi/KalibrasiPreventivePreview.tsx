// Pratinjau per lokasi Kalibrasi: aset Preventive MONTHLY mana yang akan menerima foto kalibrasi,
// dan peralatan mana yang tidak punya pasangan aset Preventive (sehingga fotonya tidak masuk ke Preventive).
import React, { useMemo } from 'react';
import { ClipboardCheck, AlertCircle } from 'lucide-react';
import { usePreventiveStore } from '../../../store/usePreventiveStore';
import { useMasterDataStore } from '../../../store/useMasterDataStore';
import { previewKalibrasiPreventive } from '../../../lib/services/kalibrasiPreventiveSync';
import type { KalibrasiEntryLike } from '../../../lib/utils/kalibrasiPreventiveMatch';

export const KalibrasiPreventivePreview: React.FC<{ entry: KalibrasiEntryLike }> = ({ entry }) => {
  const assets = usePreventiveStore((s) => s.assets);
  const loadState = usePreventiveStore((s) => s.loadState);
  const penempatanData = useMasterDataStore((s) => s.penempatanData);

  const hasLocation = entry.peralatan.includes('Access Control') ? (entry.acLokasi ?? []).length > 0 : Boolean(entry.lokasi1);
  const result = useMemo(
    () => (hasLocation && assets.length > 0 ? previewKalibrasiPreventive([entry], assets, penempatanData) : null),
    [entry, assets, penempatanData, hasLocation],
  );

  if (entry.peralatan.length === 0 || !hasLocation) return null;
  if (!result) {
    return (
      <p className="text-xs text-slate-500" data-testid="kalibrasi-preventive-preview">
        {loadState === 'error' ? 'Daftar aset Preventive tidak dapat dimuat.' : 'Memuat daftar aset Preventive…'}
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs space-y-2" data-testid="kalibrasi-preventive-preview">
      <p className="font-bold text-emerald-800 flex items-center gap-1.5">
        <ClipboardCheck className="w-4 h-4" />
        Foto kalibrasi juga masuk ke Preventive Monthly: {result.assets.length} aset
      </p>
      {result.assets.length > 0 && (
        <ul className="text-emerald-900 space-y-0.5 pl-5 list-disc max-h-32 overflow-y-auto">
          {result.assets.map((a) => (
            <li key={a.equipmentNumber}>{a.name}</li>
          ))}
        </ul>
      )}
      {result.unmatched.length > 0 && (
        <div className="text-amber-800 space-y-0.5">
          <p className="font-semibold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" /> Tidak masuk Preventive:
          </p>
          <ul className="pl-5 list-disc">
            {result.unmatched.map((u) => (
              <li key={u.label}>
                {u.label} — {u.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
