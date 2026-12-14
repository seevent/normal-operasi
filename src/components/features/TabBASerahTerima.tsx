import React, { useState, useEffect } from 'react';
import { Calendar, Clock, User, FileCheck, Share2, CheckCircle, FileText, Plus, Trash2, ArrowLeftRight, Download, PenLine, List } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { PhotoUploader } from '../shared/PhotoUploader';
import { usePhotoGroups } from '../../lib/hooks/usePhotoGroups';
import { generateWA_BASerahTerima } from '../../lib/utils/waGenerator';
import { shareToWhatsApp } from '../../lib/services/shareService';
import { generatePdfBlob, type PdfOptions } from '../../lib/services/pdfService';
import { LiveCollagePreview } from '../shared/LiveCollagePreview';
import { SignaturePad } from '../shared/SignaturePad';
import { toTitleCase } from '../../lib/data/masterData';
import { fetchOnDutyPersonnelAt } from '../../lib/services/operationalReportService';
import { BADocumentPrint } from './ba-serah-terima/BADocumentPrint';
import { validateBASerahTerima } from '../../lib/utils/formValidation';
import { reportMissingFields } from '../../lib/utils/missingFields';
import { FieldError, FIELD_ERROR_CLASS } from '../shared/FieldError';

export interface BarangItem {
  id: string;
  nama: string;
  qty: number;
  satuan: string;
  kondisi: 'Baik / Baru' | 'Bekas / Normal' | 'Rusak / Perlu Perbaikan';
  snList: string[]; // Serial number for each item unit
}

const formatDateIndo = (d: string): string => {
  if (!d) return '-';
  const MONTHS_INDO = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const parts = d.split('-');
  if (parts.length === 3) {
    const year = parts[0];
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(day) && month >= 0 && month < 12) {
      return `${day} ${MONTHS_INDO[month]} ${year}`;
    }
  }
  return d;
};

/** BA Serah Terima adalah dokumen resmi, jadi memakai nama lengkap, bukan nama ringkas laporan harian. */
const personelFullName = (p: { name: string; fullName?: string }): string => p.fullName || p.name;

/** Jabatan & unit bawaan pihak SSES T2 (dipakai juga saat nama diisi manual). */
const SSES_T2 = 'T2 - Safety & Security Electronic Services';

export const TabBASerahTerima: React.FC = () => {
  const { isCopied, setIsCopied } = useAppStore();
  const { dataApiT2, dataOmIasT2 } = useMasterDataStore();

  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const [baData, setBaData] = useState({
    jenisTransaksi: 'masuk' as 'masuk' | 'keluar',
    tanggal: dateStr,
    waktu: timeStr,
    
    // Pihak Kesatu (Menyerahkan)
    penyerahNama: '',
    penyerahJabatan: '',
    penyerahInstansi: '', // Default kosong

    // Pihak Kedua (Menerima)
    penerimaNama: '',
    penerimaJabatan: 'T2 - Safety & Security Electronic Services',
    penerimaInstansi: 'T2 - Safety & Security Electronic Services',
  });

  const [dinasPersonelList, setDinasPersonelList] = useState<any[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  // Pihak SSES T2 bisa diisi manual (personel di luar daftar berdinas); jabatan & unit lalu bisa diedit.
  const [manualPihak, setManualPihak] = useState({ penyerah: false, penerima: false });
  const [activeShiftLabel, setActiveShiftLabel] = useState<string>('');
  const [shiftOverlap, setShiftOverlap] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    const loadDinasPersonel = async () => {
      try {
        const targetDateInput = baData.tanggal || dateStr;
        const targetTimeInput = baData.waktu || timeStr;
        // Daftar mengikuti jendela tampil shift: PS 08-22, M 20-10 hari berikutnya; irisan menampilkan keduanya.
        const { list, shiftLabel, overlap } = await fetchOnDutyPersonnelAt(targetDateInput, targetTimeInput);
        if (cancelled) return;
        setActiveShiftLabel(shiftLabel);
        setShiftOverlap(overlap);
        if (list.length > 0) {
          setDinasPersonelList(list);
          return;
        }
      } catch (err) {
        console.error('Error fetching dinas personel:', err);
      }
      if (cancelled) return;
      // Fallback if no attendance list found for today
      const fallbackList = [
        ...dataApiT2.map(p => ({ ...p, unit: 'API T2' })),
        ...dataOmIasT2.map(p => ({ ...p, unit: 'OM IASS T2' }))
      ];
      setDinasPersonelList(fallbackList);
    };

    loadDinasPersonel();
    return () => { cancelled = true; };
  }, [baData.tanggal, baData.waktu, dateStr, timeStr, dataApiT2, dataOmIasT2]);

  const [items, setItems] = useState<BarangItem[]>([
    { id: '1', nama: '', qty: 1, satuan: 'Pcs', kondisi: 'Baik / Baru', snList: [''] }
  ]);

  const [signaturePenyerah, setSignaturePenyerah] = useState<string | null>(null);
  const [signaturePenerima, setSignaturePenerima] = useState<string | null>(null);

  const {
    photoGroups,
    setPhotoGroups,
    handlePhotoUpload,
    removePhoto,
    updatePhotoZoom,
    handlePhotoDrop,
    addPhotoGroup,
    removePhotoGroup,
  } = usePhotoGroups();
  const [isSharingPdf, setIsSharingPdf] = useState<boolean>(false);
  const printableBaRef = React.useRef<HTMLDivElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (name === 'waktu' && value) {
      if (baData.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'tanggal' && value) {
      if (value === todayStr && baData.waktu && baData.waktu > currentTimeStr) {
        alert(`Pukul direset karena melebihi waktu saat ini (${currentTimeStr})`);
        setBaData(prev => ({ ...prev, tanggal: value, waktu: '' }));
        return;
      }
    }

    if (name === 'penyerahNama' || name === 'penerimaNama') {
      setBaData(prev => ({ ...prev, [name]: toTitleCase(value) }));
    } else {
      setBaData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleJenisToggle = (jenis: 'masuk' | 'keluar') => {
    setManualPihak({ penyerah: false, penerima: false });
    setBaData(prev => ({
      ...prev,
      jenisTransaksi: jenis,
      penyerahNama: '',
      penyerahJabatan: jenis === 'keluar' ? 'T2 - Safety & Security Electronic Services' : '',
      penyerahInstansi: jenis === 'keluar' ? 'T2 - Safety & Security Electronic Services' : '',
      penerimaNama: '',
      penerimaJabatan: jenis === 'masuk' ? 'T2 - Safety & Security Electronic Services' : '',
      penerimaInstansi: jenis === 'masuk' ? 'T2 - Safety & Security Electronic Services' : ''
    }));
  };

  /** Ganti nama pihak SSES T2 antara dropdown personel berdinas dan isian manual; nama dikosongkan, jabatan & unit kembali bawaan. */
  const setPihakManual = (isPenyerah: boolean, manual: boolean) => {
    setManualPihak(prev => ({ ...prev, [isPenyerah ? 'penyerah' : 'penerima']: manual }));
    setBaData(prev => isPenyerah
      ? { ...prev, penyerahNama: '', penyerahJabatan: SSES_T2, penyerahInstansi: SSES_T2 }
      : { ...prev, penerimaNama: '', penerimaJabatan: SSES_T2, penerimaInstansi: SSES_T2 });
  };

  const handleSelectSsesPersonel = (name: string, isPenyerah: boolean) => {
    const p = dinasPersonelList.find(item => personelFullName(item) === name) ||
              dataApiT2.find(item => item.name === name) ||
              dataOmIasT2.find(item => item.name === name);

    let unitFormatted = 'T2 - Safety & Security Electronic Services';
    let jabatanFormatted = 'T2 - Safety & Security Electronic Services';

    if (p) {
      if (p.unit === 'OM IASS T2' || p.unit === 'OM IAS T2' || p.unit === 'OM/IAS T2') {
        unitFormatted = 'OM IASS T2';
        jabatanFormatted = p.jabatan ? String(p.jabatan).trim() : 'Teknisi';
      } else {
        unitFormatted = 'T2 - Safety & Security Electronic Services';
        const rawJabatan = p.jabatan ? String(p.jabatan).trim() : '';
        jabatanFormatted = rawJabatan
          ? `T2 - Safety & Security Electronic Services ${rawJabatan}`
          : `T2 - Safety & Security Electronic Services`;
      }
    }

    if (isPenyerah) {
      setBaData(prev => ({
        ...prev,
        penyerahNama: name,
        penyerahJabatan: jabatanFormatted,
        penyerahInstansi: unitFormatted
      }));
    } else {
      setBaData(prev => ({
        ...prev,
        penerimaNama: name,
        penerimaJabatan: jabatanFormatted,
        penerimaInstansi: unitFormatted
      }));
    }
  };

  // Item handlers
  const handleAddItem = () => {
    setItems(prev => [
      ...prev,
      { id: String(Date.now()), nama: '', qty: 1, satuan: 'Pcs', kondisi: 'Baik / Baru', snList: [''] }
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter(it => it.id !== id));
  };

  const handleItemChange = (id: string, field: keyof BarangItem, value: any) => {
    setItems(prev => prev.map(it => {
      if (it.id !== id) return it;
      if (field === 'qty') {
        const newQty = Math.max(1, parseInt(value, 10) || 1);
        const newSnList = Array.from({ length: newQty }, (_, i) => it.snList[i] || '');
        return { ...it, qty: newQty, snList: newSnList };
      }
      return { ...it, [field]: value };
    }));
  };

  const handleItemSnChange = (id: string, index: number, value: string) => {
    setItems(prev => prev.map(it => {
      if (it.id !== id) return it;
      const newSnList = [...it.snList];
      newSnList[index] = value;
      return { ...it, snList: newSnList };
    }));
  };

  const handleExportPDF = () => {
    window.print();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = validateBASerahTerima(baData, items);
    if (missing.length > 0) {
      setShowErrors(true);
      reportMissingFields(missing);
      return;
    }

    const validItems = items.filter(it => it.nama.trim() !== '');

    setIsSharingPdf(true);

    try {
      let pdfFile: File | null = null;

      if (printableBaRef.current) {
        const opt: PdfOptions = {
          margin: [10, 10, 10, 10],
          filename: `BA_Serah_Terima_${baData.tanggal}.pdf`,
          image: { type: 'jpeg' as const, quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, logging: false, scrollY: 0 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        };

        const pdfBlob = await generatePdfBlob(printableBaRef.current, opt);
        pdfFile = new File([pdfBlob], `BA_Serah_Terima_${baData.tanggal}.pdf`, { type: 'application/pdf' });
      }

      const payloadData = { ...baData, items: validItems };
      const message = generateWA_BASerahTerima(payloadData);

      await shareToWhatsApp(message, pdfFile, () => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 3000);
      }, 'ba_serah_terima');
    } catch (err) {
      console.error('Error generating/sharing PDF:', err);
      const payloadData = { ...baData, items: validItems };
      const message = generateWA_BASerahTerima(payloadData);
      await shareToWhatsApp(message, null, () => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 3000);
      }, 'ba_serah_terima');
    } finally {
      setIsSharingPdf(false);
    }
  };

  const payloadData = { ...baData, items: items.filter(it => it.nama.trim() !== '') };
  const isPenyerahSses = baData.jenisTransaksi === 'keluar';
  const isPenerimaSses = baData.jenisTransaksi === 'masuk';
  /** Pihak SSES T2 yang namanya dipilih dari daftar berdinas (jabatan & unit terkunci). */
  const isPenyerahDariDaftar = isPenyerahSses && !manualPihak.penyerah;
  const isPenerimaDariDaftar = isPenerimaSses && !manualPihak.penerima;

  const missingKeys = new Set(validateBASerahTerima(baData, items).map(m => m.key));
  const hasError = (key: string) => showErrors && missingKeys.has(key);

  return (
    <form onSubmit={handleSubmit} noValidate className="p-6 sm:p-8 space-y-8 print:p-0 print:m-0 print:space-y-0">
      <div className="space-y-6 print:hidden">
        <div className="flex flex-col sm:flex-row gap-2 justify-between items-start sm:items-center border-b pb-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <FileCheck className="w-6 h-6 text-blue-600" /> Berita Acara Serah Terima Barang
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Form penyerahan & penerimaan barang dari/ke SSES T2 dengan pihak internal atau luar.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportPDF}
            className="px-3.5 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow transition-colors"
          >
            <Download className="w-4 h-4" /> Cetak / Export PDF
          </button>
        </div>

        {/* Pemilihan Arah Transaksi */}
        <div className="bg-slate-100 p-3 rounded-xl border border-slate-200">
          <label className="block text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
            <ArrowLeftRight className="w-4 h-4 text-blue-600" /> Tipe / Arah Serah Terima Barang
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleJenisToggle('masuk')}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border transition-all ${
                baData.jenisTransaksi === 'masuk'
                  ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              📥 Terima Barang (Masuk ke SSES T2)
            </button>
            <button
              type="button"
              onClick={() => handleJenisToggle('keluar')}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border transition-all ${
                baData.jenisTransaksi === 'keluar'
                  ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              📤 Serah Barang (Keluar dari SSES T2)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Transaksi</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="date"
                name="tanggal"
                required
                value={baData.tanggal}
                onChange={handleChange}
                className={`w-full pl-9 pr-3 py-2 bg-slate-50 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none font-medium ${hasError('tanggal') ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
              />
<FieldError show={hasError('tanggal')} message="Tanggal wajib diisi!" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pukul (WIB)</label>
            <div className="relative">
              <Clock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="time"
                name="waktu"
                required
                max={baData.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined}
                value={baData.waktu}
                onChange={handleChange}
                className={`w-full pl-9 pr-3 py-2 bg-slate-50 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none font-medium ${hasError('waktu') ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
              />
<FieldError show={hasError('waktu')} message="Pukul wajib diisi!" />
            </div>
          </div>
        </div>

        {/* Section Para Pihak */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* PIHAK KESATU (PENYERAH) */}
          <div className="bg-blue-50/60 p-4 sm:p-5 rounded-xl border border-blue-200 space-y-4">
            <h3 className="text-sm font-bold text-blue-900 flex items-center justify-between border-b border-blue-200 pb-2">
              <span className="flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" /> Pihak Kesatu (Yang Menyerahkan)
              </span>
              <span className="text-[10px] font-semibold uppercase bg-blue-200 text-blue-800 px-2 py-0.5 rounded">
                {isPenyerahSses ? 'SSES T2' : 'Pihak Luar / Lain'}
              </span>
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Penyerah {isPenyerahDariDaftar && (activeShiftLabel ? `(${activeShiftLabel})` : '(Berdinas)')}
              </label>
              {isPenyerahDariDaftar ? (
                <select
                  required
                  data-field="penyerahNama"
                  value={baData.penyerahNama}
                  onChange={(e) => handleSelectSsesPersonel(e.target.value, true)}
                  className={`w-full px-3 py-2 bg-white border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none font-medium ${hasError('penyerahNama') ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
                >
                  <option value="">-- Pilih Personel Berdinas --</option>
                  {dinasPersonelList.map((p, idx) => (
                    <option key={`dinas-snd-${idx}`} value={personelFullName(p)}>
                      {personelFullName(p)} {p.jabatan ? `(${p.jabatan})` : ''}{shiftOverlap && p.shift ? ` - ${p.shift}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  name="penyerahNama"
                  data-field="penyerahNama"
                  required
                  value={baData.penyerahNama}
                  onChange={handleChange}
                  placeholder="Ketik nama lengkap penyerah..."
                  className={`w-full px-3 py-2 bg-white border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none font-medium ${hasError('penyerahNama') ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
                />
              )}
              {isPenyerahSses && (
                <button
                  type="button"
                  onClick={() => setPihakManual(true, isPenyerahDariDaftar)}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900"
                >
                  {isPenyerahDariDaftar
                    ? <><PenLine className="w-3.5 h-3.5" /> Isi Personel Manual</>
                    : <><List className="w-3.5 h-3.5" /> Pilih dari Personel Berdinas</>}
                </button>
              )}
              <FieldError show={hasError('penyerahNama')} message="Nama penyerah wajib diisi!" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
              <input
                type="text"
                name="penyerahJabatan"
                readOnly={isPenyerahDariDaftar}
                value={baData.penyerahJabatan}
                onChange={handleChange}
                placeholder="Contoh: Teknisi / Vendor / Staff"
                className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none font-medium ${
                  isPenyerahDariDaftar ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white focus:ring-2 focus:ring-blue-500'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isPenyerahSses ? 'Unit' : 'Unit/PT'}
              </label>
              <input
                type="text"
                name="penyerahInstansi"
                readOnly={isPenyerahDariDaftar}
                value={baData.penyerahInstansi}
                onChange={handleChange}
                placeholder={isPenyerahSses ? 'T2 - Safety & Security Electronic Services' : 'Default kosong (bebas diisi nama unit/PT...)'}
                className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none font-medium ${
                  isPenyerahDariDaftar ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white focus:ring-2 focus:ring-blue-500'
                }`}
              />
            </div>

            <SignaturePad
              label="Tanda Tangan Pihak Kesatu (Penyerah)"
              onSave={(dataUrl) => setSignaturePenyerah(dataUrl)}
              height={140}
            />
          </div>

          {/* PIHAK KEDUA (PENERIMA) */}
          <div className="bg-emerald-50/60 p-4 sm:p-5 rounded-xl border border-emerald-200 space-y-4">
            <h3 className="text-sm font-bold text-emerald-900 flex items-center justify-between border-b border-emerald-200 pb-2">
              <span className="flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-600" /> Pihak Kedua (Yang Menerima)
              </span>
              <span className="text-[10px] font-semibold uppercase bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded">
                {isPenerimaSses ? 'SSES T2' : 'Pihak Luar / Lain'}
              </span>
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Penerima {isPenerimaDariDaftar && (activeShiftLabel ? `(${activeShiftLabel})` : '(Berdinas)')}
              </label>
              {isPenerimaDariDaftar ? (
                <select
                  required
                  data-field="penerimaNama"
                  value={baData.penerimaNama}
                  onChange={(e) => handleSelectSsesPersonel(e.target.value, false)}
                  className={`w-full px-3 py-2 bg-white border rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none font-medium ${hasError('penerimaNama') ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
                >
                  <option value="">-- Pilih Personel Berdinas --</option>
                  {dinasPersonelList.map((p, idx) => (
                    <option key={`dinas-rcv-${idx}`} value={personelFullName(p)}>
                      {personelFullName(p)} {p.jabatan ? `(${p.jabatan})` : ''}{shiftOverlap && p.shift ? ` - ${p.shift}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  name="penerimaNama"
                  data-field="penerimaNama"
                  required
                  value={baData.penerimaNama}
                  onChange={handleChange}
                  placeholder="Ketik nama lengkap penerima..."
                  className={`w-full px-3 py-2 bg-white border rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 outline-none font-medium ${hasError('penerimaNama') ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
                />
              )}
              {isPenerimaSses && (
                <button
                  type="button"
                  onClick={() => setPihakManual(false, isPenerimaDariDaftar)}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                >
                  {isPenerimaDariDaftar
                    ? <><PenLine className="w-3.5 h-3.5" /> Isi Personel Manual</>
                    : <><List className="w-3.5 h-3.5" /> Pilih dari Personel Berdinas</>}
                </button>
              )}
              <FieldError show={hasError('penerimaNama')} message="Nama penerima wajib diisi!" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
              <input
                type="text"
                name="penerimaJabatan"
                readOnly={isPenerimaDariDaftar}
                value={baData.penerimaJabatan}
                onChange={handleChange}
                placeholder="Contoh: Teknisi / Vendor / Staff"
                className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none font-medium ${
                  isPenerimaDariDaftar ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white focus:ring-2 focus:ring-emerald-500'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isPenerimaSses ? 'Unit' : 'Unit/PT'}
              </label>
              <input
                type="text"
                name="penerimaInstansi"
                readOnly={isPenerimaDariDaftar}
                value={baData.penerimaInstansi}
                onChange={handleChange}
                placeholder={isPenerimaSses ? 'T2 - Safety & Security Electronic Services' : 'Default kosong (bebas diisi nama unit/PT...)'}
                className={`w-full px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none font-medium ${
                  isPenerimaDariDaftar ? 'bg-slate-100 text-slate-700 cursor-not-allowed' : 'bg-white focus:ring-2 focus:ring-emerald-500'
                }`}
              />
            </div>

            <SignaturePad
              label="Tanda Tangan Pihak Kedua (Penerima)"
              onSave={(dataUrl) => setSignaturePenerima(dataUrl)}
              height={140}
            />
          </div>
        </div>

        {/* Tabel Dinamis Daftar Barang */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-blue-600" /> Daftar Barang
            </h3>
            <button
              type="button"
              onClick={handleAddItem}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Barang
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-300 rounded-xl shadow-sm bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 border-b border-slate-300 font-semibold text-slate-700">
                <tr>
                  <th className="p-3 w-10 text-center">No</th>
                  <th className="p-3 min-w-[180px]">Nama Barang / Sparepart</th>
                  <th className="p-3 w-20 text-center">Jumlah</th>
                  <th className="p-3 w-24">Satuan</th>
                  <th className="p-3 min-w-[180px]">Serial Number</th>
                  <th className="p-3 min-w-[140px]">Kondisi</th>
                  <th className="p-3 w-12 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-medium">
                {items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3 text-center text-slate-500 font-bold">{idx + 1}</td>
                    <td className="p-2">
                      <input
                        type="text"
                        required
                        data-field={idx === 0 ? 'items' : undefined}
                        value={item.nama}
                        onChange={(e) => handleItemChange(item.id, 'nama', e.target.value)}
                        placeholder="Nama barang..."
                        className={`w-full px-2.5 py-1.5 bg-slate-50 border rounded focus:ring-1 focus:ring-blue-500 outline-none ${idx === 0 && hasError('items') ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={(e) => handleItemChange(item.id, 'qty', e.target.value)}
                        className="w-full px-2 py-1.5 bg-slate-50 border border-slate-300 rounded text-center focus:ring-1 focus:ring-blue-500 outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={item.satuan}
                        onChange={(e) => handleItemChange(item.id, 'satuan', e.target.value)}
                        className="w-full px-2 py-1.5 bg-slate-50 border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                      >
                        <option value="Pcs">Pcs</option>
                        <option value="Unit">Unit</option>
                        <option value="Set">Set</option>
                        <option value="Roll">Roll</option>
                        <option value="Box">Box</option>
                        <option value="Batang">Batang</option>
                        <option value="Meter">Meter</option>
                      </select>
                    </td>
                    <td className="p-2 space-y-1">
                      {Array.from({ length: item.qty }).map((_, snIdx) => (
                        <input
                          key={snIdx}
                          type="text"
                          value={item.snList[snIdx] || ''}
                          onChange={(e) => handleItemSnChange(item.id, snIdx, e.target.value)}
                          placeholder={item.qty > 1 ? `Serial Number ${snIdx + 1}` : 'Serial Number'}
                          className="w-full px-2.5 py-1 bg-slate-50 border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 outline-none text-xs"
                        />
                      ))}
                    </td>
                    <td className="p-2">
                      <select
                        value={item.kondisi}
                        onChange={(e) => handleItemChange(item.id, 'kondisi', e.target.value as any)}
                        className="w-full px-2 py-1.5 bg-slate-50 border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                      >
                        <option value="Baik / Baru">Baik / Baru</option>
                        <option value="Bekas / Normal">Bekas / Normal</option>
                        <option value="Rusak / Perlu Perbaikan">Rusak / Perlu Perbaikan</option>
                      </select>
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={items.length <= 1}
                        className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <FieldError show={hasError('items')} message="Masukkan minimal 1 barang pada daftar barang!" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-blue-600" /> Dokumentasi Foto Barang
            </h3>
            <span className="text-xs text-slate-500 font-medium">Satu kolase per grup, semua grup masuk lembar lampiran</span>
          </div>

          {photoGroups.map((group, groupIndex) => (
            <div key={group.id} className="p-4 sm:p-5 bg-blue-50/30 border border-blue-100 rounded-xl space-y-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h4 className="font-bold text-blue-900 text-sm">Grup Kolase {groupIndex + 1}</h4>
                {photoGroups.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePhotoGroup(group.id)}
                    className="text-red-500 hover:bg-red-50 min-h-[44px] px-3 rounded-lg transition-colors flex items-center gap-1 text-sm font-bold"
                  >
                    <Trash2 className="w-4 h-4" /> Hapus Grup
                  </button>
                )}
              </div>

              <PhotoUploader
                photos={group.photos}
                onUpload={(e) => handlePhotoUpload(group.id, e)}
                onRemove={(pIndex) => removePhoto(group.id, pIndex)}
                onZoom={(pIndex, delta) => updatePhotoZoom(group.id, pIndex, delta)}
                onDrop={(e, targetIndex) => handlePhotoDrop(e, group.id, targetIndex)}
                onEdit={(pIndex, updatedPhoto) => {
                  setPhotoGroups(prev => prev.map(g => {
                    if (g.id !== group.id) return g;
                    const newPhotos = [...g.photos];
                    newPhotos[pIndex] = updatedPhoto;
                    return { ...g, photos: newPhotos };
                  }));
                }}
                listType={`ba-serah-terima-${group.id}`}
                hideHeader={groupIndex > 0}
              />

              <LiveCollagePreview
                photos={group.photos}
                onCollageChange={(file, url, annotation) => {
                  setPhotoGroups(prev => prev.map(g => g.id === group.id ? { ...g, autoCollageFile: file, autoCollageUrl: url, collageAnnotation: annotation } : g));
                }}
              />
            </div>
          ))}

          <button
            type="button"
            onClick={addPhotoGroup}
            className="w-full p-5 border-2 border-dashed border-blue-300 rounded-xl bg-blue-50 hover:bg-blue-100 transition-colors group flex flex-col items-center justify-center gap-1.5 text-center"
          >
            <div className="w-10 h-10 rounded-full bg-blue-100 group-hover:scale-110 transition-transform flex items-center justify-center text-blue-600 shadow-sm">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-sm font-bold text-blue-700 block">Tambah Grup Kolase Baru</span>
            <span className="text-xs text-blue-500 block">Klik untuk membuat grup kolase foto baru</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mt-8">
          <button
            type="submit"
            disabled={isSharingPdf}
            className={`w-full font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all duration-300 transform ${
              isSharingPdf
                ? 'bg-blue-600 text-white cursor-wait'
                : isCopied
                ? 'bg-emerald-500 hover:bg-emerald-600 text-white scale-[1.02]'
                : 'bg-[#25D366] hover:bg-[#20b858] hover:shadow-xl hover:-translate-y-0.5 text-white'
            }`}
          >
            {isSharingPdf ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Menyiapkan PDF & Membuka WA...</span>
              </>
            ) : isCopied ? (
              <>
                <CheckCircle className="w-6 h-6 animate-pulse" /> Berhasil Disalin / Dibagikan!
              </>
            ) : (
              <>
                <Share2 className="w-6 h-6" /> Share BA Serah Terima Barang ke WA (Kirim PDF & Teks)
              </>
            )}
          </button>
        </div>
      </div>

      {/* RENDER PREVIEW SURAT BERITA ACARA RESMI DENGAN TANDA TANGAN (LEMBAR 1) */}
      <div className="mt-10 border-t border-slate-300 pt-8 print:mt-0 print:border-none print:p-0 print:pt-0">
        <div className="flex items-center justify-between mb-4 print:hidden">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" /> Preview Dokumen Berita Acara Resmi (Siap Cetak / PDF)
          </h3>
          <button
            type="button"
            onClick={handleExportPDF}
            className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
          >
            <Download className="w-4 h-4" /> Cetak PDF
          </button>
        </div>

        {/* CSS KHUSUS PRINT NATIVE BROWSER (WINDOW.PRINT) UNTUK BA SERAH TERIMA */}
        <style>{`
          @page {
            size: portrait;
            size: A4 portrait;
            margin: 12mm 15mm;
          }
          @media print {
            @page {
              size: portrait;
              size: A4 portrait;
              margin: 12mm 15mm;
            }
          }
        `}</style>

        <BADocumentPrint
          ref={printableBaRef}
          baData={baData}
          items={items as any}
          signaturePenyerah={signaturePenyerah}
          signaturePenerima={signaturePenerima}
          isPenyerahSses={isPenyerahSses}
          isPenerimaSses={isPenerimaSses}
          photoGroups={photoGroups.map(g => ({ photos: g.photos, collageUrl: g.autoCollageUrl ?? null }))}
          formatDateIndo={formatDateIndo}
        />
      </div>

      {/* Teks Format WA Realtime */}
      <div className="mt-8 border-t border-slate-200 pt-8 print:hidden">
        <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" /> Preview Laporan BA Serah Terima (Real-time)
        </h3>
        <div className="bg-[#e5ddd5] p-4 sm:p-6 rounded-xl border border-slate-200 shadow-inner overflow-hidden relative">
          <div className="bg-white p-4 rounded-lg shadow-sm text-sm text-slate-800 font-mono whitespace-pre-wrap break-words inline-block min-w-full lg:min-w-[80%]">
            {generateWA_BASerahTerima(payloadData)}
          </div>
        </div>
      </div>
    </form>
  );
};
