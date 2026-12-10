import React, { useState, useRef } from 'react';
import { Clock, Calendar, MapPin, Trash2, Cpu, Plus, Share2, CheckCircle, FileText, AlertCircle, RefreshCw } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { validateKalibrasi } from '../../lib/utils/formValidation';
import { reportMissingFields, reportTimeRangeError, warnTimeRange } from '../../lib/utils/missingFields';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { getValidXRayModels, getValidModels, getGeneralLokasiOptions, getIntersectedLocations, getLokasi2Options } from '../../lib/utils/locationRules';
import { generateWA_Kalibrasi, formatKalibrasiEntryKegiatanDanCatatan } from '../../lib/utils/waGenerator';
import { shareReportWithMedia } from '../../lib/services/shareService';
import { prefetchVideosForWhatsApp } from '../../lib/services/whatsappVideoService';
import { processPhotosToCollage, compressImageFile } from '../../lib/utils/canvasUtils';
import { saveOperationalLog, resolveLogShift } from '../../lib/services/operationalReportService';
import { uploadPhotoToCloudinary } from '../../lib/services/cloudinaryService';
import { KalibrasiParameterFields } from './kalibrasi/KalibrasiParameterFields';
import { formatLokasi, normalizeLokasi } from '../../lib/utils/lokasiFormat';
import { KalibrasiAttachment } from './kalibrasi/KalibrasiAttachment';
import { kalibrasiAttachmentSlots, emptyKalibrasiAttachment, KALIBRASI_PARAM_ORDER } from '../../lib/utils/kalibrasiAttachments';
import type { KalibrasiAttachmentSlot, KalibrasiAttachmentState } from '../../lib/utils/kalibrasiAttachments';
import { usePreventiveStore } from '../../store/usePreventiveStore';
import { sayPet } from '../../store/useAppStore';
import { sendKalibrasiPhotosToPreventive } from '../../lib/services/kalibrasiPreventiveSync';

export const TabKalibrasi: React.FC = () => {
  const { isCopied, setIsCopied } = useAppStore();
  const { jenisPeralatanData } = useMasterDataStore();
  const [showErrors, setShowErrors] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  // Daftar aset Preventive dipakai untuk pratinjau & pengiriman foto kalibrasi ke Preventive Monthly.
  React.useEffect(() => {
    if (usePreventiveStore.getState().loadState === 'idle') void usePreventiveStore.getState().refresh();
  }, []);
  
  const kalibrasiEquipments = jenisPeralatanData && jenisPeralatanData.length > 0
    ? jenisPeralatanData
        .filter((j: any) => j.tampil_di_kalibrasi)
        .map((j: any) => j.nama)
    : ['X-Ray', 'WTMD', 'HHMD', 'Body Scanner', 'ETD', 'Access Control', 'Extension Conveyor'];

  // === STATE UNTUK TAB 5: KALIBRASI (MULTI LOKASI) ===
  const createEmptyKalibrasiEntry = () => ({
    id: Date.now() + Math.random(),
    peralatan: [] as string[], 
    xrayModel: 'Semua X-Ray', 
    wtmdModel: 'Semua WTMD',
    hhmdModel: 'Semua HHMD',
    bsModel: 'Semua Body Scanner',
    etdModel: 'Semua ETD',
    ecGearbox: 'Normal',
    ecTension: 'Normal',
    ecBelt: 'Normal',
    lokasi1: '', lokasi2: '',
    acLokasi: [] as string[],
    acEmlock: 'Berfungsi', acIntercom: 'Berfungsi', acFingerprint: 'Berfungsi', acCctv: 'Berfungsi', acPengontrolan: 'Berfungsi', acRecordCctv: '+- 1 bulan',
    xrayKvV: '', xrayKvH: '', xrayMaV: '', xrayMaH: '', xrayOnV: '', xrayOnH: '', xrayArchive: '+- 1 bulan',
    wtmdZ1: '', wtmdZ2: '', wtmdZ3: '', wtmdZ4: '', wtmdLc: '', wtmdLs: '', wtmdUc: '', wtmdSe: '', wtmdDs: '',
    bsSuspect: 'Normal', bsMonitor: 'Normal', bsScanning: 'Normal', bsCalibration: 'Normal',
    etdTnt: 'Alarm', etdPetn: 'Alarm', etdRdx: 'Alarm',
  });

  const [kalibrasiGlobal, setKalibrasiGlobal] = useState({
    tanggal: (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })(),
    waktuMulai: '',
    waktuSelesai: ''
  });
  const [kalibrasiEntries, setKalibrasiEntries] = useState([createEmptyKalibrasiEntry()]);

  // === STATE LAMPIRAN FOTO: satu kolase per peralatan (Access Control: per lokasi), kunci = slot.key ===
  const [attachments, setAttachments] = useState<Record<string, KalibrasiAttachmentState>>({});
  const attachmentsRef = React.useRef(attachments);
  attachmentsRef.current = attachments;

  const revokePhotos = (photos: any[]) => {
    photos.forEach((p: any) => {
      if (p.preview && p.preview.startsWith('blob:')) URL.revokeObjectURL(p.preview);
    });
  };

  React.useEffect(() => {
    return () => {
      Object.values(attachmentsRef.current).forEach(a => revokePhotos(a.photos));
    };
  }, []);

  // Lampiran yang peralatan / lokasi Access Control-nya tidak dipilih lagi (atau entrinya dihapus) dibuang.
  React.useEffect(() => {
    const validKeys = new Set(kalibrasiEntries.flatMap(entry => kalibrasiAttachmentSlots(entry).map(slot => slot.key)));
    const stale = Object.keys(attachmentsRef.current).filter(key => !validKeys.has(key));
    if (stale.length === 0) return;
    setAttachments(prev => {
      const next = { ...prev };
      stale.forEach(key => {
        if (next[key]) revokePhotos(next[key].photos);
        delete next[key];
      });
      return next;
    });
  }, [kalibrasiEntries]);

  const handleKalibrasiGlobalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (name === 'waktuMulai' && value) {
      if (kalibrasiGlobal.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Mulai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuSelesai' && value) {
      if (kalibrasiGlobal.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Selesai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuMulai' || name === 'waktuSelesai') {
      warnTimeRange(
        name === 'waktuMulai' ? value : kalibrasiGlobal.waktuMulai,
        name === 'waktuSelesai' ? value : kalibrasiGlobal.waktuSelesai,
        'pukul'
      );
    }
    if (name === 'tanggal' && value) {
      let resetWaktuMulai = false;
      let resetWaktuSelesai = false;
      if (value === todayStr) {
        if (kalibrasiGlobal.waktuMulai && kalibrasiGlobal.waktuMulai > currentTimeStr) resetWaktuMulai = true;
        if (kalibrasiGlobal.waktuSelesai && kalibrasiGlobal.waktuSelesai > currentTimeStr) resetWaktuSelesai = true;
        if (resetWaktuMulai || resetWaktuSelesai) {
          alert(`Pukul direset karena melebihi waktu saat ini (${currentTimeStr})`);
          setKalibrasiGlobal(prev => ({
            ...prev,
            tanggal: value,
            ...(resetWaktuMulai ? { waktuMulai: '' } : {}),
            ...(resetWaktuSelesai ? { waktuSelesai: '' } : {})
          }));
          return;
        }
      }
    }
    setKalibrasiGlobal(prev => ({ ...prev, [name]: value }));
  };

  const handleKalibrasiEntryChange = (index: number, e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setKalibrasiEntries(prev => {
      const newEntries = [...prev];
      const updated = { ...newEntries[index], [name]: value };
      if (name === 'lokasi1') {
        updated.lokasi2 = ''; 
      }

      const l1 = updated.lokasi1;
      const l2 = name === 'lokasi1' ? '' : (name === 'lokasi2' ? value : updated.lokasi2);

      if (l1) {
        if (updated.peralatan.includes('X-Ray')) {
          const valid = getValidXRayModels(l1, l2).filter(m => !m.startsWith('Semua '));
          if (valid.length === 1) updated.xrayModel = valid[0];
          else if (!valid.includes(updated.xrayModel)) updated.xrayModel = 'Semua X-Ray';
        }
        if (updated.peralatan.includes('WTMD')) {
          const valid = getValidModels(l1, 'WTMD', l2).filter(m => !m.startsWith('Semua '));
          if (valid.length === 1) updated.wtmdModel = valid[0];
          else if (!valid.includes(updated.wtmdModel)) updated.wtmdModel = 'Semua WTMD';
        }
        if (updated.peralatan.includes('HHMD')) {
          const valid = getValidModels(l1, 'HHMD', l2).filter(m => !m.startsWith('Semua '));
          if (valid.length === 1) updated.hhmdModel = valid[0];
          else if (!valid.includes(updated.hhmdModel)) updated.hhmdModel = 'Semua HHMD';
        }
        if (updated.peralatan.includes('Body Scanner')) {
          const valid = getValidModels(l1, 'Body Scanner', l2).filter(m => !m.startsWith('Semua '));
          if (valid.length === 1) updated.bsModel = valid[0];
          else if (!valid.includes(updated.bsModel)) updated.bsModel = 'Semua Body Scanner';
        }
        if (updated.peralatan.includes('ETD')) {
          const valid = getValidModels(l1, 'ETD', l2).filter(m => !m.startsWith('Semua '));
          if (valid.length === 1) updated.etdModel = valid[0];
          else if (!valid.includes(updated.etdModel)) updated.etdModel = 'Semua ETD';
        }
      }

      newEntries[index] = updated;
      return newEntries;
    });
  };

  const handleKalibrasiEquipToggle = (index: number, equip: string) => {
    setKalibrasiEntries(prev => {
      const newEntries = [...prev];
      const current = newEntries[index].peralatan;
      let newPeralatan = [...current];
      
      if (newPeralatan.includes(equip)) {
        newPeralatan = newPeralatan.filter(e => e !== equip);
      } else {
        if (equip === 'Access Control') {
          newPeralatan = ['Access Control'];
        } else if (!newPeralatan.includes('Access Control')) {
          newPeralatan.push(equip);
        }
      }
      
      newEntries[index] = { 
        ...newEntries[index], 
        peralatan: newPeralatan,
        lokasi1: '', 
        lokasi2: '',
        acLokasi: []
      };
      return newEntries;
    });
  };

  const handleKalibrasiAcLokasiToggle = (index: number, loc: string) => {
    setKalibrasiEntries(prev => {
      const newEntries = [...prev];
      const current = newEntries[index].acLokasi || [];
      const newAcLokasi = current.includes(loc)
        ? current.filter(l => l !== loc)
        : [...current, loc];
      newEntries[index] = { ...newEntries[index], acLokasi: newAcLokasi };
      return newEntries;
    });
  };

  const addKalibrasiEntry = () => {
    setKalibrasiEntries(prev => [...prev, createEmptyKalibrasiEntry()]);
  };

  const removeKalibrasiEntry = (index: number) => {
    if (kalibrasiEntries.length <= 1) return;
    setKalibrasiEntries(prev => {
      const newEntries = [...prev];
      newEntries.splice(index, 1);
      return newEntries;
    });
  };

  // === PHOTO HANDLERS (per lampiran) ===
  const updateAttachment = (key: string, fn: (a: KalibrasiAttachmentState) => KalibrasiAttachmentState) => {
    setAttachments(prev => ({ ...prev, [key]: fn(prev[key] ?? emptyKalibrasiAttachment()) }));
  };

  const handleAttachmentUpload = async (key: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const compressedResults = await Promise.all(files.map(f => compressImageFile(f)));
      prefetchVideosForWhatsApp(compressedResults.map(res => res.file), 'Kalibrasi');
      const newPhotos = compressedResults.map(res => ({
        id: Date.now() + Math.random(),
        file: res.file,
        preview: res.preview,
        zoom: 1
      }));
      updateAttachment(key, a => ({ ...a, photos: [...a.photos, ...newPhotos] }));
    }
  };

  const removeAttachmentPhoto = (key: string, photoIndex: number) => {
    updateAttachment(key, a => {
      const newPhotos = [...a.photos];
      if (newPhotos[photoIndex]) URL.revokeObjectURL(newPhotos[photoIndex].preview);
      newPhotos.splice(photoIndex, 1);
      return { ...a, photos: newPhotos };
    });
  };

  const updateAttachmentZoom = (key: string, photoIndex: number, delta: number) => {
    updateAttachment(key, a => {
      const newPhotos = [...a.photos];
      const currentZoom = newPhotos[photoIndex].zoom || 1;
      newPhotos[photoIndex] = { ...newPhotos[photoIndex], zoom: Math.max(0.5, Math.min(3, currentZoom + delta)) };
      return { ...a, photos: newPhotos };
    });
  };

  const handleAttachmentDrop = (e: React.DragEvent, key: string, targetIndex: number) => {
    e.preventDefault();
    const sourceIndexStr = e.dataTransfer.getData('text/plain');
    if (!sourceIndexStr) return;
    const sourceIndex = parseInt(sourceIndexStr, 10);
    if (sourceIndex === targetIndex || isNaN(sourceIndex)) return;
    updateAttachment(key, a => {
      const newPhotos = [...a.photos];
      const [movedPhoto] = newPhotos.splice(sourceIndex, 1);
      newPhotos.splice(targetIndex, 0, movedPhoto);
      return { ...a, photos: newPhotos };
    });
  };

  const renderAttachment = (entry: any, slot: KalibrasiAttachmentSlot) => (
    <KalibrasiAttachment
      key={slot.key}
      entry={entry}
      slot={slot}
      state={attachments[slot.key]}
      onUpload={(e) => handleAttachmentUpload(slot.key, e)}
      onRemove={(pIndex) => removeAttachmentPhoto(slot.key, pIndex)}
      onZoom={(pIndex, delta) => updateAttachmentZoom(slot.key, pIndex, delta)}
      onDrop={(e, targetIndex) => handleAttachmentDrop(e, slot.key, targetIndex)}
      onEdit={(pIndex, updatedPhoto) => updateAttachment(slot.key, a => {
        const newPhotos = [...a.photos];
        newPhotos[pIndex] = updatedPhoto;
        return { ...a, photos: newPhotos };
      })}
      onCollageChange={(file, annotation) => {
        // Kolase dibuat ulang setelah lampiran dibuang saat peralatan dilepas; jangan hidupkan lagi lampiran itu.
        setAttachments(prev => (prev[slot.key] ? { ...prev, [slot.key]: { ...prev[slot.key], autoCollageFile: file, collageAnnotation: annotation } } : prev));
      }}
    />
  );

  /** Lampiran untuk satu blok parameter: satu per peralatan, Access Control satu per lokasi yang dicentang. */
  const renderAttachmentsFor = (entry: any, jenis: string) => {
    const slots = kalibrasiAttachmentSlots(entry).filter(slot => slot.jenis === jenis);
    if (jenis === 'Access Control' && slots.length === 0) {
      return <p className="text-xs text-slate-500">Centang lokasi Access Control untuk menambah lampiran foto per lokasi.</p>;
    }
    return slots.map(slot => renderAttachment(entry, slot));
  };

  const handleKalibrasiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    const unlock = () => {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    };

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (kalibrasiGlobal.tanggal === todayStr && kalibrasiGlobal.waktuSelesai && kalibrasiGlobal.waktuSelesai > currentTimeStr) {
      alert(`Pukul Selesai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
      unlock();
      return;
    }

    const missing = validateKalibrasi(kalibrasiGlobal, kalibrasiEntries);
    if (missing.length > 0) {
      setShowErrors(true);
      reportMissingFields(missing);
      unlock();
      return;
    }

    if (reportTimeRangeError(kalibrasiGlobal.waktuMulai, kalibrasiGlobal.waktuSelesai, 'pukul')) {
      unlock();
      return;
    }
    
    // Satu kiriman WA per lampiran (kolase, atau satu foto, ditambah video), urut per lokasi lalu per blok parameter.
    const prepared: Array<{ entry: any; slot: KalibrasiAttachmentSlot; files: File[] }> = [];
    for (const entry of kalibrasiEntries) {
      for (const slot of kalibrasiAttachmentSlots(entry)) {
        const att = attachments[slot.key];
        if (!att || att.photos.length === 0) continue;
        const imagePhotos = att.photos.filter((p: any) => !p.file?.type?.startsWith('video/'));
        const videoFiles = att.photos.filter((p: any) => p.file?.type?.startsWith('video/')).map((p: any) => p.file);
        const files: File[] = [];
        if (imagePhotos.length > 1) {
          if (att.autoCollageFile) {
            files.push(att.autoCollageFile);
          } else {
            const collageResult = await processPhotosToCollage(imagePhotos, att.collageAnnotation);
            if (collageResult && collageResult.file) files.push(collageResult.file);
          }
        } else if (imagePhotos.length === 1 && imagePhotos[0]?.file) {
          files.push(imagePhotos[0].file);
        }
        files.push(...videoFiles);
        if (files.length > 0) prepared.push({ entry, slot, files });
      }
    }
    const shareGroups: File[][] = prepared.map(p => p.files);
    const imagesOf = (files: File[]) => files.filter(f => !f.type.startsWith('video/'));

    // Jalankan upload foto & simpan ke Supabase di background secara non-blocking
    // agar User Gesture browser tidak kedaluwarsa sehingga WhatsApp langsung terbuka dengan media
    (async () => {
      // URL foto per entri: log tiap lokasi hanya memuat foto lampiran lokasi itu.
      const urlsByEntry = new Map<unknown, string[]>();
      for (const p of prepared) {
        for (const file of imagesOf(p.files)) {
          try {
            const res = await uploadPhotoToCloudinary(file, undefined, { category: 'Kalibrasi' });
            if (res && res.status === 'success' && res.url) {
              urlsByEntry.set(p.entry.id, [...(urlsByEntry.get(p.entry.id) ?? []), res.url]);
            } else if (res && res.status === 'error') {
              console.error("Upload foto kalibrasi gagal:", res.message);
            }
          } catch (e) {
            console.error("Gagal upload foto kalibrasi:", e);
          }
        }
      }

      try {
        const waktuRange = `${kalibrasiGlobal.waktuMulai || ''} - ${kalibrasiGlobal.waktuSelesai || ''}`;
        const { tanggal: logTanggal, shift: logShift } = resolveLogShift(kalibrasiGlobal.tanggal, waktuRange);

        for (const entry of kalibrasiEntries) {
          if (entry.peralatan.length === 0) continue;
          const alatStr = entry.peralatan.join(', ');
          const locStr = entry.peralatan.includes('Access Control')
            ? (normalizeLokasi(entry.acLokasi?.join(', ')) || 'Access Control')
            : formatLokasi(entry.lokasi1, entry.lokasi2);

          const { fullText } = formatKalibrasiEntryKegiatanDanCatatan(entry);

          await saveOperationalLog({
            tanggal: logTanggal,
            shift: logShift,
            jenis: 'Kalibrasi',
            waktu: waktuRange,
            lokasi: locStr || 'Terminal 2',
            peralatan: alatStr,
            kategori_maintenance: 'PREVENTIVE',
            uraian: fullText,
            tindak_lanjut: 'Peralatan telah dikalibrasi & normal operasi',
            status: 'Normal Operasi',
            teknisi: '-',
            foto_urls: urlsByEntry.get(entry.id) ?? []
          });
        }
      } catch (err) {
        console.error("Gagal menyimpan log kalibrasi ke Supabase:", err);
      }

      // Foto tiap lampiran -> foto Preventive MONTHLY hanya untuk aset peralatan (dan lokasi Access Control) lampiran itu.
      try {
        const res = await sendKalibrasiPhotosToPreventive({
          jobs: prepared.map(p => ({ entry: p.entry, slot: p.slot, files: imagesOf(p.files) })),
          penempatan: useMasterDataStore.getState().penempatanData || [],
          tanggal: kalibrasiGlobal.tanggal,
          jam: kalibrasiGlobal.waktuSelesai || kalibrasiGlobal.waktuMulai,
        });
        if (res.skipped) {
          if (res.assets.length > 0 || res.unmatched.length > 0) sayPet(`Foto kalibrasi tidak dikirim ke Preventive: ${res.skipped}`, 'warning');
        } else if (res.failed > 0) {
          sayPet(`Preventive Monthly: ${res.saved} foto tersimpan, ${res.failed} gagal. Ulangi dari tab Preventive (tombol Retry).`, 'error');
        } else {
          sayPet(`Foto kalibrasi tersimpan di Preventive Monthly untuk ${res.assets.length} aset.`, 'success');
        }
      } catch (err) {
        console.error('Gagal mengirim foto kalibrasi ke Preventive:', err);
        sayPet('Foto kalibrasi gagal dikirim ke Preventive.', 'error');
      }
    })();

    const message = generateWA_Kalibrasi(kalibrasiGlobal, kalibrasiEntries);

    try {
      await shareReportWithMedia(message, shareGroups, () => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 3000);
      }, 'kalibrasi');
    } finally {
      setTimeout(unlock, 2500);
    }
  };

  return (
    <form onSubmit={handleKalibrasiSubmit} noValidate className="p-4 sm:p-8 space-y-8 bg-slate-50/50">
      
      {/* GLOBAL KALIBRASI SETTINGS */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2 border-b pb-4">
          <Clock className="w-5 h-5 text-blue-600" /> Waktu Pelaksanaan Kalibrasi
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input type="date" name="tanggal" required value={kalibrasiGlobal.tanggal} onChange={handleKalibrasiGlobalChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                showErrors && !kalibrasiGlobal.tanggal ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
              }`} />
            </div>
            {showErrors && !kalibrasiGlobal.tanggal && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Tanggal wajib diisi!
              </p>
            )}
          </div>
          <div className="col-span-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Mulai</label>
            <div className="relative">
              <Clock className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input 
                type="time" 
                name="waktuMulai" 
                required 
                max={kalibrasiGlobal.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined}
                value={kalibrasiGlobal.waktuMulai} 
                onChange={handleKalibrasiGlobalChange} 
                className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                  showErrors && !kalibrasiGlobal.waktuMulai ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                }`} 
              />
            </div>
            {showErrors && !kalibrasiGlobal.waktuMulai && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Wajib diisi!
              </p>
            )}
          </div>
          <div className="col-span-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Selesai</label>
            <div className="relative">
              <Clock className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input 
                type="time" 
                name="waktuSelesai" 
                required 
                max={kalibrasiGlobal.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined} 
                value={kalibrasiGlobal.waktuSelesai} 
                onChange={handleKalibrasiGlobalChange} 
                className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                  showErrors && !kalibrasiGlobal.waktuSelesai ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                }`} 
              />
            </div>
            {showErrors && !kalibrasiGlobal.waktuSelesai && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Wajib diisi!
              </p>
            )}
          </div>
        </div>
      </div>

      {/* DYNAMIC ENTRIES LOOP */}
      <div className="space-y-6">
        {kalibrasiEntries.map((entry, index) => {
          const modelsObj = {
            'X-Ray': entry.xrayModel,
            'WTMD': entry.wtmdModel,
            'HHMD': entry.hhmdModel,
            'Body Scanner': entry.bsModel,
            'ETD': entry.etdModel,
          };
          const kalibrasiLok1Opts = entry.peralatan.length > 0 
            ? getIntersectedLocations(entry.peralatan, modelsObj) 
            : [];

          return (
            <div key={entry.id} className="bg-white border-2 border-blue-100 rounded-2xl p-5 sm:p-6 space-y-6 shadow-sm relative">
              <div className="flex justify-between items-center border-b border-blue-100 pb-3">
                <h3 className="font-extrabold text-lg text-blue-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-blue-500" /> Lokasi Kalibrasi #{index + 1}
                </h3>
                {kalibrasiEntries.length > 1 && (
                  <button 
                    type="button" 
                    onClick={() => removeKalibrasiEntry(index)} 
                    className="flex items-center gap-1 text-xs font-bold text-red-500 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" /> Hapus
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2" data-field={`kal-${index}-peralatan`}>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    <Cpu className="w-4 h-4 inline-block text-blue-500 mr-1" /> Peralatan <span className="text-xs text-slate-400 font-normal">(Pilih 1 atau lebih)</span>
                  </label>
                  
                  {kalibrasiEquipments && kalibrasiEquipments.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {kalibrasiEquipments.map(equip => {
                      const isACChecked = entry.peralatan.includes('Access Control');
                      const isChecked = entry.peralatan.includes(equip);
                      const isDisabled = isACChecked && equip !== 'Access Control';
                      
                      return (
                        <label 
                          key={equip} 
                          className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                            isChecked ? 'bg-blue-50 border-blue-500 shadow-sm font-semibold' : 
                            isDisabled ? 'bg-slate-100 border-slate-200 opacity-50 cursor-not-allowed' : 
                            showErrors && entry.peralatan.length === 0 ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' :
                            'bg-slate-50 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <input 
                            type="checkbox" 
                            checked={isChecked}
                            disabled={isDisabled}
                            onChange={() => handleKalibrasiEquipToggle(index, equip)}
                            className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500 disabled:cursor-not-allowed"
                          />
                          <span className={`ml-2 text-sm ${isDisabled ? 'text-slate-400' : 'text-slate-700'}`}>{equip}</span>
                        </label>
                      );
                    })}
                    </div>
                  ) : (
                    <div className="p-4 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded-lg text-sm">
                      <p className="font-semibold mb-1">Peralatan Belum Dikonfigurasi!</p>
                      <p>Silakan menuju <b>Tab Data</b> {'>'} <b>Config Peralatan Kalibrasi</b> untuk memilih jenis peralatan yang akan ditampilkan di sini.</p>
                    </div>
                  )}
                  {showErrors && entry.peralatan.length === 0 && (
                    <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3.5 h-3.5" /> Pilih minimal 1 peralatan!
                    </p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-2">Lokasi{entry.peralatan.includes('Access Control') && <span className="text-xs text-slate-400 font-normal"> (Pilih 1 atau lebih)</span>}</label>
                  {entry.peralatan.includes('Access Control') ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" data-field={`kal-${index}-lokasi`}>
                        {(() => {
                          const acOpts = getGeneralLokasiOptions('Access Control');
                          if (acOpts.length === 0) {
                            return (
                              <div className="col-span-full p-3 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded-lg text-sm">
                                <p className="font-semibold">Lokasi Access Control belum tersedia.</p>
                                <p>Pastikan data penempatan peralatan Access Control sudah diisi di database.</p>
                              </div>
                            );
                          }
                          return acOpts.map((loc: string) => {
                            const isChecked = (entry.acLokasi || []).includes(loc);
                            return (
                              <label
                                key={loc}
                                className={`flex items-center p-2.5 border rounded-lg cursor-pointer transition-colors ${
                                  isChecked ? 'bg-blue-50 border-blue-500 shadow-sm font-semibold' : 
                                  showErrors && (entry.acLokasi || []).length === 0 ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' :
                                  'bg-slate-50 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => handleKalibrasiAcLokasiToggle(index, loc)}
                                  className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                                />
                                <span className="ml-2 text-sm text-slate-700">{loc}</span>
                              </label>
                            );
                          });
                        })()}
                      </div>
                      {showErrors && (entry.acLokasi || []).length === 0 && (
                        <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Pilih minimal 1 lokasi Access Control!
                        </p>
                      )}
                    </>
                  ) : (
                  <div className="flex flex-col gap-1">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <MapPin className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                        <select
                          name="lokasi1"
                          data-field={`kal-${index}-lokasi`}
                          required
                          value={entry.lokasi1}
                          onChange={(e) => handleKalibrasiEntryChange(index, e)}
                          disabled={kalibrasiLok1Opts.length === 0}
                          className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none disabled:bg-slate-200 disabled:opacity-70 disabled:cursor-not-allowed ${
                            showErrors && !entry.lokasi1 ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                          }`}
                        >
                          <option value="">- Pilih Lokasi -</option>
                          {kalibrasiLok1Opts.map((opt: string) => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                      </div>
                      <div className="w-1/3">
                        {(() => {
                          const options = getLokasi2Options(entry.lokasi1, entry.peralatan);
                          const isDisabled = options.length === 0 || (options.length === 1 && options[0] === '-');
                          return (
                            <select name="lokasi2" value={entry.lokasi2} onChange={(e) => handleKalibrasiEntryChange(index, e)} disabled={isDisabled} className={`w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none ${isDisabled ? 'opacity-50 cursor-not-allowed bg-slate-200' : ''}`}>
                              <option value="">- No -</option>
                              {options.map((opt: string) => <option key={opt} value={opt}>{opt}</option>)}
                            </select>
                          );
                        })()}
                      </div>
                    </div>
                    {showErrors && !entry.lokasi1 && (
                      <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                        <AlertCircle className="w-3.5 h-3.5" /> Lokasi wajib dipilih!
                      </p>
                    )}
                  </div>
                  )}
                </div>
              </div>

              <KalibrasiParameterFields
                entry={entry}
                index={index}
                showErrors={showErrors}
                handleKalibrasiEntryChange={handleKalibrasiEntryChange}
                renderAttachment={(jenis) => renderAttachmentsFor(entry, jenis)}
              />

              {/* Peralatan tanpa blok parameter tetap mendapat lampiran foto sendiri. */}
              {entry.peralatan
                .filter((jenis: string) => !(KALIBRASI_PARAM_ORDER as readonly string[]).includes(jenis))
                .map((jenis: string) => (
                  <div key={jenis}>{renderAttachmentsFor(entry, jenis)}</div>
                ))}

            </div>
          );
        })}
      </div>

      <button 
        type="button" 
        onClick={addKalibrasiEntry} 
        className="w-full p-6 border-2 border-dashed border-blue-300 rounded-xl bg-blue-50 hover:bg-blue-100 transition-colors group flex flex-col items-center justify-center gap-2 text-center mt-6"
      >
        <div className="w-12 h-12 rounded-full bg-blue-100 group-hover:scale-110 transition-transform flex items-center justify-center text-blue-600 shadow-sm">
          <Plus className="w-6 h-6" />
        </div>
        <span className="text-sm font-bold text-blue-700 block">Tambah Lokasi Kalibrasi Berikutnya</span>
        <span className="text-xs text-blue-500 block">Klik untuk menambahkan formulir kalibrasi peralatan di lokasi lain</span>
      </button>

      <div className="flex flex-col sm:flex-row gap-4 mt-8">
        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all duration-300 transform ${
            isSubmitting
              ? 'bg-emerald-600 opacity-70 cursor-not-allowed text-white'
              : isCopied
              ? 'bg-emerald-500 hover:bg-emerald-600 text-white scale-[1.02]'
              : 'bg-[#25D366] hover:bg-[#20b858] hover:-translate-y-0.5 text-white'
          }`}
        >
          {isSubmitting ? (
            <>
              <RefreshCw className="w-6 h-6 animate-spin" /> Memproses Share...
            </>
          ) : isCopied ? (
            <>
              <CheckCircle className="w-6 h-6 animate-pulse" /> Berhasil Disalin / Dibagikan!
            </>
          ) : (
            <>
              <Share2 className="w-6 h-6" /> Share Kalibrasi ke WA
            </>
          )}
        </button>
      </div>

      <div className="mt-8 border-t border-slate-200 pt-8">
        <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" /> Preview Laporan Kalibrasi (Real-time)
        </h3>
        <div className="bg-[#e5ddd5] p-4 sm:p-6 rounded-xl border border-slate-200 shadow-inner overflow-hidden relative">
          <div className="bg-white p-4 rounded-lg shadow-sm text-sm text-slate-800 font-mono whitespace-pre-wrap break-words inline-block min-w-full lg:min-w-[80%]">
            {generateWA_Kalibrasi(kalibrasiGlobal, kalibrasiEntries)}
          </div>
        </div>
      </div>
    </form>
  );
};
