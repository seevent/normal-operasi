// Pratinjau di form Storing: group asset Preventive Daily mana yang akan menerima kolase sebagai foto group,
// berapa aset yang ikut "Tersimpan", dan group yang dilewati karena belum punya QR code.
import React, { useMemo } from 'react';
import { ClipboardCheck, AlertCircle } from 'lucide-react';
import { usePreventiveStore } from '../../../store/usePreventiveStore';
import { useMasterDataStore } from '../../../store/useMasterDataStore';
import { previewStoringPreventive } from '../../../lib/services/storingPreventiveSync';
import type { StoringFormLike } from '../../../lib/utils/storingPreventiveGroups';

export const StoringPreventivePreview: React.FC<{ form: StoringFormLike; hasPhoto: boolean }> = ({ form, hasPhoto }) => {
  const assets = usePreventiveStore((s) => s.assets);
  const groups = usePreventiveStore((s) => s.groups);
  const loadState = usePreventiveStore((s) => s.loadState);
  const penempatanData = useMasterDataStore((s) => s.penempatanData);

  const ready = form.peralatan.length > 0 && form.acLokasi.length > 0;
  const plan = useMemo(
    () => (ready && assets.length > 0 ? previewStoringPreventive(form, assets, groups, penempatanData || []) : null),
    [form, assets, groups, penempatanData, ready],
  );

  if (!ready) return null;
  if (!plan) {
    return (
      <p className="text-xs text-slate-500" data-testid="storing-preventive-preview">
        {loadState === 'error' ? 'Daftar aset Preventive tidak dapat dimuat.' : 'Memuat daftar aset Preventive…'}
      </p>
    );
  }
  if (plan.targets.length === 0 && plan.noQr.length === 0) return null;

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs space-y-2" data-testid="storing-preventive-preview">
      {plan.targets.length > 0 && (
        <>
          <p className="font-bold text-emerald-800 flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            {hasPhoto ? 'Kolase ini juga masuk Preventive Daily sebagai foto group:' : 'Tambahkan foto: kolasenya masuk Preventive Daily sebagai foto group:'}
          </p>
          <ul className="space-y-1">
            {plan.targets.map((t) => (
              <li key={t.group.id} className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-2 py-1.5">
                <span className="font-semibold text-slate-800 min-w-0 break-words">{t.group.name}</span>
                <span className="shrink-0 text-slate-600">{t.members} aset Tersimpan</span>
              </li>
            ))}
          </ul>
          <p className="text-emerald-900">Semua anggota group ikut Tersimpan, termasuk peralatan yang tidak dicentang di form ini.</p>
        </>
      )}
      {plan.noQr.length > 0 && (
        <div className="text-amber-800 space-y-0.5">
          <p className="font-semibold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Dilewati, group belum punya QR code (unggah di tab Data):
          </p>
          <ul className="pl-5 list-disc">
            {plan.noQr.map((t) => (
              <li key={t.group.id}>{t.group.name}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
