import React, { useState, useRef } from 'react';
import { Calendar, AlertCircle, Share2, CheckCircle, FileText, User, RefreshCw, Camera } from 'lucide-react';
import { MonitorSearchIcon } from '../shared/MonitorSearchIcon';
import { sayPet, useAppStore } from '../../store/useAppStore';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { PhotoUploader, Photo } from '../shared/PhotoUploader';
import type { PhotoAnnotation } from '../shared/PhotoUploader';
import { getStoringValidLocations, getGeneralLokasiOptions, getAcNomorOptions, checkNeedsStoringSupervisorAvsec, getStoringSupervisorLocations } from '../../lib/utils/locationRules';
import { generateWA_Storing } from '../../lib/utils/waGenerator';
import { shareReportWithMedia } from '../../lib/services/shareService';
import { prefetchVideosForWhatsApp } from '../../lib/services/whatsappVideoService';
import { saveStoringToChecklistSync } from '../../lib/services/checklistSyncService';
import { processPhotosToCollage, compressImageFile } from '../../lib/utils/canvasUtils';
import { LiveCollagePreview } from '../shared/LiveCollagePreview';
import { uploadPhotoToCloudinary } from '../../lib/services/cloudinaryService';
import { saveOperationalLog, resolveLogShift, getOperationalShiftAndDate } from '../../lib/services/operationalReportService';
import { formatLokasi, normalizeLokasi } from '../../lib/utils/lokasiFormat';
import { validateStoring } from '../../lib/utils/formValidation';
import { reportMissingFields, reportTimeRangeError, warnTimeRange } from '../../lib/utils/missingFields';
import { FieldError, FIELD_ERROR_CLASS } from '../shared/FieldError';
import { StoringPreventivePreview } from './storing/StoringPreventivePreview';
import { usePreventiveStore } from '../../store/usePreventiveStore';
import { sendStoringPhotoToPreventive } from '../../lib/services/storingPreventiveSync';
import { breakdownLiftLocations } from '../../lib/utils/storingPreventiveAssets';
import { combineStoringMessages, isCloudinaryImageUrl, storingCopyMessage } from '../../lib/utils/storingPreventiveCopy';
import type { StoringMessage } from '../../lib/utils/storingPreventiveCopy';
import { assetPlaceLabel } from '../../lib/utils/kalibrasiPreventiveMatch';
import { createLimiter } from '../../lib/utils/preventiveImage';
import { nextStoringPeralatan, removedEquipWithMedia, confirmRemoveMessage, keepEquipEntries, equipWithMedia } from '../../lib/utils/storingPhotos';

/** Lampiran satu peralatan: foto/video, kolase hasil LiveCollagePreview, dan teks kolasenya. */
interface EquipMedia {
  photos: Photo[];
  collage: File | null;
  annotation: PhotoAnnotation | undefined;
}
const EMPTY_MEDIA: EquipMedia = { photos: [], collage: null, annotation: undefined };
const revokePhotos = (list: readonly Photo[]) => {
  list.forEach((p) => {
    if (p.preview && p.preview.startsWith('blob:')) URL.revokeObjectURL(p.preview);
  });
};

export const TabStoring: React.FC = () => {
  const { isCopied, setIsCopied } = useAppStore();
  const { jenisPeralatanData, penempatanData, storingLocAc, storingLocDefault } = useMasterDataStore();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const isSubmittingRef = useRef(false);

  const storingEquipments = Array.from(new Set(jenisPeralatanData.map(j => j.nama)));

  const [storingData, setStoringData] = useState({
    tanggal: getOperationalShiftAndDate().date,
    waktuMulai: '',
    waktuSelesai: '',
    peralatan: [] as string[],
    lokasi: '',
    acLokasi: [] as string[],
    acNomor: {} as Record<string, string>,
    nomor: '',
    hasil: 'Normal Operasi',
    supervisorAvsec: '',
    supervisorAvsecMap: {} as Record<string, string>
  });

  // Lampiran per peralatan yang dicentang (kunci = nama peralatan).
  const [mediaByEquip, setMediaByEquip] = useState<Record<string, EquipMedia>>({});
  const photosByEquip = React.useMemo(
    () => Object.fromEntries(Object.entries(mediaByEquip).map(([k, m]) => [k, m.photos])) as Record<string, Photo[]>,
    [mediaByEquip],
  );
  const updateMedia = (equip: string, fn: (m: EquipMedia) => EquipMedia) => {
    setMediaByEquip((prev) => ({ ...prev, [equip]: fn(prev[equip] ?? EMPTY_MEDIA) }));
  };
  const updatePhotos = (equip: string, fn: (photos: Photo[]) => Photo[]) => {
    updateMedia(equip, (m) => ({ ...m, photos: fn(m.photos) }));
  };

  // Daftar aset & group Preventive dipakai untuk pratinjau, tombol "Pilih semua", dan pengiriman foto ke aset Preventive Daily.
  React.useEffect(() => {
    if (usePreventiveStore.getState().loadState === 'idle') void usePreventiveStore.getState().refresh();
  }, []);
  const preventiveAssets = usePreventiveStore((s) => s.assets);
  const preventiveGroups = usePreventiveStore((s) => s.groups);
  const isAccessControl = storingData.peralatan.includes('Access Control');
  const breakdownLift = React.useMemo(
    () => (isAccessControl && penempatanData ? breakdownLiftLocations(getGeneralLokasiOptions('Access Control'), preventiveAssets, preventiveGroups) : []),
    [isAccessControl, penempatanData, preventiveAssets, preventiveGroups],
  );
  const selectBreakdownLift = () => {
    // Tempat Breakdown & Lift tidak punya pilihan nomor, jadi acNomor tidak berubah.
    setStoringData(prev => ({ ...prev, acLokasi: [...new Set([...(prev.acLokasi || []), ...breakdownLift])] }));
  };
  // Pratinjau Preventive per peralatan: foto tiap peralatan hanya masuk ke aset jenis itu.
  const preventiveFormByEquip = React.useMemo(
    () => Object.fromEntries(storingData.peralatan.map((equip) => [equip, { peralatan: [equip], acLokasi: storingData.acLokasi, acNomor: storingData.acNomor }])),
    [storingData.peralatan, storingData.acLokasi, storingData.acNomor],
  );
  const hasImagePhotoFor = (equip: string) => (photosByEquip[equip] ?? []).some((p) => !p.file?.type?.startsWith('video/'));

  const mediaRef = React.useRef(mediaByEquip);
  mediaRef.current = mediaByEquip;

  React.useEffect(() => {
    return () => {
      Object.values(mediaRef.current).forEach((m) => revokePhotos(m.photos));
    };
  }, []);

  // === Handlers ===
  const handleStoringChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (name === 'waktuMulai' && value) {
      if (storingData.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Mulai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuSelesai' && value) {
      if (storingData.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Selesai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuMulai' || name === 'waktuSelesai') {
      warnTimeRange(
        name === 'waktuMulai' ? value : storingData.waktuMulai,
        name === 'waktuSelesai' ? value : storingData.waktuSelesai,
        'pukul'
      );
    }
    if (name === 'tanggal' && value) {
      let resetWaktuMulai = false;
      let resetWaktuSelesai = false;
      if (value === todayStr) {
        if (storingData.waktuMulai && storingData.waktuMulai > currentTimeStr) resetWaktuMulai = true;
        if (storingData.waktuSelesai && storingData.waktuSelesai > currentTimeStr) resetWaktuSelesai = true;
        if (resetWaktuMulai || resetWaktuSelesai) {
          alert(`Pukul direset karena melebihi waktu saat ini (${currentTimeStr})`);
          setStoringData(prev => ({
            ...prev,
            tanggal: value,
            ...(resetWaktuMulai ? { waktuMulai: '' } : {}),
            ...(resetWaktuSelesai ? { waktuSelesai: '' } : {})
          }));
          return;
        }
      }
    }
    setStoringData(prev => ({ ...prev, [name]: value }));
  };

  const handleStoringEquipToggle = (equip: string) => {
    const newPeralatan = nextStoringPeralatan(storingData.peralatan, equip);
    // Lampiran peralatan yang centangnya lepas ikut dibuang: minta konfirmasi bila ada isinya.
    const confirmText = confirmRemoveMessage(removedEquipWithMedia(storingData.peralatan, newPeralatan, photosByEquip));
    if (confirmText && !window.confirm(confirmText)) return;
    const dropped = Object.entries(mediaByEquip).filter(([k]) => !newPeralatan.includes(k));
    if (dropped.length > 0) {
      dropped.forEach(([, m]) => revokePhotos(m.photos));
      setMediaByEquip((prev) => keepEquipEntries(prev, newPeralatan));
    }

    setStoringData(prev => {
      const newShowSupervisor = checkNeedsStoringSupervisorAvsec(newPeralatan, [], {});

      // Reset lokasi & nomor jika kombinasi peralatan berubah drastis
      return { 
        ...prev, 
        peralatan: newPeralatan, 
        lokasi: '', 
        acLokasi: [], 
        acNomor: {}, 
        nomor: '',
        supervisorAvsec: newShowSupervisor ? prev.supervisorAvsec : ''
      };
    });
  };

  // === Photo Handlers (per peralatan) ===
  const handlePhotoUpload = async (equip: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const compressedResults = await Promise.all(files.map(f => compressImageFile(f)));
      prefetchVideosForWhatsApp(compressedResults.map(res => res.file), 'Storing');
      const newPhotos = compressedResults.map(res => ({
        id: Date.now() + Math.random(),
        file: res.file,
        preview: res.preview,
        zoom: 1
      }));
      updatePhotos(equip, prev => [...prev, ...newPhotos]);
    }
  };

  const removePhoto = (equip: string, index: number) => {
    updatePhotos(equip, prev => {
      const newPhotos = [...prev];
      URL.revokeObjectURL(newPhotos[index].preview);
      newPhotos.splice(index, 1);
      return newPhotos;
    });
  };

  const updatePhotoZoom = (equip: string, index: number, delta: number) => {
    updatePhotos(equip, prev => {
      const newPhotos = [...prev];
      const currentZoom = newPhotos[index].zoom || 1;
      newPhotos[index] = {
        ...newPhotos[index],
        zoom: Math.max(0.5, Math.min(3, currentZoom + delta))
      };
      return newPhotos;
    });
  };

  const handlePhotoDrop = (equip: string, e: React.DragEvent | any, targetIndex: number) => {
    e.preventDefault();
    const sourceIndexStr = e.dataTransfer?.getData('text/plain');
    if (!sourceIndexStr) return;
    
    const sourceIndex = parseInt(sourceIndexStr, 10);
    if (sourceIndex === targetIndex || isNaN(sourceIndex)) return;
    
    updatePhotos(equip, prev => {
      const newPhotos = [...prev];
      const [movedPhoto] = newPhotos.splice(sourceIndex, 1);
      newPhotos.splice(targetIndex, 0, movedPhoto);
      return newPhotos;
    });
  };

  const handlePhotoEdit = (equip: string, index: number, updatedPhoto: any) => {
    updatePhotos(equip, prev => {
      const newPhotos = [...prev];
      newPhotos[index] = updatedPhoto;
      return newPhotos;
    });
  };

  /** Foto satu peralatan -> setiap aset Preventive Daily yang cocok, mengembalikan ringkasan untuk maskot. */
  const sendToPreventive = async (equip: string, photo: File | null, archiveUrl: Promise<string | null> | undefined): Promise<StoringMessage | null> => {
    if (!photo || !archiveUrl) return null;
    try {
      const res = await sendStoringPhotoToPreventive({
        form: { peralatan: [equip], acLokasi: storingData.acLokasi, acNomor: storingData.acNomor },
        penempatan: useMasterDataStore.getState().penempatanData || [],
        tanggal: storingData.tanggal,
        jam: storingData.waktuSelesai || storingData.waktuMulai,
        photo,
        archiveUrl: archiveUrl.then(url => (isCloudinaryImageUrl(url) ? url : null)),
      });
      if (res.skipped) {
        // Peralatan yang memang tidak punya aset Preventive (mis. ATRS) tidak perlu dikabarkan.
        return !res.plan || res.plan.assets.length > 0 ? { text: `Foto Storing ${equip} tidak dikirim ke Preventive: ${res.skipped}`, tone: 'warning' } : null;
      }
      return storingCopyMessage(equip, { saved: res.saved.length, already: res.already.length, failed: res.failed.map(assetPlaceLabel) });
    } catch (err) {
      console.error(`Gagal mengirim foto Storing ${equip} ke Preventive:`, err);
      return { text: `Foto Storing ${equip} gagal dikirim ke Preventive.`, tone: 'error' };
    }
  };

  // === Submit ===
  const handleStoringSubmit = async (e: React.FormEvent) => {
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
    if (storingData.tanggal === todayStr && storingData.waktuSelesai && storingData.waktuSelesai > currentTimeStr) {
      alert(`Pukul Selesai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
      unlock();
      return;
    }
    
    const missing = validateStoring(
      storingData,
      getStoringSupervisorLocations(storingData.peralatan, storingData.acLokasi, storingData.acNomor)
    );
    if (missing.length > 0) {
      setShowErrors(true);
      reportMissingFields(missing);
      unlock();
      return;
    }

    if (reportTimeRangeError(storingData.waktuMulai, storingData.waktuSelesai, 'pukul')) {
      unlock();
      return;
    }
    
    // Satu grup kiriman per peralatan (urutan centang): kolase/foto tunggal peralatan itu lalu videonya.
    const equipGroups: { equip: string; collage: File | null; files: File[] }[] = [];
    for (const equip of equipWithMedia(storingData.peralatan, photosByEquip)) {
      const media = mediaByEquip[equip] ?? EMPTY_MEDIA;
      const imagePhotos = media.photos.filter(p => !p.file?.type?.startsWith('video/'));
      const videoFiles = media.photos.filter(p => p.file?.type?.startsWith('video/')).map(p => p.file);
      let collage: File | null = null;

      if (imagePhotos.length === 1) {
        collage = imagePhotos[0].file || null;
      } else if (imagePhotos.length > 1) {
        if (media.collage) {
          collage = media.collage;
        } else {
          const collageResult = await processPhotosToCollage(imagePhotos, media.annotation);
          if (collageResult) {
            collage = collageResult.file;
          }
        }
      }
      const files = [...(collage ? [collage] : []), ...videoFiles];
      if (files.length > 0) equipGroups.push({ equip, collage, files });
    }
    const shareGroups = equipGroups.map(g => g.files);
    const finalFilesToShare = shareGroups.flat();

    let markShared = () => {};
    const shared = new Promise<void>(resolve => { markShared = resolve; });

    // Jalankan upload Cloudinary, simpan Supabase, dan sync checklist di background secara non-blocking
    // agar User Gesture browser tidak kedaluwarsa sehingga WhatsApp langsung terbuka dengan media
    (async () => {
      const uploadToArchive = async (file: File): Promise<string | null> => {
        try {
          const res = await uploadPhotoToCloudinary(file, undefined, { category: 'Storing' });
          if (res && res.status === 'success' && res.url) return res.url;
          if (res && res.status === 'error') {
            console.error("Upload Cloudinary gagal:", res.message);
            alert(`⚠️ Foto gagal disimpan ke Cloudinary:\n${res.message}`);
          }
        } catch (e) {
          console.error("Gagal upload foto storing ke Cloudinary:", e);
          alert(`⚠️ Foto gagal disimpan ke Cloudinary:\n${(e as Error).message}`);
        }
        return null;
      };
      // Kolase diunggah lebih dulu dari video: begitu URL-nya ada, server langsung menyalinnya ke aset Preventive.
      const limitArchive = createLimiter(2);
      const archive = new Map<File, Promise<string | null>>();
      for (const file of [...equipGroups.flatMap(g => (g.collage ? [g.collage] : [])), ...finalFilesToShare]) {
        if (!archive.has(file)) archive.set(file, limitArchive(() => uploadToArchive(file)));
      }
      const preventiveJobs = equipGroups.map(g => sendToPreventive(g.equip, g.collage, g.collage ? archive.get(g.collage) : undefined));
      const uploadedPhotoUrls = (await Promise.all(finalFilesToShare.map(file => archive.get(file)))).filter((url): url is string => !!url);

      try {
        const locString = (storingData.acLokasi && storingData.acLokasi.length > 0)
          ? normalizeLokasi(storingData.acLokasi.join(', '))
          : (storingData.lokasi ? formatLokasi(storingData.lokasi, storingData.nomor) : 'Terminal 2');

        const waktuRange = `${storingData.waktuMulai || ''}${storingData.waktuSelesai ? ' - ' + storingData.waktuSelesai : ''}`;
        const { tanggal: logTanggal, shift: logShift } = resolveLogShift(storingData.tanggal, waktuRange);

        await saveOperationalLog({
          tanggal: logTanggal,
          shift: logShift,
          jenis: 'Storing',
          waktu: waktuRange,
          lokasi: locString,
          peralatan: storingData.peralatan.join(', ') || 'All Faskampen',
          kategori_maintenance: 'STORING',
          uraian: `Storing Peralatan: ${storingData.peralatan.join(', ')}`,
          tindak_lanjut: storingData.hasil || 'Storing Peralatan',
          status: storingData.hasil || 'Normal',
          foto_urls: uploadedPhotoUrls
        });
      } catch (dbErr) {
        console.error("Gagal menyimpan data storing ke database:", dbErr);
      }

      saveStoringToChecklistSync({
        supervisorAvsec: storingData.supervisorAvsec,
        supervisorAvsecMap: storingData.supervisorAvsecMap,
        acLokasi: storingData.acLokasi,
        acNomor: storingData.acNomor,
        waktuMulai: storingData.waktuMulai,
        waktuSelesai: storingData.waktuSelesai
      });
      const summary = combineStoringMessages(await Promise.all(preventiveJobs));
      // Tunggu lembar berbagi selesai agar kabar gagal tidak tertimpa pesan "laporan terkirim". Dibatasi karena ada peramban yang
      // tidak pernah melaporkan navigator.share selesai.
      await Promise.race([shared, new Promise(resolve => setTimeout(resolve, 20_000))]);
      if (summary) sayPet(summary.text, summary.tone);
    })();

    const message = generateWA_Storing(storingData);

    try {
      await shareReportWithMedia(message, shareGroups, () => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 3000);
      }, 'storing');
    } finally {
      markShared();
      setTimeout(unlock, 2500);
    }
  };

  const supervisorLocsForValidation = getStoringSupervisorLocations(storingData.peralatan, storingData.acLokasi, storingData.acNomor);
  const missingKeys = new Set(validateStoring(storingData, supervisorLocsForValidation).map(m => m.key));
  const hasError = (key: string) => showErrors && missingKeys.has(key);

  return (
    <form onSubmit={handleStoringSubmit} noValidate className="p-6 sm:p-8 space-y-8">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2 justify-between items-start sm:items-center border-b pb-2">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <MonitorSearchIcon className="w-5 h-5 text-blue-600" /> Detail Kegiatan Storing
          </h2>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input type="date" name="tanggal" required value={storingData.tanggal} onChange={handleStoringChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${hasError('tanggal') ? FIELD_ERROR_CLASS : 'border-slate-300'}`} />
<FieldError show={hasError('tanggal')} message="Tanggal wajib diisi!" />
            </div>
          </div>
          
          <div className="col-span-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Mulai</label>
            <input 
              type="time" 
              name="waktuMulai" 
              required 
              max={storingData.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined} 
              value={storingData.waktuMulai} 
              onChange={handleStoringChange} 
              className={`w-full px-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${hasError('waktuMulai') ? FIELD_ERROR_CLASS : 'border-slate-300'}`} 
            />
<FieldError show={hasError('waktuMulai')} message="Pukul mulai wajib diisi!" />
          </div>
          <div className="col-span-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Selesai</label>
            <input 
              type="time" 
              name="waktuSelesai" 
              required 
              max={storingData.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined} 
              value={storingData.waktuSelesai} 
              onChange={handleStoringChange} 
              className={`w-full px-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${hasError('waktuSelesai') ? FIELD_ERROR_CLASS : 'border-slate-300'}`} 
            />
<FieldError show={hasError('waktuSelesai')} message="Pukul selesai wajib diisi!" />
          </div>

          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-2">Peralatan <span className="text-xs text-slate-400">(Bisa pilih lebih dari 1)</span></label>
            <div className={`grid grid-cols-2 md:grid-cols-3 gap-3 ${hasError('peralatan') ? `p-2 rounded-lg border ${FIELD_ERROR_CLASS}` : ''}`} data-field="peralatan">
              {storingEquipments.map(equip => {
                const isACChecked = storingData.peralatan.includes('Access Control');
                const isMirroringChecked = storingData.peralatan.some(e => e.toLowerCase() === 'mirroring x-ray');
                const isChecked = storingData.peralatan.includes(equip);
                const isDisabled = (isACChecked && equip !== 'Access Control') || (isMirroringChecked && equip.toLowerCase() !== 'mirroring x-ray');

                return (
                  <label 
                    key={equip} 
                    className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                      isChecked ? 'bg-blue-50 border-blue-500 shadow-sm' : 
                      isDisabled ? 'bg-slate-100 border-slate-200 opacity-50 cursor-not-allowed' : 'bg-white border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <input 
                      type="checkbox" 
                      checked={isChecked}
                      disabled={isDisabled}
                      onChange={() => handleStoringEquipToggle(equip)}
                      className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                    />
                    <span className={`ml-2 text-sm font-medium ${isDisabled ? 'text-slate-400' : 'text-slate-700'}`}>
                      {equip}
                    </span>
                  </label>
                );
              })}
            </div>
            <FieldError show={hasError('peralatan')} message="Pilih minimal 1 peralatan!" />
          </div>

          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Lokasi{storingData.peralatan.length > 0 && <span className="text-xs text-slate-400 font-normal"> (Pilih 1 atau lebih)</span>}
            </label>
            {breakdownLift.length > 0 && (
              <button
                type="button"
                onClick={selectBreakdownLift}
                data-testid="storing-pilih-breakdown-lift"
                className="mb-2 w-full min-h-[44px] rounded-lg border border-blue-600 bg-white text-blue-700 text-sm font-bold flex items-center justify-center gap-2 transition-colors hover:bg-blue-50"
              >
                <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> Pilih semua Breakdown &amp; Lift ({breakdownLift.length})
              </button>
            )}
            <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 ${hasError('lokasi') ? `p-2 rounded-lg border ${FIELD_ERROR_CLASS}` : ''}`} data-field="lokasi">
              {(() => {
                const locOpts = storingData.peralatan.includes('Access Control')
                  ? getGeneralLokasiOptions('Access Control')
                  : storingData.peralatan.some(e => e.toLowerCase() === 'mirroring x-ray')
                  ? getGeneralLokasiOptions('Mirroring X-Ray')
                  : getStoringValidLocations(storingData.peralatan, storingLocAc, storingLocDefault);

                if (locOpts.length === 0) {
                  return (
                    <div className="col-span-full p-3 bg-slate-50 text-slate-600 border border-slate-200 rounded-lg text-sm text-center">
                      {storingData.peralatan.length === 0 ? "Pilih peralatan terlebih dahulu untuk melihat daftar lokasi." : "Data lokasi belum tersedia di database."}
                    </div>
                  );
                }

                return locOpts.map((loc: string) => {
                  const isChecked = (storingData.acLokasi || []).includes(loc);
                  const nomorOpts = getAcNomorOptions(loc);

                  return (
                    <div
                      key={loc}
                      className={`flex items-center justify-between p-2 border rounded-lg transition-colors ${
                        isChecked ? 'bg-blue-50 border-blue-500 shadow-sm' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <label className="flex items-center cursor-pointer flex-1 min-w-0 mr-1.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            setStoringData(prev => {
                              const exists = (prev.acLokasi || []).includes(loc);
                              const newLocs = exists ? (prev.acLokasi || []).filter(l => l !== loc) : [...(prev.acLokasi || []), loc];
                              const newNomor = { ...(prev.acNomor || {}) };
                              if (!exists && nomorOpts.length > 0) {
                                newNomor[loc] = nomorOpts[0];
                              } else if (exists) {
                                delete newNomor[loc];
                              }
                              const newShowSupervisor = checkNeedsStoringSupervisorAvsec(prev.peralatan, newLocs, newNomor);

                              return { 
                                ...prev, 
                                acLokasi: newLocs, 
                                acNomor: newNomor,
                                supervisorAvsec: newShowSupervisor ? prev.supervisorAvsec : ''
                              };
                            });
                          }}
                          className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500 flex-shrink-0"
                        />
                        <span className={`ml-2 text-xs truncate select-none ${isChecked ? 'font-semibold text-blue-700' : 'text-slate-700'}`} title={loc}>
                          {loc}
                        </span>
                      </label>

                      {isChecked && nomorOpts.length > 0 && (
                        <select
                          value={(storingData.acNomor || {})[loc] || nomorOpts[0]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStoringData(prev => {
                              const newNomor = { ...(prev.acNomor || {}), [loc]: val };
                              const newShowSup = checkNeedsStoringSupervisorAvsec(prev.peralatan, prev.acLokasi, newNomor);
                              return {
                                ...prev,
                                acNomor: newNomor,
                                supervisorAvsec: newShowSup ? prev.supervisorAvsec : ''
                              };
                            });
                          }}
                          className="text-xs py-1 px-1 bg-white border border-blue-300 rounded text-blue-800 font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 flex-shrink-0 cursor-pointer shadow-sm"
                        >
                          {nomorOpts.map(num => (
                            <option key={num} value={num}>{num}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
            <FieldError show={hasError('lokasi')} message="Pilih minimal 1 lokasi untuk peralatan terpilih!" />
          </div>

          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Hasil</label>
            <div className="relative">
              <AlertCircle className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input type="text" name="hasil" required value={storingData.hasil} onChange={handleStoringChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium ${hasError('hasil') ? FIELD_ERROR_CLASS : 'border-slate-300'}`} />
<FieldError show={hasError('hasil')} message="Hasil wajib diisi!" />
            </div>
          </div>

          {(() => {
            const supervisorLocs = getStoringSupervisorLocations(storingData.peralatan, storingData.acLokasi, storingData.acNomor);

            if (supervisorLocs.length === 0) return null;

            return (
              <div className="col-span-2 space-y-3">
                {supervisorLocs.map((locKey) => {
                  const labelText = `Supervisor Avsec ${locKey}`;
                  const currentValue = (storingData.supervisorAvsecMap || {})[locKey] || (supervisorLocs.length === 1 ? storingData.supervisorAvsec : '');

                  return (
                    <div key={locKey}>
                      <label className="block text-sm font-medium text-slate-700 mb-1">{labelText}</label>
                      <div className="relative">
                        <User className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                        <input
                          type="text"
                          data-field={`supervisor-${locKey}`}
                          value={currentValue}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStoringData(prev => {
                              const newMap = { ...(prev.supervisorAvsecMap || {}), [locKey]: val };
                              const firstVal = Object.values(newMap)[0] || '';
                              return {
                                ...prev,
                                supervisorAvsecMap: newMap,
                                supervisorAvsec: firstVal
                              };
                            });
                          }}
                          placeholder={`Nama ${labelText}`}
                          className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-medium ${hasError(`supervisor-${locKey}`) ? FIELD_ERROR_CLASS : 'border-slate-300'}`}
                        />
                      </div>
                      <FieldError show={hasError(`supervisor-${locKey}`)} message={`${labelText} wajib diisi!`} />
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>

      <div className="space-y-4" data-testid="storing-lampiran">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <Camera className="w-5 h-5 text-blue-600" /> Lampiran Foto/Video per Peralatan
        </h2>
        {storingData.peralatan.length === 0 ? (
          <p className="p-3 bg-slate-50 text-slate-600 border border-slate-200 rounded-lg text-sm text-center">
            Centang peralatan dulu; setiap peralatan punya lampiran foto/video sendiri.
          </p>
        ) : (
          storingData.peralatan.map((equip, idx) => {
            const media = mediaByEquip[equip] ?? EMPTY_MEDIA;
            return (
              <div key={equip} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3" data-testid={`storing-lampiran-${equip}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-800">
                    <span className="inline-flex items-center justify-center w-6 h-6 mr-2 rounded-full bg-blue-600 text-white text-xs">{idx + 1}</span>
                    {equip}
                  </h3>
                  <span className="text-xs text-slate-500">{media.photos.length} foto/video</span>
                </div>
                <PhotoUploader
                  photos={media.photos}
                  onUpload={(e) => handlePhotoUpload(equip, e)}
                  onRemove={(i) => removePhoto(equip, i)}
                  onZoom={(i, delta) => updatePhotoZoom(equip, i, delta)}
                  onDrop={(e, i) => handlePhotoDrop(equip, e, i)}
                  onEdit={(i, updated) => handlePhotoEdit(equip, i, updated)}
                  listType={`storing-${equip}`}
                  hideHeader={true}
                />
                <LiveCollagePreview
                  photos={media.photos}
                  onCollageChange={(file, _url, annotation) => {
                    // Peralatan yang sudah tidak dicentang tidak dihidupkan lagi oleh kolase yang telat selesai.
                    setMediaByEquip((prev) => (prev[equip] ? { ...prev, [equip]: { ...prev[equip], collage: file, annotation } } : prev));
                  }}
                />
                <StoringPreventivePreview
                  form={preventiveFormByEquip[equip]}
                  hasPhoto={hasImagePhotoFor(equip)}
                />
              </div>
            );
          })
        )}
        {storingData.peralatan.length > 1 && (
          <p className="text-xs text-slate-500">
            WhatsApp: lampiran peralatan pertama dikirim bersama teks laporan, lampiran peralatan lainnya menyusul di kiriman kedua.
          </p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mt-8">
        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all duration-300 transform ${
            isSubmitting
              ? 'bg-emerald-600 opacity-70 cursor-not-allowed text-white'
              : isCopied
              ? 'bg-emerald-500 hover:bg-emerald-600 text-white scale-[1.02]'
              : 'bg-[#25D366] hover:bg-[#20b858] hover:shadow-xl hover:-translate-y-0.5 text-white'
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
              <Share2 className="w-6 h-6" /> Share Storing ke WA
            </>
          )}
        </button>
      </div>

      <div className="mt-8 border-t border-slate-200 pt-8">
        <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" /> Preview Laporan Storing (Real-time)
        </h3>
        <div className="bg-[#e5ddd5] p-4 sm:p-6 rounded-xl border border-slate-200 shadow-inner overflow-hidden relative">
          <div className="bg-white p-4 rounded-lg shadow-sm text-sm text-slate-800 font-mono whitespace-pre-wrap break-words inline-block min-w-full lg:min-w-[80%]">
            {generateWA_Storing(storingData)}
          </div>
        </div>
      </div>
    </form>
  );
};
