import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { 
  Plus, Edit2, Trash2, Loader2, Save, X, Search, 
  Cpu, Tag, ShieldCheck, Calendar, Building2, AlertCircle, 
  CheckCircle2, Clock, Box, AlertTriangle, Layers, Zap, Radiation, Camera
} from 'lucide-react';
import { uploadPhotoToCloudinary } from '../../lib/services/cloudinaryService';
import { cloudinaryThumbUrl } from '../../lib/utils/cloudinaryThumb';
import { getErrorMessage } from '../../lib/utils/errorUtils';
import { findKodeSumberOwner, isUniqueViolation, kodeSumberDobelMessage, normalizeKodeSumber, unitLabel } from '../../lib/utils/kodeSumber';
import { useGeneratorStore } from '../../store/useGeneratorStore';
import { useAppStore } from '../../store/useAppStore';
import { activeGeneratorAt } from '../../lib/utils/generatorUnit';
import { GENERATOR_POSISI, isXRayJenis, type GeneratorPosisi } from '../../lib/utils/generatorMessage';
import { initialGeneratorDrafts, planGeneratorEdits, type GeneratorDrafts } from '../../lib/utils/generatorKoreksi';
import { PhotoLightbox } from '../shared/PhotoLightbox';

/** URL pratinjau untuk file yang baru dipilih; dilepas otomatis saat file berganti atau komponen ditutup. */
const useObjectUrl = (file: File | null) => {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
};

/** Kotak foto form: pratinjau (ketuk untuk perbesar), pilih/ganti, dan hapus (bila diizinkan). */
const PhotoPicker: React.FC<{
  label: React.ReactNode;
  alt: string;
  previewUrl: string;
  storedUrl: string;
  hint?: React.ReactNode;
  onPick: (file: File) => void;
  onClear?: () => void;
  clearLabel?: string;
  onView: (url: string) => void;
}> = ({ label, alt, previewUrl, storedUrl, hint, onPick, onClear, clearLabel = 'Hapus foto', onView }) => {
  const ada = !!(previewUrl || storedUrl);
  return (
    <div>
      <div className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">{label}</div>
      <div className="flex items-center gap-3">
        {ada ? (
          <button type="button" onClick={() => onView(previewUrl || storedUrl)} aria-label={`Perbesar ${alt}`} className="shrink-0 rounded-xl">
            <img
              src={previewUrl || cloudinaryThumbUrl(storedUrl, 192)}
              alt={alt}
              className="w-24 h-24 rounded-xl object-cover border border-blue-200 bg-white"
            />
          </button>
        ) : (
          <div className="w-24 h-24 rounded-xl border-2 border-dashed border-blue-200 bg-white flex items-center justify-center text-slate-300 shrink-0">
            <Camera className="w-7 h-7" />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <label className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-white border border-blue-300 text-sm font-bold text-blue-700 cursor-pointer hover:bg-blue-50">
            <Camera className="w-4 h-4" /> {ada ? 'Ganti foto' : 'Ambil / pilih foto'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                if (f) onPick(f);
                e.target.value = '';
              }}
            />
          </label>
          {ada && onClear && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl text-sm font-bold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="w-4 h-4" /> {clearLabel}
            </button>
          )}
        </div>
      </div>
      {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
    </div>
  );
};

export const UnitPeralatanManager: React.FC = () => {
  const { initializeSupabaseData, penempatanData } = useMasterDataStore();
  const generatorRows = useGeneratorStore(s => s.rows);
  
  const [unitList, setUnitList] = useState<any[]>([]);
  const [jenisList, setJenisList] = useState<any[]>([]);
  const [tipeList, setTipeList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Filters
  const [filterJenis, setFilterJenis] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  // Dibuka dari tab Peralatan ("Buka Data"): kotak cari terisi S/N unit tersebut.
  const [searchQuery, setSearchQuery] = useState<string>(() => useAppStore.getState().dataUnitSearch ?? '');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Permintaan dari tab Peralatan dipakai sekali: setelah terisi, hapus dari store dan tampilkan kotak cari.
  useEffect(() => {
    if (useAppStore.getState().dataUnitSearch === null) return;
    useAppStore.getState().clearDataUnitSearch();
    searchInputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, []);

  // Form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Form fields
  const [formJenis, setFormJenis] = useState<string>('');
  const [formTipe, setFormTipe] = useState<string>('');
  const [formSn, setFormSn] = useState<string>('');
  const [formNoSertifikasi, setFormNoSertifikasi] = useState<string>('');
  const [formTahunInstalasi, setFormTahunInstalasi] = useState<string>('');
  const [formAmpere, setFormAmpere] = useState<string>('');
  const [formMilik, setFormMilik] = useState<string>('API');
  const [formCustomMilik, setFormCustomMilik] = useState<string>('');
  const [formStatus, setFormStatus] = useState<string>('operasi');
  const [formCatatan, setFormCatatan] = useState<string>('');
  const [formKodeSumber, setFormKodeSumber] = useState<string>('');
  // Foto unit: URL tersimpan (unit_peralatan.foto_url) atau file baru yang diunggah saat Simpan.
  const [formFotoUrl, setFormFotoUrl] = useState<string>('');
  const [formFotoFile, setFormFotoFile] = useState<File | null>(null);
  const formFotoPreview = useObjectUrl(formFotoFile);
  // Foto label S/N unit X-Ray (unit_peralatan.foto_sn_url), opsional.
  const [formFotoSnUrl, setFormFotoSnUrl] = useState<string>('');
  const [formFotoSnFile, setFormFotoSnFile] = useState<File | null>(null);
  const formFotoSnPreview = useObjectUrl(formFotoSnFile);
  // Generator (unit X-Ray yang sudah tersimpan): S/N dan foto per posisi.
  const [genDrafts, setGenDrafts] = useState<GeneratorDrafts<File>>(() => initialGeneratorDrafts<File>([], null));
  const genPreviewVertikal = useObjectUrl(genDrafts.Vertikal.file);
  const genPreviewHorizontal = useObjectUrl(genDrafts.Horizontal.file);
  const genPreview: Record<GeneratorPosisi, string> = { Vertikal: genPreviewVertikal, Horizontal: genPreviewHorizontal };
  const setGenDraft = (posisi: GeneratorPosisi, patch: Partial<GeneratorDrafts<File>[GeneratorPosisi]>) =>
    setGenDrafts(prev => ({ ...prev, [posisi]: { ...prev[posisi], ...patch } }));
  const [lightbox, setLightbox] = useState<{ url: string; title: string } | null>(null);
  const isFormXRay = isXRayJenis(jenisList.find(j => j.id === formJenis)?.nama);

  const MILIK_OPTIONS = [
    'API',
    'Bea Cukai',
    'Sewa',
    'Lainnya'
  ];

  useEffect(() => {
    loadData();
    useGeneratorStore.getState().fetchGenerators(true);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [jenisRes, tipeRes, unitRes] = await Promise.all([
        supabase.from('jenis_peralatan').select('id, nama').order('nama'),
        supabase.from('tipe_peralatan').select('id, id_jenis, nama, varian').order('nama'),
        supabase.from('unit_peralatan').select(`
          *,
          tipe_peralatan ( id, id_jenis, nama, varian, jenis_peralatan ( id, nama ) )
        `).order('created_at', { ascending: false })
      ]);

      if (jenisRes.data) setJenisList(jenisRes.data);
      if (tipeRes.data) setTipeList(tipeRes.data);
      if (unitRes.data) setUnitList(unitRes.data);
    } catch (err) {
      console.error('Failed to load unit equipment data', err);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormJenis('');
    setFormTipe('');
    setFormSn('');
    setFormNoSertifikasi('');
    setFormTahunInstalasi('');
    setFormAmpere('');
    setFormMilik('API');
    setFormCustomMilik('');
    setFormStatus('operasi');
    setFormCatatan('');
    setFormKodeSumber('');
    setFormFotoFile(null);
    setFormFotoUrl('');
    setFormFotoSnFile(null);
    setFormFotoSnUrl('');
    setGenDrafts(initialGeneratorDrafts<File>([], null));
    setErrorMsg('');
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const handleOpenEdit = (unit: any) => {
    setEditingId(unit.id);
    const idJenis = unit.tipe_peralatan?.id_jenis || '';
    setFormJenis(idJenis);
    setFormTipe(unit.id_tipe || '');
    setFormSn(unit.serial_number || '');
    setFormNoSertifikasi(unit.no_sertifikasi || '');
    setFormTahunInstalasi(unit.tahun_instalasi ? String(unit.tahun_instalasi) : '');
    setFormAmpere(unit.ampere ? String(unit.ampere) : '');
    
    // Check if milik is in standard options
    const milikVal = unit.milik || 'API';
    if (MILIK_OPTIONS.includes(milikVal)) {
      setFormMilik(milikVal);
      setFormCustomMilik('');
    } else {
      setFormMilik('Lainnya');
      setFormCustomMilik(milikVal);
    }

    setFormStatus(unit.status || 'operasi');
    setFormCatatan(unit.catatan || '');
    setFormKodeSumber(unit.kode_sumber || '');
    setFormFotoFile(null);
    setFormFotoUrl(unit.foto_url || '');
    setFormFotoSnFile(null);
    setFormFotoSnUrl(unit.foto_sn_url || '');
    setGenDrafts(initialGeneratorDrafts<File>(generatorRows, unit.id));
    setErrorMsg('');
    setIsFormOpen(true);
  };

  const handleSave = async () => {
    if (!formTipe) {
      setErrorMsg('Mohon pilih Jenis dan Tipe Mesin terlebih dahulu!');
      return;
    }

    const finalMilik = formMilik === 'Lainnya' 
      ? (formCustomMilik.trim() || 'Lainnya') 
      : formMilik;

    // Kode sumber Bapeten hanya untuk jenis X-Ray; tidak wajib; 1 kode = 1 unit.
    const kodeSumber = isFormXRay ? normalizeKodeSumber(formKodeSumber) : null;
    if (kodeSumber) {
      const owner = findKodeSumberOwner(unitList, kodeSumber, editingId);
      if (owner) {
        setErrorMsg(kodeSumberDobelMessage(kodeSumber, unitLabel(owner, penempatanData)));
        return;
      }
    }

    const payload: any = {
      id_tipe: formTipe,
      serial_number: formSn.trim() || null,
      no_sertifikasi: formNoSertifikasi.trim() || null,
      tahun_instalasi: formTahunInstalasi ? parseInt(formTahunInstalasi, 10) : null,
      ampere: formAmpere.trim() || null,
      milik: finalMilik,
      status: formStatus,
      catatan: formCatatan.trim() || null
    };
    // Unit non X-Ray tidak menyentuh kolom kode_sumber & foto_sn_url (field tidak tampil).
    if (isFormXRay) payload.kode_sumber = kodeSumber;

    // Generator hanya untuk unit X-Ray yang sudah tersimpan; dicek dulu sebelum apa pun disimpan.
    const genPlan = isFormXRay && editingId ? planGeneratorEdits(generatorRows, editingId, genDrafts) : { actions: [], error: null };
    if (genPlan.error) {
      setErrorMsg(genPlan.error);
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      // Foto baru diunggah dulu (dikompres di uploadPhotoToCloudinary); yang disimpan hanya URL-nya.
      if (formFotoFile) {
        const res = await uploadPhotoToCloudinary(formFotoFile, undefined, { category: 'Unit' });
        if (res.status !== 'success' || !res.url) throw new Error(`Foto unit gagal diunggah: ${res.message || 'tanpa keterangan'}`);
        payload.foto_url = res.url;
      } else {
        payload.foto_url = formFotoUrl || null;
      }
      if (isFormXRay) {
        if (formFotoSnFile) {
          const res = await uploadPhotoToCloudinary(formFotoSnFile, undefined, { category: 'Unit' });
          if (res.status !== 'success' || !res.url) throw new Error(`Foto S/N gagal diunggah: ${res.message || 'tanpa keterangan'}`);
          payload.foto_sn_url = res.url;
        } else {
          payload.foto_sn_url = formFotoSnUrl || null;
        }
      }

      if (editingId) {
        const { error } = await supabase
          .from('unit_peralatan')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('unit_peralatan')
          .insert(payload);
        if (error) throw error;
      }

      // Generator: data unit sudah tersimpan; kegagalan di sini dilaporkan terpisah dan form tetap terbuka.
      if (genPlan.actions.length > 0 && editingId) {
        try {
          for (const a of genPlan.actions) {
            let fotoUrl = a.kind === 'koreksi' ? a.fotoUrl : '';
            if (a.file) {
              const res = await uploadPhotoToCloudinary(a.file, undefined, { category: 'Generator' });
              if (res.status !== 'success' || !res.url?.startsWith('https://')) throw new Error(`foto ${a.posisi.toLowerCase()} gagal diunggah${res.message ? `: ${res.message}` : ''}`);
              fotoUrl = res.url;
            }
            const { error } = a.kind === 'koreksi'
              ? await supabase.rpc('koreksi_generator', { p_id: a.id, p_sn: a.sn, p_foto_url: fotoUrl })
              : await supabase.rpc('isi_generator_awal', { p_unit: editingId, p_posisi: a.posisi, p_sn: a.sn, p_foto_url: fotoUrl, p_sn_tabung: null });
            if (error) throw new Error(`${a.posisi}: ${error.message}`);
          }
        } catch (genErr) {
          await useGeneratorStore.getState().fetchGenerators(true);
          await loadData();
          initializeSupabaseData();
          throw new Error(`Data unit tersimpan, tetapi generator gagal disimpan (${getErrorMessage(genErr, 'tanpa keterangan')}). Periksa lalu Simpan lagi.`);
        }
        await useGeneratorStore.getState().fetchGenerators(true);
      }

      await loadData();
      initializeSupabaseData();
      setIsFormOpen(false);
      resetForm();
    } catch (err) {
      console.error('Error saving unit:', err);
      setErrorMsg(
        isUniqueViolation(err) && kodeSumber
          ? kodeSumberDobelMessage(kodeSumber, 'lain (data terbaru di server)')
          : getErrorMessage(err, 'Terjadi kesalahan saat menyimpan data unit.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Yakin ingin menghapus unit fisik peralatan ini? Jika unit ini sedang terpasang di lokasi penempatan, mohon lepas atau hapus penempatannya terlebih dahulu.')) return;

    try {
      const { error } = await supabase.from('unit_peralatan').delete().eq('id', id);
      if (error) {
        if (error.message?.includes('foreign key constraint')) {
          alert('Gagal menghapus: Unit ini masih terhubung dengan data penempatan mesin aktif. Hapus dari tabel penempatan terlebih dahulu.');
        } else {
          throw error;
        }
      } else {
        await loadData();
        initializeSupabaseData();
      }
    } catch (err) {
      console.error('Failed delete unit:', err);
      alert('Gagal menghapus unit: ' + getErrorMessage(err, 'Unknown error'));
    }
  };

  // Filtered Tipe for Form Select
  const filteredTipeForForm = tipeList.filter(t => t.id_jenis === formJenis);
  const generatorSnOf = (unitId: string) => GENERATOR_POSISI.map(posisi => ({ posisi, sn: activeGeneratorAt(generatorRows, unitId, posisi)?.serial_number || '' }));

  // Filter & Search List
  const displayUnits = unitList.filter(u => {
    if (filterJenis && u.tipe_peralatan?.id_jenis !== filterJenis) return false;
    if (filterStatus && u.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const snMatch = u.serial_number?.toLowerCase().includes(q);
      const tipeMatch = u.tipe_peralatan?.nama?.toLowerCase().includes(q);
      const milikMatch = u.milik?.toLowerCase().includes(q);
      const sertMatch = u.no_sertifikasi?.toLowerCase().includes(q);
      const kodeMatch = u.kode_sumber?.toLowerCase().includes(q);
      const genMatch = isXRayJenis(u.tipe_peralatan?.jenis_peralatan?.nama) && generatorSnOf(u.id).some(g => g.sn.toLowerCase().includes(q));
      if (!snMatch && !tipeMatch && !milikMatch && !sertMatch && !kodeMatch && !genMatch) return false;
    }
    return true;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'operasi':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 whitespace-nowrap shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Operasi
          </span>
        );
      case 'standby':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200 whitespace-nowrap shrink-0">
            <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" /> Standby
          </span>
        );
      case 'gudang':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300 whitespace-nowrap shrink-0">
            <Box className="w-3.5 h-3.5 text-slate-500 shrink-0" /> Gudang
          </span>
        );
      case 'rusak':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200 whitespace-nowrap shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" /> Rusak
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-700 whitespace-nowrap shrink-0">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      
      {/* HEADER & ADD BUTTON */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" /> Manajemen Unit Fisik Peralatan
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola data fisik setiap unit mesin (S/N, sertifikasi, status operasional & kepemilikan).
          </p>
        </div>
        
        {!isFormOpen && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-sm transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> Tambah Unit Fisik
          </button>
        )}
      </div>

      {/* FORM MODAL / COLLAPSIBLE PANEL */}
      {isFormOpen && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 sm:p-6 shadow-sm relative transition-all">
          <div className="flex items-center justify-between border-b border-blue-200/80 pb-3 mb-4">
            <h4 className="font-bold text-blue-950 flex items-center gap-2 text-base">
              {editingId ? <Edit2 className="w-4 h-4 text-blue-600" /> : <Plus className="w-4 h-4 text-blue-600" />}
              {editingId ? 'Edit Data Unit Fisik' : 'Tambah Unit Fisik Baru'}
            </h4>
            <button
              onClick={() => { setIsFormOpen(false); resetForm(); }}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-white/60 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 text-sm rounded-xl flex items-start gap-2 border border-red-200">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <p>{errorMsg}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            
            {/* 1. JENIS PERALATAN */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1">Jenis Peralatan <span className="text-red-500">*</span></label>
              <select
                value={formJenis}
                onChange={(e) => {
                  setFormJenis(e.target.value);
                  setFormTipe('');
                }}
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="">-- Pilih Jenis --</option>
                {jenisList.map(j => (
                  <option key={j.id} value={j.id}>{j.nama}</option>
                ))}
              </select>
            </div>

            {/* 2. TIPE / MODEL */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1">Tipe / Model Mesin <span className="text-red-500">*</span></label>
              <select
                value={formTipe}
                onChange={(e) => setFormTipe(e.target.value)}
                disabled={!formJenis}
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
              >
                <option value="">-- Pilih Tipe --</option>
                {filteredTipeForForm.map(t => (
                  <option key={t.id} value={t.id}>{t.nama}</option>
                ))}
              </select>
            </div>

            {/* 3. SERIAL NUMBER */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-blue-600" /> Serial Number (S/N)
              </label>
              <input
                type="text"
                value={formSn}
                onChange={(e) => setFormSn(e.target.value)}
                placeholder="Contoh: SN-90210-B"
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* 4. KEPEMILIKAN */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-blue-600" /> Kepemilikan Mesin
              </label>
              <div className="space-y-2">
                <select
                  value={formMilik}
                  onChange={(e) => setFormMilik(e.target.value)}
                  className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  {MILIK_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
                {formMilik === 'Lainnya' && (
                  <input
                    type="text"
                    value={formCustomMilik}
                    onChange={(e) => setFormCustomMilik(e.target.value)}
                    placeholder="Tulis nama instansi kepemilikan..."
                    className="w-full p-2 border border-blue-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* 5. STATUS OPERASIONAL */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1">Status Operasional <span className="text-red-500">*</span></label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="operasi">🟢 Operasi</option>
                <option value="standby">🟡 Standby</option>
                <option value="gudang">⚪ Gudang</option>
                <option value="rusak">🔴 Rusak</option>
              </select>
            </div>

            {/* 6. NO SERTIFIKASI */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> Nomor Sertifikasi
              </label>
              <input
                type="text"
                value={formNoSertifikasi}
                onChange={(e) => setFormNoSertifikasi(e.target.value)}
                placeholder="Contoh: SERT/DGCA/2026/019"
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* 6b. KODE SUMBER BAPETEN (hanya X-Ray, tidak wajib) */}
            {isFormXRay && (
              <div>
                <label className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Kode Sumber (Bapeten) <span className="text-slate-400 font-normal">(Opsional)</span>
                </label>
                <input
                  type="text"
                  value={formKodeSumber}
                  onChange={(e) => setFormKodeSumber(e.target.value)}
                  placeholder="Boleh kosong"
                  className="w-full p-2.5 border border-blue-200 rounded-xl text-sm font-mono bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <p className="text-[11px] text-slate-500 mt-1">Tanda unit X-Ray sudah didaftarkan ke Bapeten. 1 kode sumber untuk 1 unit. Berbeda dari Nomor Sertifikasi.</p>
              </div>
            )}

            {/* 7. TAHUN INSTALASI */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-600" /> Tahun Instalasi
              </label>
              <input
                type="number"
                value={formTahunInstalasi}
                onChange={(e) => setFormTahunInstalasi(e.target.value)}
                placeholder="Contoh: 2021"
                min="1990"
                max="2100"
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* 8. AMPERE */}
            <div>
              <label className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-amber-500" /> Ampere (Arus Listrik)
              </label>
              <input
                type="text"
                value={formAmpere}
                onChange={(e) => setFormAmpere(e.target.value)}
                placeholder="Contoh: 16A atau 32 Ampere"
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* 9. FOTO UNIT (+ FOTO S/N untuk X-Ray) */}
            <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PhotoPicker
                label={<><Camera className="w-3.5 h-3.5 text-blue-600" /> Foto Unit (Opsional)</>}
                alt="Foto unit"
                previewUrl={formFotoPreview}
                storedUrl={formFotoUrl}
                hint="1 foto per unit. Diunggah saat Simpan; tampil di detail unit pada tab Peralatan."
                onPick={setFormFotoFile}
                onClear={() => { setFormFotoFile(null); setFormFotoUrl(''); }}
                onView={url => setLightbox({ url, title: 'Foto unit' })}
              />
              {isFormXRay && (
                <PhotoPicker
                  label={<><Tag className="w-3.5 h-3.5 text-blue-600" /> Foto S/N X-Ray <span className="text-slate-400 font-normal">(Opsional)</span></>}
                  alt="Foto label S/N"
                  previewUrl={formFotoSnPreview}
                  storedUrl={formFotoSnUrl}
                  hint="Foto label/plat serial number unit. Diunggah saat Simpan."
                  onPick={setFormFotoSnFile}
                  onClear={() => { setFormFotoSnFile(null); setFormFotoSnUrl(''); }}
                  onView={url => setLightbox({ url, title: 'Foto S/N unit' })}
                />
              )}
            </div>

            {/* 9b. GENERATOR (hanya X-Ray) */}
            {isFormXRay && (
              <div className="md:col-span-2 lg:col-span-3 bg-amber-50/70 p-3 sm:p-4 rounded-xl border border-amber-200/70">
                <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5 mb-1">
                  <Radiation className="w-3.5 h-3.5" /> Generator
                </p>
                {!editingId ? (
                  <p className="text-[11px] text-slate-600">Simpan unit dulu; S/N dan foto generator bisa diisi lewat Edit setelah unit tersimpan.</p>
                ) : (
                  <>
                    <p className="text-[11px] text-slate-600 mb-3">
                      Untuk <b>koreksi data</b> (salah ketik S/N, foto kurang jelas). Penggantian generator tetap lewat tab Perbaikan / Kegiatan agar riwayat lepas-pasang tercatat.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {GENERATOR_POSISI.map(posisi => {
                        const aktif = generatorRows.find(r => !r.dilepas_pada && r.id_unit === editingId && r.posisi === posisi) || null;
                        return (
                          <div key={posisi} className="bg-white/70 rounded-xl border border-amber-200/70 p-3 space-y-2">
                            <p className="text-xs font-black text-slate-700">
                              {posisi}{' '}
                              {!aktif && <span className="font-normal italic text-slate-400">· belum tercatat (isi S/N + foto untuk data awal)</span>}
                            </p>
                            <div>
                              <label className="block text-xs font-bold text-blue-900 mb-1">S/N generator {posisi.toLowerCase()}</label>
                              <input
                                type="text"
                                value={genDrafts[posisi].sn}
                                onChange={(e) => setGenDraft(posisi, { sn: e.target.value })}
                                placeholder={aktif ? '' : 'Boleh kosong'}
                                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm font-mono bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              />
                            </div>
                            <PhotoPicker
                              label={<><Camera className="w-3.5 h-3.5 text-blue-600" /> Foto generator {posisi.toLowerCase()}</>}
                              alt={`Foto generator ${posisi.toLowerCase()}`}
                              previewUrl={genPreview[posisi]}
                              storedUrl={aktif?.foto_url || ''}
                              onPick={file => setGenDraft(posisi, { file })}
                              onClear={genDrafts[posisi].file ? () => setGenDraft(posisi, { file: null }) : undefined}
                              clearLabel="Batalkan foto baru"
                              onView={url => setLightbox({ url, title: `Foto generator ${posisi.toLowerCase()}` })}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 10. CATATAN */}
            <div className="md:col-span-2 lg:col-span-2">
              <label className="block text-xs font-bold text-blue-900 mb-1">Catatan Tambahan (Opsional)</label>
              <input
                type="text"
                value={formCatatan}
                onChange={(e) => setFormCatatan(e.target.value)}
                placeholder="Contoh: Kondisi fisik baik, cadangan dari Terminal 2F..."
                className="w-full p-2.5 border border-blue-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

          </div>

          <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-blue-200/80">
            <button
              onClick={() => { setIsFormOpen(false); resetForm(); }}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl font-bold text-sm text-slate-600 hover:bg-slate-200 transition-colors"
            >
              Batal
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !formTipe}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl text-sm shadow-sm transition-colors flex items-center gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {editingId ? 'Simpan Perubahan' : 'Simpan Unit'}
            </button>
          </div>
        </div>
      )}

      {/* FILTER & SEARCH BAR */}
      <div className="bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari S/N, Tipe Mesin, Sertifikat, Kepemilikan, Kode Sumber, atau S/N Generator..."
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2 sm:gap-3 w-full md:w-auto">
          <div className="w-full sm:w-48">
            <select
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded-xl text-sm bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              <option value="">Semua Jenis</option>
              {jenisList.map(j => (
                <option key={j.id} value={j.id}>{j.nama}</option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-40">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded-xl text-sm bg-white font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              <option value="">Semua Status</option>
              <option value="operasi">Operasi</option>
              <option value="standby">Standby</option>
              <option value="gudang">Gudang</option>
              <option value="rusak">Rusak</option>
            </select>
          </div>
        </div>
      </div>

      {/* UNIT CARDS / TABLE LIST */}
      {loading ? (
        <div className="flex justify-center items-center py-16">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : displayUnits.length === 0 ? (
        <div className="p-12 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50">
          <Box className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-bold text-slate-700 text-base">Belum ada unit peralatan yang sesuai.</p>
          <p className="text-xs text-slate-500 mt-1">
            Tekan tombol "Tambah Unit Fisik" di atas untuk menambahkan data baru.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayUnits.map(unit => {
            const jenisNama = unit.tipe_peralatan?.jenis_peralatan?.nama || 'Unknown Jenis';
            const tipeNama = unit.tipe_peralatan?.nama || 'Unknown Tipe';
            const sn = unit.serial_number || 'Tanpa S/N';

            return (
              <div
                key={unit.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* TOP ROW: Badge Jenis & Status */}
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <span className="text-xs font-bold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg flex items-center gap-1.5 border border-slate-200/80 max-w-[160px] sm:max-w-none">
                      <Cpu className="w-3.5 h-3.5 text-blue-600 shrink-0" /> <span className="truncate">{jenisNama}</span>
                    </span>
                    <div className="shrink-0">{getStatusBadge(unit.status)}</div>
                  </div>

                  {/* TITLE & S/N, foto unit di kanan */}
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-bold text-slate-900 text-base leading-snug">{tipeNama}</h4>
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 mt-1">
                        <Tag className="w-4 h-4" />
                        <span>S/N: <strong className="font-mono text-slate-800">{sn}</strong></span>
                      </div>
                    </div>
                    {unit.foto_url ? (
                      <img src={cloudinaryThumbUrl(unit.foto_url, 128)} alt={`Foto ${tipeNama}`} loading="lazy" className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-300 shrink-0" title="Foto unit belum ada">
                        <Camera className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  {/* DETAILS LIST */}
                  <div className="mt-4 space-y-1.5 text-xs text-slate-600 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-medium">Kepemilikan:</span>
                      <span className="font-bold text-slate-700">{unit.milik || 'API'}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-medium">No. Sertifikasi:</span>
                      <span className="font-semibold text-slate-700">{unit.no_sertifikasi || '-'}</span>
                    </div>

                    {isXRayJenis(unit.tipe_peralatan?.jenis_peralatan?.nama) && (
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-medium">Kode Sumber:</span>
                        {unit.kode_sumber
                          ? <span className="font-bold font-mono text-emerald-800">{unit.kode_sumber}</span>
                          : <span className="italic text-slate-400">belum diisi</span>}
                      </div>
                    )}

                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-medium">Tahun Instalasi:</span>
                      <span className="font-semibold text-slate-700">{unit.tahun_instalasi || '-'}</span>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-medium">Ampere:</span>
                      <span className="font-semibold text-slate-700">{unit.ampere || '-'}</span>
                    </div>

                    {unit.catatan && (
                      <div className="pt-1.5 mt-1.5 border-t border-slate-200/60 text-slate-500 italic line-clamp-2">
                        "{unit.catatan}"
                      </div>
                    )}
                  </div>

                  {isXRayJenis(unit.tipe_peralatan?.jenis_peralatan?.nama) && (
                    <div className="mt-2 text-xs bg-amber-50/70 p-3 rounded-xl border border-amber-200/70">
                      <p className="font-bold text-amber-900 flex items-center gap-1.5 mb-1.5">
                        <Radiation className="w-3.5 h-3.5" /> S/N Generator
                      </p>
                      {generatorSnOf(unit.id).map(g => (
                        <div key={g.posisi} className="flex justify-between items-center gap-2">
                          <span className="text-slate-500 font-medium">{g.posisi}:</span>
                          {g.sn ? <span className="font-bold font-mono text-slate-800 break-all text-right">{g.sn}</span> : <span className="italic text-slate-400">belum tercatat</span>}
                        </div>
                      ))}
                      <p className="text-[10px] text-slate-400 mt-1.5">Koreksi S/N/foto lewat Edit · penggantian lewat Perbaikan / Kegiatan</p>
                    </div>
                  )}
                </div>

                {/* BOTTOM ACTIONS */}
                <div className="flex items-center justify-end gap-2 mt-5 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => handleOpenEdit(unit)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(unit.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {lightbox && <PhotoLightbox url={lightbox.url} title={lightbox.title} onClose={() => setLightbox(null)} />}
    </div>
  );
};
