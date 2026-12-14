import React, { useState } from 'react';
import { Cpu, FileText, MapPin, User, Clock, Calendar, AlertCircle, Share2, CheckCircle, Plus, X, Wrench, Camera, Move, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { validatePerbaikan } from '../../lib/utils/formValidation';
import { reportMissingFields, reportTimeRangeError, warnTimeRange } from '../../lib/utils/missingFields';
import { FieldError, FIELD_ERROR_CLASS } from '../shared/FieldError';
import { PhotoUploader } from '../shared/PhotoUploader';
import { getLokasi2Options, getGeneralLokasiOptions } from '../../lib/utils/locationRules';
import { generateWA_Perbaikan } from '../../lib/utils/waGenerator';
import { shareReportWithMedia } from '../../lib/services/shareService';
import { processPhotosToCollage } from '../../lib/utils/canvasUtils';
import { usePhotoGroups } from '../../lib/hooks/usePhotoGroups';
import { useAutoResizeTextarea } from '../../lib/hooks/useAutoResizeTextarea';
import { LiveCollagePreview } from '../shared/LiveCollagePreview';
import { supabase } from '../../lib/supabaseClient';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { uploadPhotoToCloudinary } from '../../lib/services/cloudinaryService';
import { saveOperationalLog, resolveLogShift, getOperationalShiftAndDate, fetchOnDutyPersonnel } from '../../lib/services/operationalReportService';
import { formatLokasiRows } from '../../lib/utils/lokasiFormat';
import { GantiGeneratorSection } from '../shared/GantiGeneratorSection';
import { useGantiGenerator, persistGantiGenerator } from '../../lib/hooks/useGantiGenerator';
import { isXRayTipe, mentionsGeneratorReplacement } from '../../lib/utils/generatorUnit';
import { reportGeneratorErrors } from '../../lib/utils/generatorFormReport';

export const TabPerbaikan: React.FC = () => {
  const { isCopied, setIsCopied } = useAppStore();
  const { penempatanData } = useMasterDataStore();
  const [showErrors, setShowErrors] = useState(false);

  const [formData, setFormData] = useState(() => {
    const { date: defaultDate } = getOperationalShiftAndDate();
    return {
      peralatan: '', lokasi1: '', lokasi2: '', lokasiList: [{ lokasi1: '', lokasi2: '', isManual: false }] as { lokasi1: string; lokasi2: string; isManual?: boolean }[], sumberLaporan: 'Avsec', indikasiAwal: '',
      tanggal: defaultDate, waktuMulai: '', waktuSelesai: '',
      lamaPengerjaan: '', teknisi: '', permasalahan: '• ', tindakLanjut: '• ', status: 'Pekerjaan Selesai'
    };
  });
  
  const [availableTeknisi, setAvailableTeknisi] = useState<{id: string, name: string, unit?: string}[]>([]);
  const [selectedTeknisi, setSelectedTeknisi] = useState<string[]>([]);
  const [manualTeknisi, setManualTeknisi] = useState<string>('');
  const [tipePeralatanOptions, setTipePeralatanOptions] = useState<string[]>([]);
  const [isManualPeralatan, setIsManualPeralatan] = useState<boolean>(false);

  // Ambil data teknisi dan tipe peralatan dari Supabase
  React.useEffect(() => {
    const fetchData = async () => {
      try {
        // 1. Fetch Teknisi
        const onDuty = await fetchOnDutyPersonnel();
        setAvailableTeknisi(onDuty);

        // 2. Fetch Tipe Peralatan
        const { data: dataTipe } = await supabase
          .from('tipe_peralatan')
          .select('nama')
          .order('nama', { ascending: true });
          
        if (dataTipe && dataTipe.length > 0) {
          setTipePeralatanOptions(dataTipe.map(d => d.nama));
        } else {
          // Fallback from penempatanData in store
          const penempatan = useMasterDataStore.getState().penempatanData || [];
          const uniqueTipe = Array.from(new Set(penempatan.map((p: any) => p.tipe_peralatan?.nama).filter(Boolean)));
          if (uniqueTipe.length > 0) {
            setTipePeralatanOptions(uniqueTipe as string[]);
          }
        }
      } catch (err) {
        console.error('Error fetching data in TabPerbaikan:', err);
        const penempatan = useMasterDataStore.getState().penempatanData || [];
        const uniqueTipe = Array.from(new Set(penempatan.map((p: any) => p.tipe_peralatan?.nama).filter(Boolean)));
        if (uniqueTipe.length > 0) {
          setTipePeralatanOptions(uniqueTipe as string[]);
        }
      }
    };
    fetchData();
  }, [penempatanData]);

  // Update string 'teknisi' di formData jika checkbox berubah
  React.useEffect(() => {
    setFormData(prev => {
      const allTeknisi = [...selectedTeknisi];
      if (manualTeknisi.trim()) {
        const manualList = manualTeknisi.split(',').map(t => t.trim()).filter(t => t);
        allTeknisi.push(...manualList);
      }
      
      let teknisiStr = '';
      if (allTeknisi.length === 0) {
        teknisiStr = '';
      } else if (allTeknisi.length === 1) {
        teknisiStr = allTeknisi[0];
      } else {
        const last = allTeknisi[allTeknisi.length - 1];
        const rest = allTeknisi.slice(0, -1);
        teknisiStr = `${rest.join(', ')} & ${last}`;
      }
      return { ...prev, teknisi: teknisiStr };
    });
  }, [selectedTeknisi, manualTeknisi]);

  const toggleTeknisi = (name: string) => {
    setSelectedTeknisi(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]);
  };
  
  const [isVerifikasiETD, setIsVerifikasiETD] = useState(false);
  const {
    photoGroups,
    setPhotoGroups,
    handlePhotoUpload,
    removePhoto,
    updatePhotoZoom,
    handlePhotoDrop,
    addPhotoGroup,
    removePhotoGroup,
  } = usePhotoGroups('Perbaikan');

  // === Ganti Generator: hanya untuk peralatan berjenis X-Ray (Mirroring X-Ray tidak termasuk) ===
  const isXRayPeralatan = !isManualPeralatan && !isVerifikasiETD && isXRayTipe(penempatanData, formData.peralatan);
  const gen = useGantiGenerator({ sumber: 'perbaikan', tipe: formData.peralatan, lokasiRows: formData.lokasiList });
  const [generatorTidakDiganti, setGeneratorTidakDiganti] = useState(false);
  React.useEffect(() => {
    if (!isXRayPeralatan && gen.aktif) gen.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isXRayPeralatan]);
  const generatorInfo = isXRayPeralatan ? gen.info : null;
  const perluKonfirmasiGenerator = isXRayPeralatan && !gen.aktif && mentionsGeneratorReplacement(formData.tindakLanjut);

  const permasalahanRef = useAutoResizeTextarea(formData.permasalahan);
  const tindakLanjutRef = useAutoResizeTextarea(formData.tindakLanjut);

  // Otomatisasi sumberLaporan (Custom vs Avsec) berdasarkan lokasi yang dipilih
  React.useEffect(() => {
    const isCustomLocationString = (locStr: string): boolean => {
      if (!locStr) return false;
      const normalized = locStr.trim().toLowerCase();
      const isRedlineArrival = normalized.includes('redline arrival');
      const isConvayer = normalized.includes('convayer') || normalized.includes('conveyor');
      const isMonitoringCustom = normalized.includes('monitoring custom') || (normalized.includes('monitoring') && normalized.includes('custom'));
      const isArrivalHallF = normalized.includes('arrival hall f');
      return isRedlineArrival || isConvayer || isMonitoringCustom || isArrivalHallF;
    };

    const list = formData.lokasiList || [{ lokasi1: formData.lokasi1 }];
    const hasCustomLoc = list.some(item => isCustomLocationString(item.lokasi1));
    const targetSumber = hasCustomLoc ? 'Custom' : 'Avsec';

    setFormData(prev => {
      if (prev.sumberLaporan === targetSumber) return prev;
      return { ...prev, sumberLaporan: targetSumber };
    });
  }, [JSON.stringify(formData.lokasiList), formData.lokasi1]);

  // === Handlers ===
  const handleRepairChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (name === 'waktuMulai' && value) {
      if (formData.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Mulai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuSelesai' && value) {
      if (formData.tanggal === todayStr && value > currentTimeStr) {
        alert(`Pukul Selesai tidak boleh melebihi waktu saat ini (${currentTimeStr})`);
        return;
      }
    }
    if (name === 'waktuMulai' || name === 'waktuSelesai') {
      warnTimeRange(
        name === 'waktuMulai' ? value : formData.waktuMulai,
        name === 'waktuSelesai' ? value : formData.waktuSelesai,
        'pukul'
      );
    }
    if (name === 'tanggal' && value) {
      let resetWaktuMulai = false;
      let resetWaktuSelesai = false;
      if (value === todayStr) {
        if (formData.waktuMulai && formData.waktuMulai > currentTimeStr) resetWaktuMulai = true;
        if (formData.waktuSelesai && formData.waktuSelesai > currentTimeStr) resetWaktuSelesai = true;
        if (resetWaktuMulai || resetWaktuSelesai) {
          alert(`Pukul direset karena melebihi waktu saat ini (${currentTimeStr})`);
          setFormData(prev => ({
            ...prev,
            tanggal: value,
            ...(resetWaktuMulai ? { waktuMulai: '' } : {}),
            ...(resetWaktuSelesai ? { waktuSelesai: '' } : {}),
            lamaPengerjaan: ''
          }));
          return;
        }
      }
    }
    const newFormData = { ...formData, [name]: value };

    if (name === 'peralatan') {
      newFormData.lokasi1 = '';
      newFormData.lokasi2 = '';
      newFormData.lokasiList = [{ lokasi1: '', lokasi2: '', isManual: false }];
    }

    if (name === 'waktuMulai' || name === 'waktuSelesai') {
      const start = name === 'waktuMulai' ? value : formData.waktuMulai;
      const end = name === 'waktuSelesai' ? value : formData.waktuSelesai;
      
      if (start && end) {
        const [startH, startM] = start.split(':').map(Number);
        const [endH, endM] = end.split(':').map(Number);
        
        let diff = (endH * 60 + endM) - (startH * 60 + startM);
        if (diff < 0) diff += 24 * 60; // Lintas hari
        
        const hours = Math.floor(diff / 60);
        const minutes = diff % 60;
        newFormData.lamaPengerjaan = `${hours > 0 ? `${hours} Jam ` : ''}${minutes} Menit`;
      }
    }

    setFormData(newFormData);
  };

  const handleLokasiEntryChange = (index: number, field: 'lokasi1' | 'lokasi2' | 'isManualToggle', value: string) => {
    if (field === 'isManualToggle') {
      setFormData(prev => {
        const newList = [...(prev.lokasiList || [{ lokasi1: prev.lokasi1 || '', lokasi2: prev.lokasi2 || '' }])];
        newList[index] = { ...newList[index], lokasi1: '', lokasi2: '', isManual: false };
        return {
          ...prev,
          lokasiList: newList,
          lokasi1: newList[0]?.lokasi1 || '',
          lokasi2: newList[0]?.lokasi2 || ''
        };
      });
      return;
    }

    if (field === 'lokasi1' && value === 'MANUAL_ENTRY') {
      setFormData(prev => {
        const newList = [...(prev.lokasiList || [{ lokasi1: prev.lokasi1 || '', lokasi2: prev.lokasi2 || '' }])];
        newList[index] = { ...newList[index], lokasi1: '', lokasi2: '-', isManual: true };
        return {
          ...prev,
          lokasiList: newList,
          lokasi1: newList[0]?.lokasi1 || '',
          lokasi2: newList[0]?.lokasi2 || ''
        };
      });
      return;
    }

    setFormData(prev => {
      const newList = [...(prev.lokasiList || [{ lokasi1: prev.lokasi1 || '', lokasi2: prev.lokasi2 || '' }])];
      newList[index] = { ...newList[index], [field]: value };
      if (field === 'lokasi1') {
        if (newList[index].isManual || isManualPeralatan) {
          newList[index].lokasi2 = '-';
        } else {
          const pts = getLokasi2Options(value, [prev.peralatan]);
          newList[index].lokasi2 = (pts.length === 0 || (pts.length === 1 && pts[0] === '-')) ? '-' : '';
        }
      }
      return {
        ...prev,
        lokasiList: newList,
        lokasi1: newList[0]?.lokasi1 || '',
        lokasi2: newList[0]?.lokasi2 || ''
      };
    });
  };

  const addLokasiEntry = () => {
    setFormData(prev => {
      const newList = [...(prev.lokasiList || [{ lokasi1: prev.lokasi1 || '', lokasi2: prev.lokasi2 || '' }]), { lokasi1: '', lokasi2: isManualPeralatan ? '-' : '', isManual: isManualPeralatan }];
      return { ...prev, lokasiList: newList };
    });
  };

  const removeLokasiEntry = (index: number) => {
    setFormData(prev => {
      const newList = [...(prev.lokasiList || [{ lokasi1: prev.lokasi1 || '', lokasi2: prev.lokasi2 || '' }])];
      newList.splice(index, 1);
      if (newList.length === 0) newList.push({ lokasi1: '', lokasi2: isManualPeralatan ? '-' : '', isManual: isManualPeralatan });
      return {
        ...prev,
        lokasiList: newList,
        lokasi1: newList[0]?.lokasi1 || '',
        lokasi2: newList[0]?.lokasi2 || ''
      };
    });
  };

  const handlePeralatanChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === 'MANUAL_ENTRY') {
      setIsManualPeralatan(true);
      setFormData(prev => ({ ...prev, peralatan: '', lokasi1: '', lokasi2: '-', lokasiList: [{ lokasi1: '', lokasi2: '-', isManual: true }] }));
      return;
    }
    const isETD = value.toLowerCase().includes('etd');
    
    if (!isETD && isVerifikasiETD) {
      setIsVerifikasiETD(false);
      setFormData(prev => ({ ...prev, peralatan: value, lokasi1: '', lokasi2: '', lokasiList: [{ lokasi1: '', lokasi2: '', isManual: false }], permasalahan: '• ', tindakLanjut: '• ' }));
    } else {
      setFormData(prev => ({ ...prev, peralatan: value, lokasi1: '', lokasi2: '', lokasiList: [{ lokasi1: '', lokasi2: '', isManual: false }] }));
    }
  };

  const handleVerifikasiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    const etdOption = tipePeralatanOptions.find(opt => opt.toLowerCase().includes('etd')) || 'ETD Leidos B220';

    setFormData(prev => {
      const newData = { ...prev };
      if (checked) {
        newData.peralatan = etdOption;
        newData.lokasi1 = '';
        newData.lokasi2 = '';
        newData.lokasiList = [{ lokasi1: '', lokasi2: '', isManual: false }];
        newData.permasalahan = '• Verification Required';
        newData.tindakLanjut = '• Melakukan Verifikasi Negatif';
      } else {
        newData.peralatan = '';
        newData.lokasi1 = '';
        newData.lokasi2 = '';
        newData.lokasiList = [{ lokasi1: '', lokasi2: '', isManual: false }];
        newData.permasalahan = '• ';
        newData.tindakLanjut = '• ';
      }
      return newData;
    });
    setIsVerifikasiETD(checked);
  };

  const handleBulletChange = (e: React.ChangeEvent<HTMLTextAreaElement>, field: string) => {
    let value = e.target.value;
    if (!value.startsWith('• ')) {
      value = '• ' + value.replace(/^•\s*/, '');
    }
    value = value.replace(/\n([^•])/g, '\n• $1');
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleBulletKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, field: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setFormData(prev => ({ ...prev, [field]: prev[field as keyof typeof formData] + '\n• ' }));
    }
  };

  // === Photo Handlers ===
  const renderPhotoSection = () => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-blue-50/50 px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <Camera className="w-5 h-5 text-blue-600" /> Lampiran Foto/Video
        </h2>
        <div className="flex flex-col items-end gap-1">
          <span className="text-xs text-slate-500 font-medium bg-slate-100 px-2 py-1 rounded w-fit">Kirim multi kolase sekaligus</span>
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1"><Move className="w-3 h-3" /> Geser foto untuk urutkan</span>
        </div>
      </div>
      
      <div className="p-6 space-y-6">
        {photoGroups.map((group, groupIndex) => (
          <div key={group.id} className="p-4 sm:p-5 bg-blue-50/30 border border-blue-100 rounded-xl space-y-4 relative shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div className="flex-1 w-full flex items-center gap-3">
                <h3 className="font-bold text-blue-900 text-sm">Grup Kolase {groupIndex + 1}</h3>
              </div>
              {photoGroups.length > 1 && (
                <button 
                  type="button" 
                  onClick={() => removePhotoGroup(group.id)} 
                  className="text-red-500 hover:bg-red-50 p-2 rounded-lg transition-colors flex items-center gap-1 self-end sm:self-center text-sm font-bold"
                >
                  <Trash2 className="w-4 h-4" /> <span className="sm:hidden">Hapus Grup</span>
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
              listType={`perbaikan-${group.id}`}
              hideHeader={true}
            />
            
            <LiveCollagePreview 
              photos={group.photos} 
              onCollageChange={(file, _url, annotation) => {
                setPhotoGroups(prev => prev.map(g => g.id === group.id ? { ...g, autoCollageFile: file, collageAnnotation: annotation } : g));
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
    </div>
  );

  // === Submit ===
  const handleRepairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const missing = validatePerbaikan(formData, isVerifikasiETD);
    if (missing.length > 0) {
      setShowErrors(true);
      reportMissingFields(missing);
      return;
    }

    if (reportTimeRangeError(formData.waktuMulai, formData.waktuSelesai, 'pukul')) {
      return;
    }

    if (isXRayPeralatan && gen.aktif && gen.errors.length > 0) {
      setShowErrors(true);
      reportGeneratorErrors(gen.errors);
      return;
    }
    if (perluKonfirmasiGenerator && !generatorTidakDiganti) {
      setShowErrors(true);
      reportGeneratorErrors(['Tindak lanjut menyebut penggantian generator. Nyalakan switch Ganti/Pasang Generator, atau centang "Generator tidak diganti".'], 'generator-konfirmasi');
      return;
    }
    // Satu snapshot per unit (mode centang bisa lebih dari satu unit).
    const generatorSnaps = isXRayPeralatan ? gen.snapshots() : [];

    const customFilesArray: File[] = [];
    const shareGroups: File[][] = [];

    // Process photos for each group
    for (let i = 0; i < photoGroups.length; i++) {
      const group: any = photoGroups[i];
      const imagePhotos = group.photos.filter((p: any) => !p.file?.type?.startsWith('video/'));
      const videoFiles = group.photos.filter((p: any) => p.file?.type?.startsWith('video/')).map((p: any) => p.file);
      const groupStart = customFilesArray.length;

      if (imagePhotos.length > 1) {
        if (group.autoCollageFile) {
          customFilesArray.push(group.autoCollageFile);
        } else {
          const collageResult = await processPhotosToCollage(imagePhotos, group.collageAnnotation);
          if (collageResult && collageResult.file) {
            customFilesArray.push(collageResult.file);
          }
        }
      } else if (imagePhotos.length === 1 && imagePhotos[0]?.file) {
        customFilesArray.push(imagePhotos[0].file);
      }
      if (videoFiles.length > 0) {
        customFilesArray.push(...videoFiles);
      }
      shareGroups.push(customFilesArray.slice(groupStart));
    }

    // Jalankan upload Cloudinary & simpan ke Supabase di background secara non-blocking
    // agar User Gesture browser tidak kedaluwarsa sehingga WhatsApp langsung terbuka dengan media
    (async () => {
      const uploadedPhotoUrls: string[] = [];
      if (customFilesArray.length > 0) {
        for (const file of customFilesArray) {
          try {
            const res = await uploadPhotoToCloudinary(file, undefined, { category: 'Perbaikan' });
            if (res && res.status === 'success' && res.url) {
              uploadedPhotoUrls.push(res.url);
            } else if (res && res.status === 'error') {
              console.error("Upload Cloudinary gagal:", res.message);
              alert(`⚠️ Foto gagal disimpan ke Cloudinary:\n${res.message}`);
            }
          } catch (e) {
            console.error("Gagal upload foto perbaikan ke Cloudinary:", e);
            alert(`⚠️ Foto gagal disimpan ke Cloudinary:\n${(e as Error).message}`);
          }
        }
      }

      try {
        const activeLocs = (formData.lokasiList || [{ lokasi1: formData.lokasi1, lokasi2: formData.lokasi2 }]).filter((l: any) => l.lokasi1);
        const lokasiFinal = formatLokasiRows(activeLocs);

        const waktuRange = `${formData.waktuMulai || ''}${formData.waktuSelesai ? ' - ' + formData.waktuSelesai : ''}`;
        const { tanggal: logTanggal, shift: logShift } = resolveLogShift(formData.tanggal, waktuRange);

        const saved: any = await saveOperationalLog({
          tanggal: logTanggal,
          shift: logShift,
          jenis: 'Perbaikan',
          waktu: waktuRange,
          lokasi: lokasiFinal || formData.lokasi1 || '-',
          peralatan: formData.peralatan,
          kategori_maintenance: 'CORRECTIVE',
          uraian: formData.permasalahan,
          tindak_lanjut: formData.tindakLanjut,
          status: formData.status || 'Normal Operasi',
          teknisi: formData.teknisi,
          foto_urls: uploadedPhotoUrls
        });
        // Penggantian generator dicatat apa pun status laporannya. Kirim ulang dalam 10 detik
        // (duplicated) dilewati agar penggantian yang sama tidak dicatat dua kali.
        if (!saved?.duplicated) {
          for (const snap of generatorSnaps) {
            await persistGantiGenerator(snap, { sumber: 'perbaikan', idLaporan: saved?.data?.[0]?.id ?? null, teknisi: formData.teknisi });
          }
        }
      } catch (dbErr) {
        console.error("Gagal menyimpan ke laporan_operasional:", dbErr);
      }
    })();

    const message = generateWA_Perbaikan(formData, isVerifikasiETD, generatorInfo);

    await shareReportWithMedia(message, shareGroups, () => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    }, 'perbaikan');
  };

  const missingKeys = new Set(validatePerbaikan(formData, isVerifikasiETD).map(m => m.key));
  const hasError = (key: string) => showErrors && missingKeys.has(key);

  return (
    <form onSubmit={handleRepairSubmit} noValidate className="bg-white rounded-b-2xl">
      <div className="bg-blue-50/50 px-6 py-5 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="w-full">
            <label className="block text-sm font-bold text-blue-900 mb-2 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-blue-600" /> Pilihan Peralatan
            </label>
            {isManualPeralatan ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  data-field="peralatan"
                  placeholder="Ketik nama peralatan secara manual..."
                  value={formData.peralatan}
                  onChange={(e) => setFormData(prev => ({ ...prev, peralatan: e.target.value }))}
                  className={`w-full px-4 py-3 bg-white border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-800 font-medium shadow-sm ${
                    showErrors && !formData.peralatan ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-blue-300'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setIsManualPeralatan(false);
                    setFormData(prev => ({ ...prev, peralatan: '', lokasi1: '', lokasi2: '', lokasiList: [{ lokasi1: '', lokasi2: '', isManual: false }] }));
                  }}
                  className="px-4 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs shrink-0 transition-colors"
                >
                  Pilih dari Daftar
                </button>
              </div>
            ) : (
              <select 
                required 
                data-field="peralatan"
                value={formData.peralatan} 
                onChange={handlePeralatanChange} 
                className={`w-full px-4 py-3 bg-white border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-800 font-medium shadow-sm cursor-pointer appearance-none ${
                  showErrors && !formData.peralatan ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-blue-300'
                }`}
              >
                <option value="">-- Pilih Peralatan --</option>
                {tipePeralatanOptions.map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
                <option value="MANUAL_ENTRY">+ Ketik Manual (Peralatan Lainnya)</option>
              </select>
            )}
            {showErrors && !formData.peralatan && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Pilihan Peralatan wajib diisi!
              </p>
            )}
          </div>
          
          <div className="flex items-center gap-2 pt-2 sm:pt-7">
            <input type="checkbox" id="verifikasiETD_tab" checked={isVerifikasiETD} onChange={handleVerifikasiChange} className="w-5 h-5 text-blue-600 bg-white border-blue-300 rounded focus:ring-2 focus:ring-blue-400 cursor-pointer" />
            <label htmlFor="verifikasiETD_tab" className="text-sm font-bold text-blue-900 cursor-pointer select-none">
              Verifikasi ETD
            </label>
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-8">
        <div className="space-y-4">
          <div className="flex justify-between items-center border-b pb-2">
            <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <Wrench className="w-5 h-5 text-blue-600" /> Informasi Laporan Perbaikan
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 space-y-3" data-field="lokasi">
              <label className="block text-sm font-medium text-slate-700">Lokasi</label>
              {(formData.lokasiList || [{ lokasi1: formData.lokasi1, lokasi2: formData.lokasi2 }]).map((loc, index) => {
                const allRows = formData.lokasiList || [{ lokasi1: formData.lokasi1, lokasi2: formData.lokasi2 }];
                const otherRows = allRows.filter((_, idx) => idx !== index);

                const availableOptions = getGeneralLokasiOptions(formData.peralatan).filter((opt: string) => {
                  if (opt === loc.lokasi1) return true;
                  const otherRowsWithOpt = otherRows.filter(r => r.lokasi1 === opt);
                  if (otherRowsWithOpt.length === 0) return true;
                  const pts = getLokasi2Options(opt, [formData.peralatan]);
                  if (pts.length === 0 || pts[0] === '-') return false;
                  const takenPts = otherRowsWithOpt.map(r => r.lokasi2).filter(Boolean);
                  return !pts.every(p => takenPts.includes(p));
                });

                const allOptions2 = getLokasi2Options(loc.lokasi1, [formData.peralatan]);
                const takenOptions2ForThisLoc1 = otherRows
                  .filter(r => r.lokasi1 === loc.lokasi1)
                  .map(r => r.lokasi2)
                  .filter(Boolean);
                const options2 = allOptions2.filter(opt => !takenOptions2ForThisLoc1.includes(opt) || opt === loc.lokasi2);
                const isDisabled2 = allOptions2.length === 0 || (allOptions2.length === 1 && allOptions2[0] === '-');

                const isRowManual = loc.isManual || isManualPeralatan;
                return (
                  <div key={index} className="flex flex-col gap-1">
                    <div className="flex gap-2 items-center">
                      {isRowManual ? (
                        <div className="flex gap-2 flex-1 items-center">
                          <div className="relative flex-1">
                            <MapPin className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                            <input
                              type="text"
                              required={index === 0}
                              placeholder="Ketik nama lokasi / nomor titik secara manual..."
                              value={loc.lokasi1}
                              onChange={(e) => handleLokasiEntryChange(index, 'lokasi1', e.target.value)}
                              className={`w-full pl-10 pr-4 py-2 bg-white border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm text-slate-800 font-medium shadow-sm ${
                                showErrors && index === 0 && !loc.lokasi1 ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-blue-300'
                              }`}
                            />
                          </div>
                          {!isManualPeralatan && (
                            <button
                              type="button"
                              onClick={() => handleLokasiEntryChange(index, 'isManualToggle', 'false')}
                              className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg text-xs shrink-0 transition-colors"
                            >
                              Pilih dari Daftar
                            </button>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="relative flex-1">
                            <MapPin className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                            <select 
                              required={index === 0}
                              disabled={!formData.peralatan}
                              value={loc.lokasi1} 
                              onChange={(e) => handleLokasiEntryChange(index, 'lokasi1', e.target.value)} 
                              className={`w-full pl-10 pr-4 py-2 bg-white border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none disabled:bg-slate-200 disabled:opacity-70 disabled:cursor-not-allowed text-sm ${
                                showErrors && index === 0 && !loc.lokasi1 ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                              }`}
                            >
                              <option value="">{index === 0 ? '- Pilih Lokasi -' : '- Pilih Lokasi Tambahan (Opsional) -'}</option>
                              {availableOptions.map((opt: string) => <option key={opt} value={opt}>{opt}</option>)}
                              <option value="MANUAL_ENTRY">+ Ketik Manual (Lokasi Lainnya)</option>
                            </select>
                          </div>
                          <div className="w-1/3">
                            <select 
                              value={loc.lokasi2} 
                              onChange={(e) => handleLokasiEntryChange(index, 'lokasi2', e.target.value)} 
                              disabled={isDisabled2} 
                              className={`w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none text-sm ${isDisabled2 ? 'opacity-50 cursor-not-allowed bg-slate-200' : ''}`}
                            >
                              <option value="">- No -</option>
                              {options2.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                            </select>
                          </div>
                        </>
                      )}
                      {index > 0 && (
                        <button 
                          type="button" 
                          onClick={() => removeLokasiEntry(index)}
                          className="p-2 bg-rose-100 text-rose-600 hover:bg-rose-200 rounded-lg transition-colors flex items-center justify-center shrink-0"
                          title="Hapus lokasi tambahan ini"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                    {showErrors && index === 0 && !loc.lokasi1 && (
                      <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-0.5">
                        <AlertCircle className="w-3.5 h-3.5" /> Lokasi wajib dipilih!
                      </p>
                    )}
                  </div>
                );
              })}
              <div>
                <button
                  type="button"
                  disabled={!formData.peralatan}
                  onClick={addLokasiEntry}
                  className="text-sm font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 pt-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Tambah Lokasi
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Sumber Laporan</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                <input type="text" name="sumberLaporan" required value={formData.sumberLaporan} onChange={handleRepairChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                  showErrors && !formData.sumberLaporan ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                }`} />
              </div>
              {showErrors && !formData.sumberLaporan && (
                <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Sumber laporan wajib diisi!
                </p>
              )}
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Indikasi Awal</label>
              <textarea name="indikasiAwal" required={!isVerifikasiETD} disabled={isVerifikasiETD} rows={2} placeholder="Cth: Mesin tidak menyala..." value={formData.indikasiAwal} onChange={handleRepairChange} className={`w-full px-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none ${
                showErrors && !isVerifikasiETD && !formData.indikasiAwal ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
              } ${isVerifikasiETD ? 'opacity-60 cursor-not-allowed bg-slate-200 text-slate-500' : ''}`}></textarea>
              {showErrors && !isVerifikasiETD && !formData.indikasiAwal && (
                <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Indikasi awal wajib diisi!
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2 border-b pb-2">
            <Clock className="w-5 h-5 text-blue-600" /> Waktu & Pelaksana
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Tanggal</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
                <input type="date" name="tanggal" required value={formData.tanggal} onChange={handleRepairChange} className={`w-full pl-10 pr-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                  showErrors && !formData.tanggal ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                }`} />
              </div>
              {showErrors && !formData.tanggal && (
                <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Tanggal wajib diisi!
                </p>
              )}
            </div>
            <div className="col-span-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Mulai</label>
              <input 
                type="time" 
                name="waktuMulai" 
                required 
                max={formData.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined}
                value={formData.waktuMulai} 
                onChange={handleRepairChange} 
                className={`w-full px-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${
                  showErrors && !formData.waktuMulai ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                }`} 
              />
              {showErrors && !formData.waktuMulai && (
                <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Wajib diisi!
                </p>
              )}
            </div>
            <div className="col-span-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">Pukul Selesai</label>
              <input 
                type="time" 
                name="waktuSelesai" 
                required 
                max={formData.tanggal === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}` ? `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}` : undefined} 
                value={formData.waktuSelesai} 
                onChange={handleRepairChange} 
                className={`w-full px-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${hasError('waktuSelesai') ? FIELD_ERROR_CLASS : 'border-slate-300'}`} 
              />
<FieldError show={hasError('waktuSelesai')} message="Wajib diisi!" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Lama Pengerjaan</label>
              <input type="text" name="lamaPengerjaan" required readOnly placeholder="Terisi otomatis..." value={formData.lamaPengerjaan} className="w-full px-4 py-2 bg-slate-200 border border-slate-300 rounded-lg outline-none cursor-not-allowed text-slate-600 font-medium select-none" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                Teknisi Bertugas (Otomatis dari Shift)
                {availableTeknisi.length === 0 && <span className="text-xs text-rose-500 font-normal">*(Tidak ada teknisi hadir/jadwal kosong)</span>}
              </label>
              
              <div data-field="teknisi" className={`flex flex-col gap-3 bg-slate-50 p-3 rounded-lg border ${
                showErrors && (!formData.teknisi || formData.teknisi === '-') ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-200'
              }`}>
                {(() => {
                  const apiTeknisi = availableTeknisi.filter(t => t.unit === 'API T2');
                  const iasTeknisi = availableTeknisi.filter(t => t.unit === 'OM/IAS T2');
                  const otherTeknisi = availableTeknisi.filter(t => t.unit !== 'API T2' && t.unit !== 'OM/IAS T2');

                  return (
                    <>
                      {apiTeknisi.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {apiTeknisi.map(t => (
                            <label key={t.id} className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-100 rounded-md transition-colors">
                              <input 
                                type="checkbox" 
                                checked={selectedTeknisi.includes(t.name)}
                                onChange={() => toggleTeknisi(t.name)}
                                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500" 
                              />
                              <span className="text-sm font-medium text-slate-700 select-none">{t.name}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      {apiTeknisi.length > 0 && (iasTeknisi.length > 0 || otherTeknisi.length > 0) && (
                        <div className="border-t border-slate-300 border-dashed my-1"></div>
                      )}

                      {iasTeknisi.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {iasTeknisi.map(t => (
                            <label key={t.id} className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-100 rounded-md transition-colors">
                              <input 
                                type="checkbox" 
                                checked={selectedTeknisi.includes(t.name)}
                                onChange={() => toggleTeknisi(t.name)}
                                className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500" 
                              />
                              <span className="text-sm font-medium text-slate-700 select-none">{t.name}</span>
                            </label>
                          ))}
                        </div>
                      )}

                      {iasTeknisi.length > 0 && otherTeknisi.length > 0 && (
                        <div className="border-t border-slate-300 border-dashed my-1"></div>
                      )}

                      {otherTeknisi.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {otherTeknisi.map(t => (
                            <label key={t.id} className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-100 rounded-md transition-colors">
                              <input 
                                type="checkbox" 
                                checked={selectedTeknisi.includes(t.name)}
                                onChange={() => toggleTeknisi(t.name)}
                                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500" 
                              />
                              <span className="text-sm font-medium text-slate-700 select-none">{t.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Teks input manual teknisi */}
              <input 
                type="text" 
                placeholder={availableTeknisi.length === 0 ? "Ketik manual nama teknisi karena jadwal kosong..." : "Tambah teknisi lain (pisahkan dengan koma)..."}
                value={manualTeknisi} 
                onChange={(e) => setManualTeknisi(e.target.value)} 
                className="w-full mt-3 px-4 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm" 
              />
              {showErrors && (!formData.teknisi || formData.teknisi === '-') && (
                <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Teknisi bertugas wajib dipilih/diisi!
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2 border-b pb-2">
            <AlertCircle className="w-5 h-5 text-blue-600" /> Detail Pengerjaan
          </h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Permasalahan</label>
            <textarea ref={permasalahanRef} name="permasalahan" required rows={3} value={formData.permasalahan} onChange={(e) => handleBulletChange(e, 'permasalahan')} onKeyDown={(e) => handleBulletKeyDown(e, 'permasalahan')} className={`w-full px-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none overflow-hidden font-mono text-sm leading-relaxed transition-all ${
              showErrors && (!formData.permasalahan || formData.permasalahan.trim() === '•') ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
            }`}></textarea>
            {showErrors && (!formData.permasalahan || formData.permasalahan.trim() === '•') && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Detail Permasalahan wajib diisi!
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tindak Lanjut</label>
            <textarea ref={tindakLanjutRef} name="tindakLanjut" required rows={6} value={formData.tindakLanjut} onChange={(e) => handleBulletChange(e, 'tindakLanjut')} onKeyDown={(e) => handleBulletKeyDown(e, 'tindakLanjut')} className={`w-full px-4 py-2 bg-slate-50 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none overflow-hidden font-mono text-sm leading-relaxed transition-all ${
              showErrors && (!formData.tindakLanjut || formData.tindakLanjut.trim() === '•') ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
            }`}></textarea>
            {showErrors && (!formData.tindakLanjut || formData.tindakLanjut.trim() === '•') && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3.5 h-3.5" /> Tindak Lanjut wajib diisi!
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
            <select name="status" value={formData.status} onChange={handleRepairChange} className="w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none">
              <option value="Pekerjaan Selesai">Pekerjaan Selesai</option>
              <option value="Normal Operasi">Normal Operasi</option>
              <option value="On Progress">On Progress</option>
              <option value="Menunggu Sparepart">Menunggu Sparepart</option>
              <option value="Perlu Eskalasi Lanjut">Perlu Eskalasi Lanjut</option>
            </select>
          </div>
        </div>

        {isXRayPeralatan && (
          <GantiGeneratorSection
            g={gen}
            showErrors={showErrors}
            pickerHint="Unit tidak bisa ditentukan otomatis dari Lokasi (lokasi manual, lebih dari satu lokasi, atau titik belum dipilih). Daftar disaring ke tipe peralatan yang dipilih."
            offWarning={perluKonfirmasiGenerator ? (
              <div data-field="generator-konfirmasi" className={`mt-2 p-3 rounded-lg border text-amber-900 text-xs font-semibold flex gap-2 ${showErrors && !generatorTidakDiganti ? 'bg-amber-100 border-rose-400 ring-2 ring-rose-200' : 'bg-amber-100 border-amber-300'}`}>
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="space-y-2">
                  <p>Tindak lanjut menyebut <b>"penggantian generator"</b>, tetapi switch Ganti/Pasang Generator mati. Nyalakan untuk mencatat S/N &amp; foto, atau centang di bawah bila generator memang tidak diganti.</p>
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input type="checkbox" checked={generatorTidakDiganti} onChange={e => setGeneratorTidakDiganti(e.target.checked)} className="w-4 h-4 rounded border-amber-400 text-amber-700 focus:ring-amber-500" />
                    Generator tidak diganti
                  </label>
                </div>
              </div>
            ) : null}
          />
        )}

        {renderPhotoSection()}

        <div className="flex flex-col sm:flex-row gap-4 mt-8">
          <button type="submit" className={`w-full font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all duration-300 transform ${isCopied ? 'bg-emerald-500 hover:bg-emerald-600 text-white scale-[1.02]' : 'bg-[#25D366] hover:bg-[#20b858] hover:shadow-xl hover:-translate-y-0.5 text-white'}`}>
            {isCopied ? <><CheckCircle className="w-6 h-6 animate-pulse" /> Berhasil Disalin / Dibagikan!</> : <><Share2 className="w-6 h-6" /> Share Perbaikan ke WA</>}
          </button>
        </div>

        <div className="mt-8 border-t border-slate-200 pt-8">
          <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" /> Preview Laporan Perbaikan (Real-time)
          </h3>
          <div className="bg-[#e5ddd5] p-4 sm:p-6 rounded-xl border border-slate-200 shadow-inner overflow-hidden relative">
            <div className="bg-white p-4 rounded-lg shadow-sm text-sm text-slate-800 font-mono whitespace-pre-wrap break-words inline-block min-w-full lg:min-w-[80%]">
              {generateWA_Perbaikan(formData, isVerifikasiETD, generatorInfo)}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
