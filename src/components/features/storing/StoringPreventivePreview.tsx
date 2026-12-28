// Pratinjau di form Storing: aset Preventive Daily mana yang akan menerima foto peralatan ini, sebelum laporan dikirim.
import React, { useMemo } from 'react';
import { ClipboardCheck, AlertCircle } from 'lucide-react';
import { usePreventiveStore } from '../../../store/usePreventiveStore';
import { useMasterDataStore } from '../../../store/useMasterDataStore';
import { assetPlaceLabel } from '../../../lib/utils/kalibrasiPreventiveMatch';
import { MAX_PHOTOS_PER_ASSET } from '../../../lib/data/preventiveTypes';
import { planStoringAssets } from '../../../lib/utils/storingPreventiveAssets';
import type { StoringFormLike } from '../../../lib/utils/storingPreventiveAssets';

/** Lebih dari ini, daftar lokasi di judul lebih panjang daripada daftar asetnya sendiri. */
const MAX_TITLE_LOCATIONS = 3;

export const StoringPreventivePreview: React.FC<{ form: StoringFormLike; hasPhoto: boolean }> = ({ form, hasPhoto }) => {
  const assets = usePreventiveStore((s) => s.assets);
  const loadState = usePreventiveStore((s) => s.loadState);
  const penempatanData = useMasterDataStore((s) => s.penempatanData);

  const ready = form.peralatan.length > 0 && form.acLokasi.length > 0;
  const plan = useMemo(
    () => (ready && assets.length > 0 ? planStoringAssets(form, assets, penempatanData || []) : null),
    [form, assets, penempatanData, ready],
  );

  if (!ready) return null;
  if (!plan) {
    return (
      <p className="text-xs text-slate-500" data-testid="storing-preventive-preview">
        {loadState === 'error' ? 'Daftar aset Preventive tidak dapat dimuat.' : 'Memuat daftar aset Preventive…'}
      </p>
    );
  }
  if (plan.assets.length === 0 && plan.warehouse.length === 0) return null;

  const equip = form.peralatan.join(', ');
  const title = form.acLokasi.length <= MAX_TITLE_LOCATIONS ? `${equip} ${form.acLokasi.join(', ')}` : equip;
  const unit = form.peralatan.includes('Access Control') ? 'pintu/ruang' : 'aset';

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs space-y-2" data-testid="storing-preventive-preview">
      {plan.assets.length > 0 && (
        <>
          <p className="font-bold text-emerald-800 flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            {hasPhoto ? 'Foto ini juga masuk Preventive Daily:' : 'Tambahkan foto: fotonya masuk Preventive Daily:'}
          </p>
          <div className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 space-y-1.5">
            <p className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800 min-w-0 break-words">{title}</span>
              <span className="shrink-0 font-bold text-emerald-800">
                {plan.assets.length} {unit}
              </span>
            </p>
            <ul className="flex flex-wrap gap-1">
              {plan.assets.map((a) => (
                <li key={a.equipmentNumber} className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700">
                  {assetPlaceLabel(a)}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-emerald-900">Hanya peralatan di daftar ini yang menjadi Tersimpan. Aset yang sudah berfoto hari ini mendapat foto tambahan (maks. {MAX_PHOTOS_PER_ASSET}); foto lamanya tetap ada.</p>
        </>
      )}
      {plan.warehouse.length > 0 && (
        <p className="font-semibold text-amber-800 flex items-start gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />
          {plan.warehouse.map(assetPlaceLabel).join(', ')}: di gudang, foto tidak masuk Preventive.
        </p>
      )}
    </div>
  );
};
