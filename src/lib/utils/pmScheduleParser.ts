import * as XLSX from 'xlsx';
import { supabase } from '../supabaseClient.ts';

export interface JadwalPmRecord {
  tanggal: string; // YYYY-MM-DD
  bulan: number;
  tahun: number;
  lokasi: string;
  titik: string;
  jenis: string;
  tipe: string;
  kategori_pm: string;
  shift: string;
  id_lokasi?: string | null;
  id_titik?: string | null;
  id_tipe?: string | null;
}

export const MONTH_NAMES_ID = [
  'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
  'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'
];

export const EQUIP_MAP: Record<string, { jenis: string; tipe: string }> = {
  'X-Ray Rapiscan 628 DV': { jenis: 'X-Ray', tipe: 'X-Ray Rapiscan 628DV' },
  'X-Ray NUCTECH 100100 D': { jenis: 'X-Ray', tipe: 'X-Ray Nuctech CX100100D' },
  'X-Ray Smith Heiman HS 100100T-2IS': { jenis: 'X-Ray', tipe: 'X-Ray Smith Heimann HS 100100T-2is' },
  'X-Ray Smiths Heimann HS 100100T-2IS': { jenis: 'X-Ray', tipe: 'X-Ray Smith Heimann HS 100100T-2is' },
  'X-Ray Rapiscan 620 DV': { jenis: 'X-Ray', tipe: 'X-Ray Rapiscan 620DV' },
  'X-Ray Smiths Heimann HS 6040-2IS': { jenis: 'X-Ray', tipe: 'X-Ray Smith Heimann HS 6040T-2is' },
  'X-Ray Nuctech CX6040D': { jenis: 'X-Ray', tipe: 'X-Ray Nuctech CX6040D' },
  'WTMD CEIA': { jenis: 'WTMD', tipe: 'WTMD CEIA HI-PE/PZ Multizone' },
  'BS Leidos Prov 2': { jenis: 'Body Scanner', tipe: 'Body Scanner Leidos Provision 2' },
  'ETD QS B220': { jenis: 'ETD', tipe: 'ETD Leidos B220' },
  'Extension Conveyor X-Ray': { jenis: 'Extension Conveyor', tipe: 'Extension Conveyor' },
  'Access Control Honeywell': { jenis: 'Access Control', tipe: 'Access Control' }
};

// Pemetaan lokasi Excel ke penamaan standar Supabase
export function mapExcelLocationToSupabase(locRaw: string, merkRaw: string): Array<{ lokasi: string; titik: string }> {
  const lUpper = locRaw.trim().toUpperCase();
  const mUpper = merkRaw.trim().toUpperCase();

  // 1. HBSCP (Breakdown HBS 11-26) dan HBSCP Umrah (HBS 27-28), sesuai nama tempat di tab Preventive
  if (lUpper.includes('BREAKDOWN HBS')) {
    const digits = lUpper.replace('BREAKDOWN HBS', '').replace(/[^0-9]/g, '');
    const dotNum = digits.length === 2 ? `${digits[0]}.${digits[1]}` : digits;
    return [{ lokasi: 'HBSCP', titik: dotNum }];
  }
  if (lUpper.includes('HBS') && (lUpper.includes('27') || lUpper.includes('28'))) {
    const digits = lUpper.replace(/[^0-9]/g, '');
    const dotNum = digits.length >= 2 ? `${digits.slice(-2, -1)}.${digits.slice(-1)}` : digits;
    return [{ lokasi: 'HBSCP Umrah', titik: dotNum }];
  }

  // 2. Red Lane (Redline bea cukai arrival): No.1 Arrival F, No.2 Arrival Umroh
  if (lUpper.includes('REDLINE') || lUpper.includes('RED LANE')) {
    if (lUpper.includes('UMROH') || lUpper.includes('UMRAH')) return [{ lokasi: 'Red Lane', titik: 'No.2 Arr Umroh' }];
    if (lUpper.includes('ARRIVAL F') || lUpper.includes('ARR F')) return [{ lokasi: 'Red Lane', titik: 'No.1 Arr F' }];
  }

  // 3. Breakdown Umrah Belt 15/16 (Umroh bea cukai arrival No 15/16)
  if (lUpper.includes('BEA CUKAI') && (lUpper.includes('15') || lUpper.includes('16'))) {
    const digits = lUpper.replace(/[^0-9]/g, '');
    return [{ lokasi: 'Breakdown Umrah', titik: `Belt ${digits}` }];
  }
  if (lUpper.includes('CONVEYOR BELT')) {
    const digits = lUpper.replace(/[^0-9]/g, '');
    return [{ lokasi: 'X-Ray Conveyor Belt', titik: digits || '-' }];
  }

  // 4. PSCP D, E, F
  for (const zone of ['D', 'E', 'F']) {
    if ((lUpper.includes(`PSCP ${zone}`) || lUpper.includes(`CORRIDOR ${zone}`)) && !lUpper.includes('TRANSFER')) {
      const partAfterZone = lUpper.split(zone)[1] || '';
      const digits = partAfterZone.replace(/[^0-9]/g, '');
      const suffix = lUpper.includes(' IN') ? ' Input' : (lUpper.includes(' OUT') ? ' Output' : '');
      return [{ lokasi: `PSCP ${zone}`, titik: digits ? `${digits}${suffix}` : '-' }];
    }
  }

  // 5. PSCP Umrah
  if (lUpper.includes('PSCP UMROH') || lUpper.includes('PSCP UMRAH') || lUpper.includes('LOUNGE UMROH')) {
    const digits = lUpper.replace(/[^0-9]/g, '');
    return [{ lokasi: 'PSCP Umrah', titik: digits || '-' }];
  }

  // 6. Transfer Desk
  if (lUpper.includes('TRANSFER DESK D')) return [{ lokasi: 'Transfer Desk D', titik: '-' }];
  if (lUpper.includes('TRANSFER DESK E')) return [{ lokasi: 'Transfer Desk E', titik: '-' }];

  // 7. SSCP (Meeting Point)
  if (lUpper.includes('SSCP E') || lUpper.includes('MEETING POINT E')) return [{ lokasi: 'SSCP E', titik: '-' }];
  if (lUpper.includes('SSCP F') || lUpper.includes('MEETING POINT F')) return [{ lokasi: 'SSCP F', titik: '-' }];
  if (lUpper.includes('SSCP UMROH') || lUpper.includes('SSCP UMRAH')) return [{ lokasi: 'SSCP Umrah', titik: '-' }];

  // 8. Arrival F (X-Ray Kabin Arrival Rampout F1)
  if (lUpper.includes('ARRIVAL RAMPOUT F1') || lUpper.includes('ARRIVAL HALL F')) {
    return [{ lokasi: 'Arrival F', titik: '-' }];
  }

  // 9. Access Control Honeywell: lokasi per baris Excel, tanpa nomor titik Rampout / Aviobridge / BL; Arrival F titik 1, 6, 7
  if (mUpper.includes('HONEYWELL') || mUpper.includes('ACCESS CONTROL')) {
    if (lUpper.includes('BREAKDOWN') && lUpper.includes('LIFT')) {
      return [
        'Breakdown D', 'Breakdown E1', 'Breakdown E2', 'Breakdown F', 'Breakdown Umrah',
        'Lift D', 'Lift F',
        'Lift Difable D', 'Lift Difable E', 'Lift Difable F',
        'HBS Umrah', 'Mainframe E', 'Ruang Server F'
      ].map(lokasi => ({ lokasi, titik: '-' }));
    }
    if (lUpper.includes('RAMPOUT D')) {
      return [
        { lokasi: 'Rampout D', titik: '-' },
        { lokasi: 'Aviobridge D', titik: '-' },
        { lokasi: 'BL D', titik: '-' },
        { lokasi: 'Server Access', titik: '-' }
      ];
    }
    if (lUpper.includes('RAMPOUT E')) {
      return [
        { lokasi: 'Rampout E', titik: '-' },
        { lokasi: 'Aviobridge E', titik: '-' },
        { lokasi: 'BL E', titik: '-' },
        { lokasi: 'Ruang Monitoring E1', titik: '-' }
      ];
    }
    if (lUpper.includes('RAMPOUT F')) {
      return [
        { lokasi: 'Rampout F', titik: '-' },
        { lokasi: 'Aviobridge F', titik: '-' },
        { lokasi: 'BL F', titik: '-' },
        { lokasi: 'Arrival F', titik: '1' },
        { lokasi: 'Arrival F', titik: '6' },
        { lokasi: 'Arrival F', titik: '7' }
      ];
    }
  }

  // Fallback
  return [{ lokasi: locRaw.trim(), titik: '-' }];
}

export interface ScheduleEquipment {
  lokasi: string;
  titik: string;
  jenis: string;
  tipe: string;
}

/** Baris judul, legenda, atau tanda tangan di bawah tabel jadwal, bukan baris peralatan. */
export function isScheduleFooterRow(locVal: string): boolean {
  const lUpper = locVal.trim().toUpperCase();
  return (
    lUpper.startsWith('KALIBRASI') ||
    lUpper.startsWith('PM') ||
    lUpper.startsWith('GENERAL ANNUAL CHECK') ||
    lUpper.startsWith('TINDAK LANJUT') ||
    lUpper.startsWith('TANGERANG') ||
    lUpper.startsWith('DINAS') ||
    lUpper.includes('DEPARTMENT HEAD')
  );
}

/** Satu baris Excel (LOKASI + MERK/TYPE) menjadi daftar peralatan per lokasi standar Supabase. */
export function expandScheduleRow(locVal: string, merkVal: string): ScheduleEquipment[] {
  // Pisahkan peralatan gabungan, mis. "X-Ray Rapiscan 620 DV & WTMD CEIA"
  const equipParts = merkVal.split('&').map(p => p.trim()).filter(Boolean);
  const mappedLocs = mapExcelLocationToSupabase(locVal, merkVal);
  const items: ScheduleEquipment[] = [];
  for (const locItem of mappedLocs) {
    for (const ep of equipParts) {
      const mappedEquip = EQUIP_MAP[ep] || { jenis: 'Peralatan', tipe: ep };
      items.push({ lokasi: locItem.lokasi, titik: locItem.titik, jenis: mappedEquip.jenis, tipe: mappedEquip.tipe });
    }
  }
  return items;
}

// Parsing single worksheet
export function parseSheetPm(ws: XLSX.WorkSheet, bulan: number, tahun: number): JadwalPmRecord[] {
  // Find header row with 'LOKASI'
  let headerRow = -1;
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:AH80');

  for (let r = range.s.r; r <= Math.min(range.e.r, 15); r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cellAddress = XLSX.utils.encode_cell({ r, c });
      const val = String(ws[cellAddress]?.v || '').trim().toUpperCase();
      if (val === 'LOKASI') {
        headerRow = r;
        break;
      }
    }
    if (headerRow !== -1) break;
  }

  if (headerRow === -1) return [];

  // Find date columns in header row or headerRow + 1
  const dateCols: Array<{ col: number; dateNum: number }> = [];
  const candidateRows = [headerRow, headerRow + 1];

  for (const r of candidateRows) {
    for (let c = 3; c <= range.e.c; c++) {
      const cellAddress = XLSX.utils.encode_cell({ r, c });
      const val = ws[cellAddress]?.v;
      const num = Number(val);
      if (!isNaN(num) && num >= 1 && num <= 31) {
        if (!dateCols.some(dc => dc.col === c)) {
          dateCols.push({ col: c, dateNum: num });
        }
      }
    }
    if (dateCols.length >= 25) break;
  }

  if (dateCols.length === 0) return [];

  const startDataRow = Math.max(...candidateRows) + 1;
  const records: JadwalPmRecord[] = [];

  for (let r = startDataRow; r <= range.e.r; r++) {
    const locCell = ws[XLSX.utils.encode_cell({ r, c: 1 })]; // col B = 1
    const merkCell = ws[XLSX.utils.encode_cell({ r, c: 2 })]; // col C = 2

    const locVal = String(locCell?.v || '').trim();
    const merkVal = String(merkCell?.v || '').trim();

    if (!locVal || !merkVal) continue;
    if (isScheduleFooterRow(locVal)) continue;

    const equipment = expandScheduleRow(locVal, merkVal);

    for (const dc of dateCols) {
      const cellAddress = XLSX.utils.encode_cell({ r, c: dc.col });
      const cell = ws[cellAddress];

      let kategoriPm: string | null = null;
      let shift = 'ALL';

      // 1. Check style background/fgColor
      if (cell?.s?.fgColor) {
        const rgb = String(cell.s.fgColor.rgb || '').toUpperCase();
        const theme = cell.s.fgColor.theme;

        if (rgb === 'FFFF00' || rgb === 'FFFFFF00') {
          kategoriPm = 'PM Mingguan';
          shift = 'PS'; // Kuning = PM Mingguan Shift PS (tidak tampil pada shift M)
        } else if (rgb === 'FF0000' || rgb === 'FFFF0000') {
          kategoriPm = 'Kalibrasi & PM Bulanan (PS)';
          shift = 'PS'; // Merah = PM Bulanan Shift PS (tidak tampil pada shift M)
        } else if (rgb === '0070C0' || rgb === 'FF0070C0' || rgb === '4472C4' || theme === 4) {
          kategoriPm = 'Kalibrasi & PM Bulanan (M)';
          shift = 'M'; // Biru = PM Bulanan Shift M (tidak tampil pada shift PS)
        }
      }

      // 2. Check text fallback if any
      if (!kategoriPm && cell?.v) {
        const textVal = String(cell.v).trim().toLowerCase();
        if (textVal.includes('mingguan')) {
          kategoriPm = 'PM Mingguan';
          shift = 'PS';
        } else if (textVal.includes('ps') || textVal.includes('bulanan ps')) {
          kategoriPm = 'Kalibrasi & PM Bulanan (PS)';
          shift = 'PS';
        } else if (textVal.includes('m') || textVal.includes('bulanan m')) {
          kategoriPm = 'Kalibrasi & PM Bulanan (M)';
          shift = 'M';
        }
      }

      if (kategoriPm) {
        const monthStr = String(bulan).padStart(2, '0');
        const dayStr = String(dc.dateNum).padStart(2, '0');
        const tanggalStr = `${tahun}-${monthStr}-${dayStr}`;

        for (const item of equipment) {
          records.push({ tanggal: tanggalStr, bulan, tahun, ...item, kategori_pm: kategoriPm, shift });
        }
      }
    }
  }

  return records;
}

// Menyisipkan foreign keys (id_lokasi, id_titik, id_tipe) dari Supabase
type SupabaseIds = { id_lokasi?: string | null; id_titik?: string | null; id_tipe?: string | null };

export async function enrichRecordsWithSupabaseIds<T extends ScheduleEquipment>(records: T[]): Promise<Array<T & SupabaseIds>> {
  try {
    const [lokasiRes, titikRes, tipeRes] = await Promise.all([
      supabase.from('lokasi').select('id, nama'),
      supabase.from('titik_lokasi').select('id, id_lokasi, nomor'),
      supabase.from('tipe_peralatan').select('id, nama')
    ]);

    const lokasiMap = new Map<string, string>();
    lokasiRes.data?.forEach(l => {
      lokasiMap.set(l.nama.trim().toUpperCase(), l.id);
    });

    const titikMap = new Map<string, string>(); // `${id_lokasi}_${nomor}` -> id
    titikRes.data?.forEach(t => {
      titikMap.set(`${t.id_lokasi}_${t.nomor.trim().toUpperCase()}`, t.id);
    });

    const tipeMap = new Map<string, string>();
    tipeRes.data?.forEach(t => {
      tipeMap.set(t.nama.trim().toUpperCase(), t.id);
    });

    return records.map(r => {
      const idLokasi = lokasiMap.get(r.lokasi.trim().toUpperCase()) || null;
      let idTitik: string | null = null;
      if (idLokasi && r.titik) {
        idTitik = titikMap.get(`${idLokasi}_${r.titik.trim().toUpperCase()}`) || null;
      }
      const idTipe = tipeMap.get(r.tipe.trim().toUpperCase()) || null;

      return {
        ...r,
        id_lokasi: idLokasi,
        id_titik: idTitik,
        id_tipe: idTipe
      };
    });
  } catch (err) {
    console.warn('Gagal menghubungkan ID relasi Supabase:', err);
    return records;
  }
}

export interface PmDisplaySettings {
  categories?: Record<string, boolean>;
  types?: Record<string, boolean>;
}

/**
 * Filter daftar jadwal PM berdasarkan Shift (warna) dan Pengaturan Tampilan Jenis PM
 * - Biru (Bulanan M): Hanya untuk shift M, tidak tampil pada shift PS
 * - Merah (Bulanan PS) & Kuning (Mingguan): Hanya untuk shift PS, tidak tampil pada shift M
 * - Pengecualian: Access Control Mingguan hanya untuk shift M, tidak tampil pada shift PS
 * - Sesuai settingan per jenis PM / kategori yang diatur di Tab Data
 */
export function filterActivePm(
  pmData: any[],
  targetShiftCode: string,
  displaySettings?: PmDisplaySettings
): any[] {
  return (pmData || []).filter((d: any) => {
    // 1. Filter pengaturan per jenis / kategori PM jika ada
    if (displaySettings) {
      const isMingguan = d.kategori_pm && d.kategori_pm.toLowerCase().includes('mingguan');
      const catAllowed = isMingguan
        ? displaySettings.categories?.['PM Mingguan'] !== false
        : displaySettings.categories?.['PM Bulanan'] !== false;
      if (!catAllowed) return false;

      if (d.jenis && displaySettings.types && displaySettings.types[d.jenis] === false) {
        return false;
      }
    }

    // 2. Filter Shift & Warna:
    // Biru (Bulanan M) -> untuk shift M, tidak tampil pada shift PS
    // Merah (Bulanan PS) & Kuning (Mingguan) -> untuk shift PS, tidak tampil pada shift M
    // Kecuali Access Control Mingguan -> dikerjakan shift M, tidak tampil pada shift PS
    const isAccessMingguan = isAccessControl(d) &&d.kategori_pm && d.kategori_pm.toLowerCase().includes('mingguan');
    const isShiftM = isAccessMingguan || d.shift === 'M' || (d.kategori_pm && d.kategori_pm.includes('(M)'));
    return targetShiftCode === 'PS' ? !isShiftM : isShiftM;
  });
}

export const RENCANA_KEGIATAN_DASAR = '- Monitoring Operasional\n- Storing Peralatan';
export const RENCANA_KEGIATAN_PM = '- Preventive Maintenance & Kalibrasi Peralatan';
export const RENCANA_KEGIATAN_GAC = '- General Annual Check Peralatan';

type PmItem = { lokasi: string; titik?: string; tipe: string; kategori_pm?: string; jenis?: string };

const isAccessControl = (item: PmItem) => item.jenis === 'Access Control' || item.tipe === 'Access Control';

const naturalCompare = (a: string, b: string) => a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' });

// Urutan peralatan dalam satu lokasi: X-Ray, WTMD, Body Scanner, ETD, lainnya.
const equipRank = (item: PmItem): number => {
  const text = `${item.jenis || ''} ${item.tipe}`.toLowerCase();
  if (text.includes('x-ray') || text.includes('xray')) return 0;
  if (text.includes('wtmd')) return 1;
  if (text.includes('body scanner')) return 2;
  if (text.includes('etd')) return 3;
  return 4;
};

const locDisplay = (item: PmItem) =>
  item.titik && item.titik !== '-' ? `${item.lokasi} ${item.titik}` : item.lokasi;

// Akhiran area pada nama lokasi: huruf zona D/E/F (boleh diikuti nomor, mis. "E1") atau "Umrah".
const AREA_SUFFIX = /^(.*\S)\s+([DEF]\d*|Umrah|Umroh)$/;

/**
 * Lokasi Access Control yang nama depannya sama digabung satu baris: "Breakdown D, E1, E2, F, Umrah",
 * "Arrival F1, F6, F7". Lokasi yang sendirian tampil apa adanya. Urutan mengikuti lokasi yang sudah diurutkan.
 */
const groupAccessControlLocations = (items: PmItem[]): string[] => {
  const byDisplay = new Map<string, PmItem>();
  items.forEach(item => byDisplay.set(locDisplay(item), item));

  const groups = new Map<string, { displays: string[]; suffixes: string[] }>();
  Array.from(byDisplay.keys()).sort(naturalCompare).forEach(display => {
    const item = byDisplay.get(display)!;
    const area = item.lokasi.match(AREA_SUFFIX);
    const titik = item.titik && item.titik !== '-' ? item.titik : '';
    // Titik bukan angka (mis. teks bebas) tidak digabung.
    const groupable = area !== null && /^\d*$/.test(titik);
    const key = groupable ? area[1] : display;
    if (!groups.has(key)) groups.set(key, { displays: [], suffixes: [] });
    const group = groups.get(key)!;
    group.displays.push(display);
    if (groupable) group.suffixes.push(`${area[2]}${titik}`);
  });

  return Array.from(groups.entries()).map(([key, g]) => (g.suffixes.length > 1 ? `${key} ${g.suffixes.join(', ')}` : g.displays[0]));
};

// Satu bagian jadwal: tiap lokasi diikuti peralatannya; Access Control ditaruh di bawah,
// berupa satu baris "- Access Control" lalu daftar lokasinya (nama depan sama digabung). Lokasi diurutkan agar hasil selalu sama.
const formatPmSection = (header: string, items: PmItem[]): string => {
  const regular = items.filter(item => !isAccessControl(item));
  const accessControl = items.filter(isAccessControl);
  const lines = [header];

  const byLocation = new Map<string, PmItem[]>();
  regular.forEach(item => {
    const loc = locDisplay(item);
    if (!byLocation.has(loc)) byLocation.set(loc, []);
    byLocation.get(loc)!.push(item);
  });
  Array.from(byLocation.keys()).sort(naturalCompare).forEach(loc => {
    lines.push(`📍${loc}`);
    const types: string[] = [];
    [...byLocation.get(loc)!].sort((a, b) => equipRank(a) - equipRank(b)).forEach(item => {
      if (!types.includes(item.tipe)) types.push(item.tipe);
    });
    types.forEach(type => lines.push(`- ${type}`));
  });

  if (accessControl.length > 0) {
    if (regular.length > 0) lines.push('');
    lines.push(`- ${accessControl[0].tipe}`);
    groupAccessControlLocations(accessControl).forEach(loc => lines.push(`📍${loc}`));
  }

  return lines.join('\n');
};

// Format daftar PM ke bentuk teks rencana kegiatan harian (Mingguan dan Bulanan).
export function formatPmRencanaKegiatan(activePm: PmItem[]): string {
  if (!activePm || activePm.length === 0) return '';

  const mingguanItems = activePm.filter(item => item.kategori_pm && item.kategori_pm.toLowerCase().includes('mingguan'));
  const bulananItems = activePm.filter(item => !(item.kategori_pm && item.kategori_pm.toLowerCase().includes('mingguan')));

  const sections: string[] = [];
  if (mingguanItems.length > 0) sections.push(formatPmSection('*Jadwal Preventive Mingguan :*', mingguanItems));
  if (bulananItems.length > 0) sections.push(formatPmSection('*Jadwal Preventive Bulanan :*', bulananItems));
  return sections.join('\n\n');
}

// Susun isi Rencana Kegiatan: kegiatan dasar, baris PM (jika ada / diminta), baris GAC (jika ada),
// lalu blok jadwal PM dan blok jadwal General Annual Check.
export function buildRencanaKegiatan(
  base: string,
  activePm: Parameters<typeof formatPmRencanaKegiatan>[0],
  includePmLine: boolean,
  activeGac: PmItem[] = []
): string {
  const lines = [base];
  if (activePm.length > 0 || includePmLine) lines.push(RENCANA_KEGIATAN_PM);
  if (activeGac.length > 0) lines.push(RENCANA_KEGIATAN_GAC);

  const blocks: string[] = [];
  if (activePm.length > 0) blocks.push(formatPmRencanaKegiatan(activePm));
  if (activeGac.length > 0) blocks.push(formatPmSection('*Jadwal General Annual Check :*', activeGac));

  const head = lines.join('\n');
  return blocks.length > 0 ? `${head}\n\n${blocks.join('\n\n')}` : head;
}

/** Bagian Rencana Kegiatan yang diketik/diubah pengguna: teks sebelum baris PM atau GAC beserta blok jadwalnya. */
export function rencanaKegiatanBase(text: string): string {
  const cuts = [RENCANA_KEGIATAN_PM, RENCANA_KEGIATAN_GAC]
    .map(marker => text.indexOf(marker))
    .filter(i => i !== -1);
  if (cuts.length === 0) return text.trim();
  return text.substring(0, Math.min(...cuts)).trim();
}
