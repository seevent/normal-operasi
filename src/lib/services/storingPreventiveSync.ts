// src/lib/services/storingPreventiveSync.ts
// Kolase Storing -> foto group Preventive DAILY untuk tiap group asset yang tersentuh laporan.
// Foto diunggah lewat jalur Preventive biasa (usePreventiveStore.upload dengan pseudo-peralatan GRP:{id}), jadi aturan,
// nama file, batas 10 foto per group, status, Retry, dan hapus foto di tab Preventive sama persis dengan unggahan manual.
// Foto group menjadikan setiap anggota group yang belum punya foto sendiri "Tersimpan" (lihat deriveAssetStatus).

import { usePreventiveStore } from '../../store/usePreventiveStore';
import { countedAssetsForPeriod } from '../utils/preventiveGrouping';
import type { PreventiveAsset } from '../utils/preventiveGrouping';
import { groupPseudoAsset, groupRowId } from '../utils/preventiveGroups';
import type { PreventiveGroup } from '../utils/preventiveGroups';
import type { PenempatanLike } from '../utils/kalibrasiPreventiveMatch';
import { rowKey } from '../utils/preventiveStatus';
import { planStoringGroups, storingDailyKey } from '../utils/storingPreventiveGroups';
import type { StoringFormLike, StoringGroupPlan } from '../utils/storingPreventiveGroups';

export interface StoringPreventiveResult {
  /** Alasan tidak ada yang dikirim; null bila pengiriman dijalankan. */
  skipped: string | null;
  plan: StoringGroupPlan<PreventiveAsset> | null;
  /** Group yang foto group-nya tersimpan / gagal (gagal bisa di-Retry dari tab Preventive). */
  saved: PreventiveGroup[];
  failed: PreventiveGroup[];
}

interface SyncInput {
  form: StoringFormLike;
  penempatan: readonly PenempatanLike[];
  /** Tanggal form Storing (tanggal dinas, YYYY-MM-DD). */
  tanggal: string;
  /** Pukul selesai Storing (HH:MM WIB); menentukan hari Preventive Daily yang dituju. */
  jam: string;
  /** Kolase Storing (atau satu-satunya foto). null bila laporan tanpa foto. */
  collage: Blob | null;
}

/** Rencana group tujuan (tanpa unggah); untuk pratinjau di form Storing. */
export const previewStoringPreventive = (
  form: StoringFormLike,
  assets: readonly PreventiveAsset[],
  groups: readonly PreventiveGroup[],
  penempatan: readonly PenempatanLike[],
): StoringGroupPlan<PreventiveAsset> => planStoringGroups(form, countedAssetsForPeriod([...assets], 'DAILY'), groups, penempatan);

export async function sendStoringCollageToPreventive(input: SyncInput): Promise<StoringPreventiveResult> {
  const empty = (skipped: string, plan: StoringGroupPlan<PreventiveAsset> | null = null): StoringPreventiveResult => ({ skipped, plan, saved: [], failed: [] });
  if (!input.collage) return empty('Laporan Storing tanpa foto.');

  const store = usePreventiveStore.getState();
  await store.refresh({ reloadAssets: store.assets.length === 0 });
  const { keys, assets, groups, clockOffsetMs } = usePreventiveStore.getState();
  if (!keys) return empty('Data Preventive tidak dapat dimuat.');

  const plan = previewStoringPreventive(input.form, assets, groups, input.penempatan);
  if (plan.targets.length === 0) {
    return empty(plan.noQr.length > 0 ? 'Group asset belum punya QR code.' : 'Tidak ada group asset Preventive yang cocok.', plan);
  }

  // Server selalu mencatat ke periode yang sedang berjalan; Storing dari hari Daily yang sudah tutup tidak boleh masuk hari ini.
  const storingKey = storingDailyKey(input.tanggal, input.jam, Date.now() + clockOffsetMs);
  if (storingKey !== keys.DAILY) return empty(`Waktu Storing di luar periode Daily yang berjalan (mulai ${keys.DAILY} 07.00).`, plan);

  const saved: PreventiveGroup[] = [];
  const failed: PreventiveGroup[] = [];
  await Promise.all(
    plan.targets.map(async ({ group }) => {
      const k = rowKey('DAILY', groupRowId(group.id));
      const photoCount = () => {
        const s = usePreventiveStore.getState().saved[k];
        return s && s.periodKey === keys.DAILY ? s.photos.length : 0;
      };
      const before = photoCount();
      await usePreventiveStore.getState().upload('DAILY', groupPseudoAsset(group), input.collage as Blob);
      // Dihitung tersimpan hanya bila jumlah foto group benar-benar bertambah (store bisa batal tanpa status, mis. batas 10 foto).
      (photoCount() > before ? saved : failed).push(group);
    }),
  );
  return { skipped: null, plan, saved, failed };
}
