import React, { useState } from 'react';
import { Briefcase, Calendar, MapPin, Clock, Share2, CheckCircle, FileText, ClipboardList, AlertCircle, Cpu } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { PhotoUploader, Photo } from '../shared/PhotoUploader';
import { generateWA_Kegiatan } from '../../lib/utils/waGenerator';
import { shareReportWithMedia } from '../../lib/services/shareService';
import { prefetchVideosForWhatsApp } from '../../lib/services/whatsappVideoService';
import { processPhotosToCollage, compressImageFile } from '../../lib/utils/canvasUtils';
import { LiveCollagePreview } from '../shared/LiveCollagePreview';
import { uploadPhotoToCloudinary } from '../../lib/services/cloudinaryService';
import { saveOperationalLog, resolveLogShift, getOperationalShiftAndDate } from '../../lib/services/operationalReportService';
import { useTipePeralatanOptions } from '../../lib/hooks/useTipePeralatanOptions';
import { formatLokasiRows, normalizeLokasi } from '../../lib/utils/lokasiFormat';
import { emptyLokasiRow, type LokasiRow } from '../../lib/utils/lokasiRows';
import { LokasiRowsField } from '../shared/LokasiRowsField';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { isXRayTipe } from '../../lib/utils/generatorUnit';
import { validateKegiatan } from '../../lib/utils/formValidation';
import { reportMissingFields, reportTimeRangeError, warnTimeRange } from '../../lib/utils/missingFields';
import { GantiGeneratorSection } from '../shared/GantiGeneratorSection';
import { useGantiGenerator, persistGantiGenerator } from '../../lib/hooks/useGantiGenerator';
import { reportGeneratorErrors } from '../../lib/utils/generatorFormReport';

export const TabKegiatan: React.FC = () => {
  const { isCopied, setIsCopied } = useAppStore();
  const [showErrors, setShowErrors] = useState(false);
  const tipePeralatanOptions = useTipePeralatanOptions();
  const [isManualPeralatan, setIsManualPeralatan] = useState(false);
  const penempatanData = useMasterDataStore(s => s.penempatanData);

  const [kegiatanData, setKegiatanData] = useState(() => {
    const { date: defaultDate } = getOperationalShiftAndDate();
    const now = new Date();
    const currentHour = now.getHours().toString().padStart(2, '0');
    const currentMinute = now.getMinutes().toString().padStart(2, '0');

    return {
      tanggal: defaultDate,
      waktuMulai: `${currentHour}:${currentMinute}`,
      waktuSelesai: '',
      peralatan: '',
      lokasi: '',
      kegiatan: ''
    };
  });

  // Lokasi: bila Peralatan dipilih (atau diketik manual), isian bertingkat seperti tab Perbaikan
  // (lokasi + nomor titik, bisa Tambah Lokasi); tanpa peralatan tetap satu isian teks bebas.
  const lokasiBertingkat = isManualPeralatan || Boolean(kegiatanData.peralatan);
  const [lokasiRows, setLokasiRows] = useState<LokasiRow[]>([emptyLokasiRow()]);
  const lokasiLaporan = lokasiBertingkat
    ? formatLokasiRows(lokasiRows.filter(r => r.lokasi1.trim()))
    : kegiatanData.lokasi;
  // Data yang divalidasi, dikirim ke WA, dan disimpan memakai lokasi akhir di atas.
  const laporanData = { ...kegiatanData, lokasi: lokasiLaporan };

  // Switch Ganti/Pasang Generator hanya untuk peralatan berjenis X-Ray (sama seperti tab Perbaikan).
  const isXRayPeralatan = !isManualPeralatan && isXRayTipe(penempatanData, kegiatanData.peralatan);
  const gen = useGantiGenerator({
    sumber: 'kegiatan',
    tipe: isManualPeralatan ? '' : kegiatanData.peralatan,
    lokasiRows: isXRayPeralatan ? lokasiRows : undefined,
  });
  React.useEffect(() => {
    if (!isXRayPeralatan && gen.aktif) gen.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isXRayPeralatan]);
  const generatorInfo = isXRayPeralatan ? gen.info : null;

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [autoCollageFile, setAutoCollageFile] = useState<File | null>(null);
  const [collageAnnotation, setCollageAnnotation] = useState<any>(undefined);

  const photosRef = React.useRef(photos);
  photosRef.current = photos;

  React.useEffect(() => {
    return () => {
      photosRef.current.forEach(p => {
        if (p.preview && p.preview.startsWith('blob:')) {
          URL.revokeObjectURL(p.preview);
        }
      });
    };
  }, []);

  // === Handlers ===
  const handlePeralatanChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { value } = e.target;
    if (value === 'MANUAL_ENTRY') {
      setIsManualPeralatan(true);
      setKegiatanData(prev => ({ ...prev, peralatan: '' }));
      setLokasiRows([emptyLokasiRow(true)]);
      return;
    }
    setKegiatanData(prev => ({ ...prev, peralatan: value }));
    setLokasiRows([emptyLokasiRow()]);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (name === 'waktuMulai' && value) {
      if (kegiatanData.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Mulai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuSelesai' && value) {
      if (kegiatanData.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Selesai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuMulai' || name === 'waktuSelesai') {
      warnTimeRange(
        name === 'waktuMulai' ? value : kegiatanData.waktuMulai,
        name === 'waktuSelesai' ? value : kegiatanData.waktuSelesai,
        'pukul'
      );
    }
    if (name === 'tanggal' && value) {
      let resetWaktuMulai = false;
      let resetWaktuSelesai = false;
      if (value === todayStr) {
        if (kegiatanData.waktuMulai && kegiatanData.waktuMulai > currentTimeStr) resetWaktuMulai = true;
        if (kegiatanData.waktuSelesai && kegiatanData.waktuSelesai > currentTimeStr) resetWaktuSelesai = true;
        if (resetWaktuMulai || resetWaktuSelesai) {
          alert(`Pukul direset karena melebihi waktu saat ini (${currentTimeStr})`);
          setKegiatanData(prev => ({
            ...prev,
            tanggal: value,
            ...(resetWaktuMulai ? { waktuMulai: '' } : {}),
            ...(resetWaktuSelesai ? { waktuSelesai: '' } : {})
          }));
          return;
        }
      }
    }
    setKegiatanData(prev => ({ ...prev, [name]: value }));
  };

  // === Photo Handlers ===
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const compressedResults = await Promise.all(files.map(f => compressImageFile(f)));
      prefetchVideosForWhatsApp(compressedResults.map(res => res.file), 'Kegiatan');
      const newPhotos = compressedResults.map(res => ({
        id: Date.now() + Math.random(),
        file: res.file,
        preview: res.preview,
        zoom: 1
      }));
      setPhotos(prev => [...prev, ...newPhotos]);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => {
      const newPhotos = [...prev];
      URL.revokeObjectURL(newPhotos[index].preview);
      newPhotos.splice(index, 1);
      return newPhotos;
    });
  };

  const updatePhotoZoom = (index: number, delta: number) => {
    setPhotos(prev => {
      const newPhotos = [...prev];
      const currentZoom = newPhotos[index].zoom || 1;
      newPhotos[index] = {
        ...newPhotos[index],
        zoom: Math.max(0.5, Math.min(3, currentZoom + delta))
      };
      return newPhotos;
    });
  };

  const handlePhotoDrop = (e: React.DragEvent | any, targetIndex: number) => {
    e.preventDefault();
    const sourceIndexStr = e.dataTransfer?.getData('text/plain');
    if (!sourceIndexStr) return;
    
    const sourceIndex = parseInt(sourceIndexStr, 10);
    if (sourceIndex === targetIndex || isNaN(sourceIndex)) return;
    
    setPhotos(prev => {
      const newPhotos = [...prev];
      const [movedPhoto] = newPhotos.splice(sourceIndex, 1);
      newPhotos.splice(targetIndex, 0, movedPhoto);
      return newPhotos;
    });
  };

  const handlePhotoEdit = (index: number, updatedPhoto: any) => {
    setPhotos(prev => {
      const newPhotos = [...prev];
      newPhotos[index] = updatedPhoto;
      return newPhotos;
    });
  };

  // === Submit ===
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const missing = validateKegiatan(laporanData);
    if (missing.length > 0) {
      setShowErrors(true);
      reportMissingFields(missing);
      return;
    }

    if (reportTimeRangeError(kegiatanData.waktuMulai, kegiatanData.waktuSelesai, 'pukul')) {
      return;
    }

    if (isXRayPeralatan && gen.aktif && gen.errors.length > 0) {
      setShowErrors(true);
      reportGeneratorErrors(gen.errors);
      return;
    }
    // Satu snapshot per unit (mode centang bisa lebih dari satu unit).
    const generatorSnaps = isXRayPeralatan ? gen.snapshots() : [];
    
    let generatedCollageFile: File | null = null;
    const finalFilesToShare: File[] = [];

    if (photos.length > 0) {
      const imagePhotos = photos.filter(p => !p.file?.type?.startsWith('video/'));
      const videoFiles = photos.filter(p => p.file?.type?.startsWith('video/')).map(p => p.file);

      if (imagePhotos.length === 1) {
        generatedCollageFile = imagePhotos[0].file || null;
      } else if (imagePhotos.length > 1) {
        if (autoCollageFile) {
          generatedCollageFile = autoCollageFile;
        } else {
          const collageResult = await processPhotosToCollage(imagePhotos, collageAnnotation);
          if (collageResult) {
            generatedCollageFile = collageResult.file;
          }
        }
      }
      if (generatedCollageFile) finalFilesToShare.push(generatedCollageFile);
      if (videoFiles.length > 0) finalFilesToShare.push(...videoFiles);
    }

    // Jalankan upload Cloudinary & simpan ke Supabase di background secara non-blocking
    // agar User Gesture browser tidak kedaluwarsa sehingga WhatsApp langsung terbuka dengan media
    (async () => {
      const uploadedPhotoUrls: string[] = [];
      if (finalFilesToShare.length > 0) {
        for (const file of finalFilesToShare) {
          try {
            const res = await uploadPhotoToCloudinary(file, undefined, { category: 'Kegiatan' });
            if (res && res.status === 'success' && res.url) {
              uploadedPhotoUrls.push(res.url);
            } else if (res && res.status === 'error') {
              console.error("Upload Cloudinary gagal:", res.message);
              alert(`⚠️ Foto gagal disimpan ke Cloudinary:\n${res.message}`);
            }
          } catch (e) {
            console.error("Gagal upload foto kegiatan ke Cloudinary:", e);
            alert(`⚠️ Foto gagal disimpan ke Cloudinary:\n${(e as Error).message}`);
          }
        }
      }

      try {
        const waktuRange = `${kegiatanData.waktuMulai || ''}${kegiatanData.waktuSelesai ? ' - ' + kegiatanData.waktuSelesai : ''}`;
        const { tanggal: logTanggal, shift: logShift } = resolveLogShift(kegiatanData.tanggal, waktuRange);

        const saved: any = await saveOperationalLog({
          tanggal: logTanggal,
          shift: logShift,
          jenis: 'Kegiatan',
          waktu: waktuRange,
          lokasi: normalizeLokasi(lokasiLaporan),
          peralatan: kegiatanData.peralatan.trim() || 'All Faskampen',
          kategori_maintenance: 'KEGIATAN',
          uraian: `Kegiatan : ${kegiatanData.kegiatan}`,
          tindak_lanjut: kegiatanData.kegiatan,
          status: 'Normal',
          foto_urls: uploadedPhotoUrls
        });
        if (!saved?.duplicated) {
          for (const snap of generatorSnaps) {
            await persistGantiGenerator(snap, { sumber: 'kegiatan', idLaporan: saved?.data?.[0]?.id ?? null });
          }
        }
      } catch (dbErr) {
        console.error("Gagal menyimpan data kegiatan ke database:", dbErr);
      }
    })();

    const message = generateWA_Kegiatan(laporanData, generatorInfo);

    await shareReportWithMedia(message, [finalFilesToShare], () => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    }, 'kegiatan');
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="p-6 sm:p-8 space-y-8">
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2 border-b pb-2">
          <Briefcase className="w-5 h-5 text-blue-600" /> Informasi Laporan Kegiatan
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input type="date" name="tanggal" required value={kegiatanData.tanggal} onChange={handleChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                showErrors && !kegiatanData.tanggal ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
              }`} />
            </div>
            {showErrors && !kegiatanData.tanggal && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Tanggal wajib diisi!
              </p>
            )}
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Mulai</label>
              <div className="relative">
                <Clock className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                <input 
                  type="time" 
                  name="waktuMulai" 
                  required 
                  max={kegiatanData.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined}
                  value={kegiatanData.waktuMulai} 
                  onChange={handleChange} 
                  className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                    showErrors && !kegiatanData.waktuMulai ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                  }`} 
                />
              </div>
              {showErrors && !kegiatanData.waktuMulai && (
                <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Wajib diisi!
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Selesai <span className="text-slate-400 text-xs font-normal">(Opsional)</span></label>
              <div className="relative">
                <Clock className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                <input 
                  type="time" 
                  name="waktuSelesai" 
                  max={kegiatanData.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined}
                  value={kegiatanData.waktuSelesai} 
                  onChange={handleChange} 
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" 
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Peralatan <span className="text-slate-400 text-xs font-normal">(Opsional)</span></label>
            <div className="relative">
              <Cpu className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              {isManualPeralatan ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    name="peralatan"
                    placeholder="Ketik nama peralatan secara manual..."
                    value={kegiatanData.peralatan}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualPeralatan(false);
                      setKegiatanData(prev => ({ ...prev, peralatan: '' }));
                      setLokasiRows([emptyLokasiRow()]);
                    }}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg text-xs shrink-0 transition-colors"
                  >
                    Pilih dari Daftar
                  </button>
                </div>
              ) : (
                <select
                  name="peralatan"
                  value={kegiatanData.peralatan}
                  onChange={handlePeralatanChange}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none cursor-pointer"
                >
                  <option value="">-- Tanpa Peralatan --</option>
                  {tipePeralatanOptions.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                  <option value="MANUAL_ENTRY">+ Ketik Manual (Peralatan Lainnya)</option>
                </select>
              )}
            </div>
          </div>

          {lokasiBertingkat ? (
            <div className="md:col-span-2">
              <LokasiRowsField
                rows={lokasiRows}
                onChange={setLokasiRows}
                peralatan={kegiatanData.peralatan}
                peralatanManual={isManualPeralatan}
                showErrors={showErrors}
              />
            </div>
          ) : (
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Lokasi</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input type="text" name="lokasi" required placeholder="Contoh: Terminal D" value={kegiatanData.lokasi} onChange={handleChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                showErrors && !kegiatanData.lokasi ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
              }`} />
            </div>
            {showErrors && !kegiatanData.lokasi && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Lokasi wajib diisi!
              </p>
            )}
          </div>
          )}

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Kegiatan</label>
            <div className="relative">
              <ClipboardList className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
              <textarea name="kegiatan" required placeholder="Contoh: Mendampingi Audit dari Otban" rows={3} value={kegiatanData.kegiatan} onChange={handleChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none ${
                showErrors && !kegiatanData.kegiatan ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
              }`}></textarea>
            </div>
            {showErrors && !kegiatanData.kegiatan && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Uraian kegiatan wajib diisi!
              </p>
            )}
          </div>
        </div>
      </div>

      {isXRayPeralatan && (
        <GantiGeneratorSection
          g={gen}
          showErrors={showErrors}
          pickerHint="Unit tidak bisa ditentukan otomatis dari Lokasi (lokasi manual, lebih dari satu lokasi, atau titik belum dipilih). Daftar disaring ke tipe peralatan yang dipilih."
        />
      )}

      <PhotoUploader 
        photos={photos}
        onUpload={handlePhotoUpload}
        onRemove={removePhoto}
        onZoom={updatePhotoZoom}
        onDrop={handlePhotoDrop}
        onEdit={handlePhotoEdit}
        listType="general"
      />

      <LiveCollagePreview 
        photos={photos} 
        onCollageChange={(file, _url, annotation) => {
          setAutoCollageFile(file);
          setCollageAnnotation(annotation);
        }} 
      />

      <div className="flex flex-col sm:flex-row gap-4 mt-8">
        <button type="submit" className={`w-full font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all duration-300 transform ${isCopied ? 'bg-emerald-500 hover:bg-emerald-600 text-white scale-[1.02]' : 'bg-[#25D366] hover:bg-[#20b858] hover:shadow-xl hover:-translate-y-0.5 text-white'}`}>
          {isCopied ? <><CheckCircle className="w-6 h-6 animate-pulse" /> Berhasil Disalin / Dibagikan!</> : <><Share2 className="w-6 h-6" /> Share Kegiatan ke WA</>}
        </button>
      </div>

      <div className="mt-8 border-t border-slate-200 pt-8">
        <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-600" /> Preview Laporan Kegiatan (Real-time)
        </h3>
        <div className="bg-[#e5ddd5] p-4 sm:p-6 rounded-xl border border-slate-200 shadow-inner overflow-hidden relative">
          <div className="bg-white p-4 rounded-lg shadow-sm text-sm text-slate-800 font-mono whitespace-pre-wrap break-words inline-block min-w-full lg:min-w-[80%]">
            {generateWA_Kegiatan(laporanData, generatorInfo)}
          </div>
        </div>
      </div>
    </form>
  );
};
