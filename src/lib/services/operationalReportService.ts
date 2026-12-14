// src/lib/services/operationalReportService.ts

import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../supabaseClient.ts';
import { newestSummaryRow, type SummaryRow } from '../utils/serviceabilityEdit.ts';
import { formatNamaPersonel, toTitleCase } from '../data/masterData.ts';
import { isTidakHadir } from '../data/kehadiranStatus.ts';
import { sayPet } from '../../store/useAppStore.ts';
import { assignReportShift, shiftDateString } from '../utils/shiftAssignment.ts';

export interface OperationalLog {
  id?: string;
  tanggal: string; // YYYY-MM-DD
  shift: 'PS' | 'M' | string;
  jenis: 'Perbaikan' | 'Storing' | 'Kegiatan' | 'Kalibrasi' | string;
  waktu?: string;
  lokasi: string;
  peralatan: string;
  kategori_maintenance?: 'CORRECTIVE' | 'PREVENTIVE' | 'LAIN - LAIN' | 'STORING' | 'KEGIATAN' | string;
  uraian: string;
  tindak_lanjut?: string;
  status?: string;
  teknisi?: string;
  foto_urls?: string[];
  created_at?: string;
}

export interface ChecklistSummaryItem {
  no: number;
  nama: string;
  total: number;
  operasi: number;
  rusak: number;
  persenOperasi: number;
  persenRusak: number;
}

// Cache untuk mencegah double insert log operasional dalam rentang waktu singkat
const recentOperationalLogs = new Set<string>();

/**
 * Menyimpan catatan kegiatan harian dari tab manapun ke Supabase
 */
export const saveOperationalLog = async (log: OperationalLog) => {
  try {
    // Kunci deduplikasi berdasarkan atribut data utama
    const dedupeKey = `${log.tanggal}|${log.shift}|${log.jenis}|${log.lokasi}|${log.peralatan}|${log.uraian}|${log.waktu}`;
    if (recentOperationalLogs.has(dedupeKey)) {
      console.warn('⚠️ Mencegah double save ke database (duplicate log diabaikan):', dedupeKey);
      return { success: true, duplicated: true };
    }
    recentOperationalLogs.add(dedupeKey);
    // Buka kembali kunci setelah 10 detik
    setTimeout(() => {
      recentOperationalLogs.delete(dedupeKey);
    }, 10000);

    // Sanitasi foto_urls: HANYA izinkan string URL web valid (http/https) dengan panjang < 500 karakter
    // Larang mutlak Base64 agar kuota database Supabase aman
    const safeFotoUrls = (log.foto_urls || []).filter(
      (url): url is string => typeof url === 'string' &&
        (url.startsWith('https://') || url.startsWith('http://')) &&
        !url.startsWith('data:') &&
        url.length < 500
    );

    const payload = {
      tanggal: log.tanggal,
      shift: log.shift,
      jenis: log.jenis,
      waktu: log.waktu || '-',
      lokasi: log.lokasi || '-',
      peralatan: log.peralatan || '-',
      kategori_maintenance: log.kategori_maintenance || 'CORRECTIVE',
      uraian: log.uraian || '-',
      tindak_lanjut: log.tindak_lanjut || '-',
      status: log.status || 'Normal Operasi',
      teknisi: log.teknisi || '-',
      foto_urls: safeFotoUrls
    };

    const { data, error } = await supabase
      .from('laporan_operasional')
      .insert([payload])
      .select();

    if (error) {
      console.error('Error saveOperationalLog Supabase:', error);
      // Penyimpanan berjalan di latar belakang setelah share, jadi tanpa kabar
      // ini kegagalannya tidak akan pernah terlihat oleh petugas.
      sayPet('Laporan sudah dibagikan, tetapi gagal tersimpan ke database. Mohon kirim ulang saat koneksi membaik.', 'error');
      return { success: false, error };
    }

    sayPet('Scan selesai, laporan tersimpan ke database. Clear!', 'success');
    return { success: true, data };
  } catch (err) {
    console.error('Catch saveOperationalLog:', err);
    sayPet('Laporan sudah dibagikan, tetapi gagal tersimpan ke database. Mohon kirim ulang saat koneksi membaik.', 'error');
    return { success: false, error: err };
  }
};

/**
 * Format objek Date menjadi string YYYY-MM-DD lokal
 */
export const getLocalDateString = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Menentukan tanggal & dinas default pada Tab Report:
 * - Setiap jam 10:00 WIB berubah dari tanggal hari sebelumnya menjadi hari ini, dan dinas M hari sebelumnya menjadi PS hari ini.
 * - Setiap jam 22:00 WIB berubah hanya merubah dinas PS hari ini menjadi dinas M hari ini.
 * Rentang waktu:
 * - 00:00 - 09:59 WIB: Tanggal hari sebelumnya, Dinas M
 * - 10:00 - 21:59 WIB: Tanggal hari ini, Dinas PS
 * - 22:00 - 23:59 WIB: Tanggal hari ini, Dinas M
 */
export const getReportDefaultDateAndShift = (d: Date = new Date()): { date: string; shift: 'PS' | 'M' } => {
  const h = d.getHours();
  if (h < 10) {
    const yesterday = new Date(d);
    yesterday.setDate(yesterday.getDate() - 1);
    return { date: getLocalDateString(yesterday), shift: 'M' };
  } else if (h < 22) {
    return { date: getLocalDateString(d), shift: 'PS' };
  } else {
    return { date: getLocalDateString(d), shift: 'M' };
  }
};

/**
 * Menentukan tanggal operasional & dinas saat data diinput:
 * Batas data:
 * - Shift M hari sebelumnya: batasnya setiap jam 8 pagi (00:00 - 07:59 -> Shift M hari sebelumnya)
 * - Shift PS hari ini: batasnya jam 20:00 (08:00 - 19:59 -> Shift PS hari ini)
 * - Shift M hari ini: 20:00 - 23:59 -> Shift M hari ini
 */
export const getOperationalShiftAndDate = (d: Date = new Date()): { date: string; shift: 'PS' | 'M' } => {
  const h = d.getHours();
  if (h < 8) {
    const yesterday = new Date(d);
    yesterday.setDate(yesterday.getDate() - 1);
    return { date: getLocalDateString(yesterday), shift: 'M' };
  } else if (h < 20) {
    return { date: getLocalDateString(d), shift: 'PS' };
  } else {
    return { date: getLocalDateString(d), shift: 'M' };
  }
};

/**
 * Menentukan tanggal & dinas logis dari input tanggal+waktu bebas (misal form BA Serah Terima):
 * - 00:00 - 07:59 WIB: Shift Malam, tanggal logis = hari sebelumnya dari tanggal input.
 * - 08:00 - 19:59 WIB: Shift Pagi/Siang, tanggal logis = tanggal input.
 * - 20:00 - 23:59 WIB: Shift Malam, tanggal logis = tanggal input.
 */
export const calculateOperationalShift = (
  targetDateInput: string,
  targetTimeInput: string
): { targetDate: string; targetShiftCode: 'PS' | 'M'; shiftLabel: string } => {
  const parts = targetDateInput.split('-').map(Number);
  let hour = parseInt((targetTimeInput || '').split(':')[0], 10);
  if (isNaN(hour)) hour = new Date().getHours();

  const logicalDate = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  const isPagi = hour >= 8 && hour < 20;
  if (hour < 8) {
    logicalDate.setDate(logicalDate.getDate() - 1);
  }

  const targetDate = getLocalDateString(logicalDate);
  const targetShiftCode: 'PS' | 'M' = isPagi ? 'PS' : 'M';
  const shiftLabel = isPagi ? 'Shift Pagi/Siang' : 'Shift Malam';

  return { targetDate, targetShiftCode, shiftLabel };
};

/**
 * Tanggal & shift yang disimpan untuk entri Perbaikan, Storing, Kegiatan, dan Kalibrasi.
 * Shift mengikuti pukul mulai pekerjaan (lihat `assignReportShift`), bukan jam laporan dibuat.
 * Tanpa pukul yang terbaca, kembali ke tanggal form dan shift saat ini.
 */
export const resolveLogShift = (
  tanggal: string | undefined,
  waktu: string | undefined,
  now: Date = new Date()
): { tanggal: string; shift: 'PS' | 'M' } => {
  const current = getOperationalShiftAndDate(now);
  const formDate = tanggal || current.date;
  return assignReportShift(formDate, waktu, now) || { tanggal: formDate, shift: current.shift };
};

/** Laporan shift tempat sebuah log ditampilkan; log tanpa pukul terbaca tetap di tanggal & shift tersimpannya. */
export const getLogReportShift = (log: OperationalLog): { tanggal: string; shift: string } =>
  assignReportShift(log.tanggal, log.waktu, log.created_at) || { tanggal: log.tanggal, shift: log.shift };

export interface OnDutyShiftWindow {
  targetDate: string;
  targetShiftCode: 'PS' | 'M';
}

/**
 * Jendela tampil daftar personel berdinas untuk form dengan input tanggal+pukul bebas (BA Serah Terima).
 * Shift PS tampil 08:00 - 21:59 pada tanggalnya; shift M tampil 20:00 tanggalnya sampai 09:59 hari berikutnya.
 * Pada irisan (08:00 - 09:59 dan 20:00 - 21:59) personel PS dan M tampil bersamaan:
 * - 00:00 - 07:59: M tanggal sebelumnya
 * - 08:00 - 09:59: PS tanggal ini + M tanggal sebelumnya
 * - 10:00 - 19:59: PS tanggal ini
 * - 20:00 - 21:59: PS tanggal ini + M tanggal ini
 * - 22:00 - 23:59: M tanggal ini
 */
export const resolveOnDutyShiftWindows = (
  targetDateInput: string,
  targetTimeInput: string
): { windows: OnDutyShiftWindow[]; shiftLabel: string } => {
  const parts = targetDateInput.split('-').map(Number);
  let hour = parseInt((targetTimeInput || '').split(':')[0], 10);
  if (isNaN(hour)) hour = new Date().getHours();

  const inputDate = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  const previousDate = new Date(inputDate);
  previousDate.setDate(previousDate.getDate() - 1);

  const ps: OnDutyShiftWindow = { targetDate: getLocalDateString(inputDate), targetShiftCode: 'PS' };
  const mToday: OnDutyShiftWindow = { targetDate: getLocalDateString(inputDate), targetShiftCode: 'M' };
  const mPrevious: OnDutyShiftWindow = { targetDate: getLocalDateString(previousDate), targetShiftCode: 'M' };

  let windows: OnDutyShiftWindow[];
  if (hour < 8) windows = [mPrevious];
  else if (hour < 10) windows = [ps, mPrevious];
  else if (hour < 20) windows = [ps];
  else if (hour < 22) windows = [ps, mToday];
  else windows = [mToday];

  const shiftLabel =
    windows.length > 1 ? 'Shift Pagi/Siang & Malam' : windows[0].targetShiftCode === 'PS' ? 'Shift Pagi/Siang' : 'Shift Malam';
  return { windows, shiftLabel };
};

export interface OnDutyPersonel {
  id: string;
  /** Nama ringkas untuk laporan harian (Initial Report, Perbaikan). */
  name: string;
  /** Nama lengkap, untuk dokumen resmi seperti BA Serah Terima. */
  fullName?: string;
  unit: string;
  jabatan?: string;
  /** Shift asal personel; hanya diisi oleh `fetchOnDutyPersonnelAt`. */
  shift?: 'PS' | 'M';
}

/**
 * Mengambil daftar personel dinas yang aktif / hadir dari tabel jadwal_shift
 */
export const fetchOnDutyPersonnel = async (
  targetDate?: string,
  targetShift?: 'PS' | 'M'
): Promise<OnDutyPersonel[]> => {
  try {
    const { date: defaultDate, shift: defaultShift } = getOperationalShiftAndDate();
    const queryDate = targetDate || defaultDate;
    const queryShift = targetShift || defaultShift;

    const { data } = await supabase
      .from('jadwal_shift')
      .select('id, shift, status_kehadiran, personel:personel_id(id, nama, jabatan, unit_kerja(nama))')
      .eq('tanggal', queryDate)
      .neq('shift', 'D');

    if (!data) return [];

    return data
      .filter((d: any) => {
        const s = (d.shift || '').toUpperCase();
        // Izin/Sakit/Cuti/Off/Libur tidak bertugas, jadi tidak muncul di Initial Report, Perbaikan, dan BA Serah Terima.
        return s === queryShift && !isTidakHadir(d.status_kehadiran);
      })
      .map((d: any) => ({
        id: String(d.id),
        name: formatNamaPersonel(toTitleCase(d.personel?.nama || '')),
        fullName: toTitleCase((d.personel?.nama || '').trim()),
        unit: d.personel?.unit_kerja?.nama || 'API T2',
        jabatan: d.personel?.jabatan || ''
      }))
      .filter(p => Boolean(p.name));
  } catch (err) {
    console.error('Error in fetchOnDutyPersonnel:', err);
    return [];
  }
};

/**
 * Personel berdinas pada tanggal+pukul tertentu (lihat `resolveOnDutyShiftWindows`).
 * Pada jam irisan PS dan M, kedua shift digabung; satu orang hanya muncul sekali.
 */
export const fetchOnDutyPersonnelAt = async (
  targetDateInput: string,
  targetTimeInput: string
): Promise<{ list: OnDutyPersonel[]; shiftLabel: string; overlap: boolean }> => {
  const { windows, shiftLabel } = resolveOnDutyShiftWindows(targetDateInput, targetTimeInput);
  const results = await Promise.all(
    windows.map(async (w) => {
      const people = await fetchOnDutyPersonnel(w.targetDate, w.targetShiftCode);
      return people.map((p): OnDutyPersonel => ({ ...p, shift: w.targetShiftCode }));
    })
  );

  const seen = new Set<string>();
  const list: OnDutyPersonel[] = [];
  for (const p of results.flat()) {
    const key = (p.fullName || p.name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(p);
  }
  return { list, shiftLabel, overlap: windows.length > 1 };
};

/**
 * Validasi batas waktu kegiatan terhadap shift:
 * - Shift M: batas setiap jam 8 pagi (waktu 20:00 - 23:59 dan 00:00 - 08:00)
 * - Shift PS: batas setiap jam 20:00 (waktu 08:00 - 20:00)
 */
export const isTimeWithinShiftBoundary = (timeStr: string, shift: 'PS' | 'M' | string): boolean => {
  if (!timeStr || timeStr === '-' || shift === 'ALL') return true;
  const match = timeStr.match(/(\d{1,2})[:.](\d{2})/);
  if (!match) return true;
  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const totalMinutes = hour * 60 + minute;

  if (shift === 'PS') {
    // Batas data Shift PS: dari pukul 08:00 (480 menit) s.d. pukul 20:00 (1200 menit)
    return totalMinutes >= 480 && totalMinutes <= 1200;
  } else if (shift === 'M') {
    // Batas data Shift M: dari pukul 20:00 (1200 menit) s.d. pukul 08:00 (480 menit) pagi
    return totalMinutes >= 1200 || totalMinutes <= 480;
  }
  return true;
};

/**
 * Mengambil semua log kegiatan operasional untuk tanggal & shift tertentu (untuk Tab Shift Report).
 * Log dikelompokkan menurut `getLogReportShift`, sehingga laporan yang dibuat di luar jam shift
 * (atau tersimpan dengan tanggal kalender) tetap masuk ke shift tempat pekerjaannya dimulai.
 */
export const fetchShiftOperationalLogs = async (tanggal: string, shift: string): Promise<OperationalLog[]> => {
  try {
    // Log sebuah shift bisa tersimpan di tanggal sebelum/sesudahnya (dini hari Shift M, selesai lewat 7 jam)
    const { data, error } = await supabase
      .from('laporan_operasional')
      .select('*')
      .gte('tanggal', shiftDateString(tanggal, -1))
      .lte('tanggal', shiftDateString(tanggal, 1))
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetchShiftOperationalLogs:', error);
      return [];
    }

    const logs = (data as OperationalLog[]) || [];
    return logs.filter(item => {
      const target = getLogReportShift(item);
      return target.tanggal === tanggal && (shift === 'ALL' || target.shift === shift);
    });
  } catch (err) {
    console.error('Catch fetchShiftOperationalLogs:', err);
    return [];
  }
};

/**
 * Mengambil jumlah entri laporan untuk masing-masing shift pada tanggal tertentu
 */
export const fetchDailyShiftCounts = async (tanggal: string): Promise<{ ps: number; m: number; total: number }> => {
  try {
    const [psLogs, mLogs] = await Promise.all([
      fetchShiftOperationalLogs(tanggal, 'PS'),
      fetchShiftOperationalLogs(tanggal, 'M')
    ]);

    return {
      ps: psLogs.length,
      m: mLogs.length,
      total: psLogs.length + mLogs.length
    };
  } catch {
    return { ps: 0, m: 0, total: 0 };
  }
};

/**
 * Menghitung ringkasan kelaikan peralatan dari master checklist & toggles status aktif
 */
export const calculateChecklistSummary = (
  checklistDataMaster: any[],
  toggles: Record<string, boolean>
): ChecklistSummaryItem[] => {
  const counts: Record<string, { total: number; operasi: number; rusak: number }> = {
    'XRAY': { total: 0, operasi: 0, rusak: 0 },
    'WTMD': { total: 0, operasi: 0, rusak: 0 },
    'HHMD': { total: 0, operasi: 0, rusak: 0 },
    'BODY SCANNER': { total: 0, operasi: 0, rusak: 0 },
    'ETD': { total: 0, operasi: 0, rusak: 0 },
    'ACCESS CONTROL': { total: 0, operasi: 0, rusak: 0 },
    'CCTV': { total: 0, operasi: 0, rusak: 0 }
  };

  checklistDataMaster.forEach((block: any) => {
    if (block.type === 'location') {
      block.categories?.forEach((cat: any) => {
        let key = (cat.summaryKey || '').toUpperCase().trim();
        if (key === 'X-RAY') key = 'XRAY';
        if (key === 'EXPLOSIVE DETECTOR') key = 'ETD';
        if (!counts[key]) counts[key] = { total: 0, operasi: 0, rusak: 0 };

        cat.items?.forEach((_: any, iIdx: number) => {
          counts[key].total++;
          const tKey = `${block.title}|${cat.title}|${iIdx}`;
          if (toggles[tKey] !== false) {
            counts[key].operasi++;
          } else {
            counts[key].rusak++;
          }
        });
      });
    } else if (block.type === 'access_control') {
      block.terminals?.forEach((term: any) => {
        term.categories?.forEach((cat: any) => {
          cat.items?.forEach((_: any, iIdx: number) => {
            counts['ACCESS CONTROL'].total++;
            const tKey = `${block.title}|${term.title}|${cat.title}|${iIdx}`;
            if (toggles[tKey] !== false) {
              counts['ACCESS CONTROL'].operasi++;
            } else {
              counts['ACCESS CONTROL'].rusak++;
            }
          });
        });
      });
    }
  });

  // Default CCTV 48 jika belum ada form khusus checklist CCTV
  if (counts['CCTV'].total === 0) {
    counts['CCTV'] = { total: 48, operasi: 48, rusak: 0 };
  }

  const items = [
    { name: 'XRAY', key: 'XRAY' },
    { name: 'WTMD', key: 'WTMD' },
    { name: 'HHMD', key: 'HHMD' },
    { name: 'BODY SCANNER', key: 'BODY SCANNER' },
    { name: 'ETD', key: 'ETD' },
    { name: 'ACCESS CONTROL', key: 'ACCESS CONTROL' },
    { name: 'CCTV', key: 'CCTV' },
  ];

  return items.map((item, idx) => {
    const c = counts[item.key] || { total: 0, operasi: 0, rusak: 0 };
    const total = c.total || 0;
    const operasi = c.operasi || 0;
    const rusak = c.rusak || 0;
    const persenOperasi = total > 0 ? parseFloat((operasi / total).toFixed(2)) : 1;
    const persenRusak = total > 0 ? parseFloat((rusak / total).toFixed(2)) : 0;
    return {
      no: idx + 1,
      nama: item.name,
      total,
      operasi,
      rusak,
      persenOperasi,
      persenRusak
    };
  });
};

/**
 * Menyimpan ringkasan kesiapan peralatan (serviceability) per shift
 */
/** Tabel ringkasan kesiapan: data Checklist (ditulis tab Checklist) dan hasil edit manual (ditulis tab Report). */
type SummaryTable = 'laporan_checklist' | 'laporan_checklist_manual';

/**
 * Simpan ringkasan saat halaman ditutup atau dimuat ulang. Memakai fetch `keepalive` agar permintaan tetap
 * terkirim walau halaman sudah hilang (permintaan biasa dibatalkan browser). Kedua tabel boleh ditulis anon.
 */
const upsertSummaryOnExit = (table: SummaryTable, tanggal: string, shift: string, summary: ChecklistSummaryItem[]): void => {
  try {
    const targetShift = shift === 'ALL' ? 'PS' : shift;
    void fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=tanggal,shift`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify([{ tanggal, shift: targetShift, summary, created_at: new Date().toISOString() }]),
    }).catch(() => undefined);
  } catch {
    // Halaman sedang ditutup; tidak ada yang bisa ditampilkan.
  }
};

/** Batas tunggu simpan ringkasan; lewat dari ini dianggap gagal agar pengguna melihatnya, bukan menunggu tanpa kabar. */
export const SAVE_TIMEOUT_MS = 15000;

const upsertSummary = async (
  table: SummaryTable,
  tanggal: string,
  shift: string,
  summary: ChecklistSummaryItem[],
): Promise<{ success: boolean; error: unknown; message: string | null }> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const targetShift = shift === 'ALL' ? 'PS' : shift;
    const request = supabase
      .from(table)
      .upsert(
        [{ tanggal, shift: targetShift, summary, created_at: new Date().toISOString() }],
        { onConflict: 'tanggal,shift' }
      );
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Server tidak menjawab dalam 15 detik. Periksa koneksi lalu coba lagi.')), SAVE_TIMEOUT_MS);
    });
    const { error } = await Promise.race([request, timeout]);
    return { success: !error, error, message: error ? error.message : null };
  } catch (err) {
    console.error(`Catch simpan ringkasan (${table}):`, err);
    return { success: false, error: err, message: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
};

/** Ringkasan dari Checklist (dihitung dari daftar checklist saat dibagikan). Dipakai tab Checklist. */
export const saveChecklistSummary = (tanggal: string, shift: string, summary: ChecklistSummaryItem[]) =>
  upsertSummary('laporan_checklist', tanggal, shift, summary);

/** Hasil edit manual Diagram Serviceability. Dipakai tab Report; tidak pernah menimpa data Checklist. */
export const saveManualChecklistSummary = (tanggal: string, shift: string, summary: ChecklistSummaryItem[]) =>
  upsertSummary('laporan_checklist_manual', tanggal, shift, summary);

export const saveManualChecklistSummaryOnExit = (tanggal: string, shift: string, summary: ChecklistSummaryItem[]): void =>
  upsertSummaryOnExit('laporan_checklist_manual', tanggal, shift, summary);

/**
 * Tanggal & shift tempat ringkasan Checklist disimpan, supaya cocok dengan yang dibuka di tab Report:
 * dinas malam setelah tengah malam (00:00-07:59) dihitung sebagai tanggal kemarin, bukan tanggal kalender.
 * Tanggal yang dipilih sendiri di formulir (bukan hari ini) dipakai apa adanya.
 */
export const getChecklistSummaryTarget = (formDate: string, now: Date = new Date()): { date: string; shift: 'PS' | 'M' } => {
  const op = getOperationalShiftAndDate(now);
  return { date: formDate === getLocalDateString(now) ? op.date : formDate, shift: op.shift };
};

/**
 * Mengambil ringkasan kesiapan peralatan untuk shift report.
 * Prioritas:
 * 1. Data pada tanggal & shift spesifik
 * 2. Data terakhir yang pernah tersimpan di database (agar selalu menampilkan data terkini saat tab dibuka)
 */
/**
 * Mengambil ringkasan kesiapan peralatan untuk shift report.
 * Prioritas:
 * 1. Tanggal & shift yang diminta: hasil edit manual bila ada, kalau tidak data Checklist.
 * 2. Baris terbaru pada tanggal itu (edit manual atau Checklist, mana yang lebih baru).
 * 3. Baris terakhir yang pernah tersimpan (agar selalu menampilkan angka terkini saat tab dibuka).
 */
export const fetchChecklistSummary = async (tanggal?: string, shift?: string): Promise<ChecklistSummaryItem[] | null> => {
  const readRow = async (table: SummaryTable, tgl?: string, sft?: string): Promise<SummaryRow<ChecklistSummaryItem> | null> => {
    let query = supabase.from(table).select('summary, created_at');
    if (tgl) query = query.eq('tanggal', tgl);
    if (sft) query = query.eq('shift', sft);
    const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (error || !data || !Array.isArray(data.summary) || data.summary.length === 0) return null;
    return { summary: data.summary as ChecklistSummaryItem[], created_at: (data.created_at as string | null) ?? null };
  };
  const newestOfBoth = async (tgl?: string): Promise<ChecklistSummaryItem[] | null> => {
    const [manual, checklist] = await Promise.all([readRow('laporan_checklist_manual', tgl), readRow('laporan_checklist', tgl)]);
    return newestSummaryRow([manual, checklist])?.summary ?? null;
  };

  try {
    const targetShift = shift === 'ALL' ? 'PS' : shift;

    // 1. Tanggal & shift yang diminta: edit manual menang atas data Checklist.
    if (tanggal && targetShift) {
      const manual = await readRow('laporan_checklist_manual', tanggal, targetShift);
      if (manual) return manual.summary;
      const checklist = await readRow('laporan_checklist', tanggal, targetShift);
      if (checklist) return checklist.summary;
    }

    // 2. Belum ada untuk shift itu: ambil yang terbaru pada tanggal tersebut.
    if (tanggal) {
      const sameDate = await newestOfBoth(tanggal);
      if (sameDate) return sameDate;
    }

    // 3. Terakhir: yang terbaru di seluruh database.
    return await newestOfBoth();
  } catch (err) {
    console.error('Catch fetchChecklistSummary:', err);
    return null;
  }
};
