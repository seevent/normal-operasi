// Lampiran foto satu peralatan di form Kalibrasi (Access Control: satu lokasi): satu kolase, tanpa tambah grup.
// Di bawahnya tampil aset Preventive MONTHLY yang akan menerima foto lampiran ini saat Share WA.
import React, { useMemo } from 'react';
import { Camera } from 'lucide-react';
import { PhotoUploader } from '../../shared/PhotoUploader';
import { LiveCollagePreview } from '../../shared/LiveCollagePreview';
import { KalibrasiPreventivePreview } from './KalibrasiPreventivePreview';
import { attachmentMatchEntry } from '../../../lib/utils/kalibrasiAttachments';
import type { KalibrasiAttachmentEntry, KalibrasiAttachmentSlot, KalibrasiAttachmentState } from '../../../lib/utils/kalibrasiAttachments';

interface Props {
  entry: KalibrasiAttachmentEntry;
  slot: KalibrasiAttachmentSlot;
  state: KalibrasiAttachmentState | undefined;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (photoIndex: number) => void;
  onZoom: (photoIndex: number, delta: number) => void;
  onDrop: (e: React.DragEvent, targetIndex: number) => void;
  onEdit: (photoIndex: number, updatedPhoto: any) => void;
  onCollageChange: (file: File | null, annotation: any) => void;
}

export const KalibrasiAttachment: React.FC<Props> = ({ entry, slot, state, onUpload, onRemove, onZoom, onDrop, onEdit, onCollageChange }) => {
  const photos = state?.photos ?? [];
  // Pratinjau aset tujuan hanya untuk peralatan (dan lokasi Access Control) lampiran ini.
  const matchEntry = useMemo(
    () => attachmentMatchEntry(entry, slot),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slot.key, entry.lokasi1, entry.lokasi2, entry.xrayModel, entry.wtmdModel, entry.hhmdModel, entry.bsModel, entry.etdModel],
  );
  const title = slot.acLokasi ? `Lampiran Foto ${slot.jenis} ${slot.acLokasi}` : `Lampiran Foto ${slot.jenis}`;

  return (
    <div className="mt-2 p-3 sm:p-4 bg-white/70 border border-slate-200 rounded-xl space-y-3" data-testid="kalibrasi-attachment">
      <p className="text-sm font-bold text-slate-800 flex items-center gap-2">
        <Camera className="w-4 h-4 text-blue-600" /> {title}
        <span className="text-xs font-normal text-slate-500">(1 kolase)</span>
      </p>
      <PhotoUploader
        photos={photos}
        onUpload={onUpload}
        onRemove={onRemove}
        onZoom={onZoom}
        onDrop={onDrop}
        onEdit={onEdit}
        listType={`kalibrasi-${slot.key}`}
        hideHeader={true}
      />
      <LiveCollagePreview photos={photos} onCollageChange={(file, _url, annotation) => onCollageChange(file, annotation)} />
      <KalibrasiPreventivePreview entry={matchEntry} />
    </div>
  );
};
