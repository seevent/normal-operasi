// Tab Data > Peralatan Preventive > Group Asset: tambah, ubah, hapus group asset, atur peralatan anggotanya,
// dan unggah QR code group. Group yang sudah punya QR bisa diberi foto di tab Preventive.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Pencil, Plus, QrCode, Search, Trash2, Upload, X } from 'lucide-react';
import { ASSET_TYPE_LABEL } from '../../../lib/data/preventiveTypes';
import type { PreventiveAssetType } from '../../../lib/data/preventiveTypes';
import { fetchPreventiveQrCodes } from '../../../lib/services/preventiveDataService';
import { fetchAdminAssets } from '../../../lib/services/preventiveAssetAdminService';
import type { AdminAsset } from '../../../lib/services/preventiveAssetAdminService';
import { deleteGroup, fetchAdminGroups, saveGroup, uploadGroupQr } from '../../../lib/services/preventiveGroupAdminService';
import type { GroupDraft } from '../../../lib/services/preventiveGroupAdminService';
import { MAX_GROUP_NAME } from '../../../lib/utils/preventiveGroups';
import type { PreventiveGroup } from '../../../lib/utils/preventiveGroups';
import { isPlaceAssetType } from '../../../lib/utils/preventiveGrouping';

const errorText = (e: unknown): string => (e instanceof Error ? e.message : 'Terjadi kesalahan.');
const thumbUrl = (url: string): string => url.replace('/image/upload/', '/image/upload/c_fit,w_160/');
const typeLabel = (t: string): string => ASSET_TYPE_LABEL[t as PreventiveAssetType] ?? t;

const inputClass =
  'w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500';

export const PreventiveGroupManager: React.FC = () => {
  const [groups, setGroups] = useState<PreventiveGroup[]>([]);
  const [assets, setAssets] = useState<AdminAsset[]>([]);
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<GroupDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PreventiveGroup | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ id: string; ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [g, a, q] = await Promise.allSettled([fetchAdminGroups(), fetchAdminAssets(), fetchPreventiveQrCodes()]);
    if (g.status === 'fulfilled') setGroups(g.value);
    else setLoadError(errorText(g.reason));
    if (a.status === 'fulfilled') setAssets(a.value);
    else setLoadError((prev) => prev ?? errorText(a.reason));
    // Gambar QR hanya pelengkap tampilan; tanpa itu group tetap bisa dikelola.
    if (q.status === 'fulfilled') setQrUrls(q.value);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const memberCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of assets) if (a.groupId) counts.set(a.groupId, (counts.get(a.groupId) ?? 0) + 1);
    return counts;
  }, [assets]);

  const onUploadQr = async (group: PreventiveGroup, file: File) => {
    setBusy(group.id);
    setMessage(null);
    try {
      const target = await uploadGroupQr(group, file, groups);
      setMessage({ id: group.id, ok: true, text: `QR tersimpan: ${target}. Group ini sekarang bisa diberi foto di tab Preventive.` });
      await load();
    } catch (e) {
      setMessage({ id: group.id, ok: false, text: errorText(e) });
    } finally {
      setBusy(null);
    }
  };

  const onDelete = async (group: PreventiveGroup) => {
    setBusy(group.id);
    setMessage(null);
    try {
      await deleteGroup(group.id);
      setConfirmDelete(null);
      await load();
    } catch (e) {
      setMessage({ id: group.id, ok: false, text: errorText(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-3" aria-labelledby="pgm-title" data-testid="preventive-group-manager">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 id="pgm-title" className="text-lg font-bold text-slate-800">
            Group Asset
          </h3>
          <p className="text-sm text-slate-500">
            Kelompok peralatan di tab Preventive. Setelah QR code group diunggah, group bisa diberi foto sendiri di tab Preventive.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ id: null, name: '', memberIds: [] })}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Tambah group
        </button>
      </div>

      {loadError && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loadError}</span>
        </p>
      )}

      {loading && groups.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Memuat group…
        </p>
      ) : groups.length === 0 && !loadError ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">Belum ada group asset.</p>
      ) : (
        <ul className="space-y-2">
          {groups.map((g) => (
            <GroupRow
              key={g.id}
              group={g}
              members={memberCount.get(g.id) ?? 0}
              qrUrl={g.qrPublicId ? qrUrls[g.qrPublicId] : undefined}
              busy={busy === g.id}
              disabled={busy !== null}
              message={message?.id === g.id ? message : null}
              onEdit={() =>
                setEditing({
                  id: g.id,
                  name: g.name,
                  memberIds: assets.filter((a) => a.groupId === g.id).map((a) => a.equipmentNumber),
                })
              }
              onDelete={() => setConfirmDelete(g)}
              onUploadQr={(file) => void onUploadQr(g, file)}
            />
          ))}
        </ul>
      )}

      {editing && (
        <GroupForm
          initial={editing}
          groups={groups}
          assets={assets}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="pgm-del-title">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl">
            <h4 id="pgm-del-title" className="font-bold text-slate-800">
              Hapus group {confirmDelete.name}?
            </h4>
            <p className="text-sm text-slate-600">
              {memberCount.get(confirmDelete.id) ?? 0} peralatan anggota akan lepas dari group ini dan kembali tampil per jenis dan lokasi. Catatan foto group
              yang sudah diunggah ikut terhapus dari daftar; berkas gambarnya di Cloudinary tidak dihapus.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={busy !== null}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void onDelete(confirmDelete)}
                disabled={busy !== null}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy === confirmDelete.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                Hapus group
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

const GroupRow: React.FC<{
  group: PreventiveGroup;
  members: number;
  qrUrl?: string;
  busy: boolean;
  disabled: boolean;
  message: { ok: boolean; text: string } | null;
  onEdit: () => void;
  onDelete: () => void;
  onUploadQr: (file: File) => void;
}> = ({ group, members, qrUrl, busy, disabled, message, onEdit, onDelete, onUploadQr }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-3" data-testid="preventive-group-row">
      <div className="flex gap-3">
        <div className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          {qrUrl ? (
            <a href={qrUrl} target="_blank" rel="noopener noreferrer" aria-label={`Lihat QR code group ${group.name}`}>
              <img src={thumbUrl(qrUrl)} alt="" loading="lazy" className="h-full w-full object-contain" />
            </a>
          ) : (
            <QrCode className="h-6 w-6 text-slate-300" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-slate-800 break-words">{group.name}</p>
          <p className="mt-0.5 text-xs text-slate-600">{members} peralatan</p>
          <p className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${group.qrPublicId ? 'text-emerald-700' : 'text-amber-700'}`}>
            {group.qrPublicId ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> QR ada — bisa diberi foto di tab Preventive
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Belum ada QR — foto group belum aktif
              </>
            )}
          </p>
          {group.qrPublicId && !group.qrTarget && <p className="text-[11px] text-slate-500">Isi QR belum diperiksa. Unggah ulang QR untuk memverifikasinya.</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg"
          className="hidden"
          aria-label={`Pilih gambar QR group ${group.name}`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onUploadQr(file);
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={disabled}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
          {group.qrPublicId ? 'Ganti QR' : 'Unggah QR'}
        </button>
        <button
          type="button"
          onClick={onEdit}
          disabled={disabled}
          aria-label={`Ubah group ${group.name}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" /> Ubah
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={disabled}
          aria-label={`Hapus group ${group.name}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-300 bg-white px-3 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Hapus
        </button>
      </div>
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`mt-2 text-xs font-medium ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>
          {message.text}
        </p>
      )}
    </li>
  );
};

const GroupForm: React.FC<{
  initial: GroupDraft;
  groups: PreventiveGroup[];
  assets: AdminAsset[];
  onClose: () => void;
  onSaved: () => void;
}> = ({ initial, groups, assets, onClose, onSaved }) => {
  const [name, setName] = useState(initial.name);
  const [members, setMembers] = useState<Set<string>>(() => new Set(initial.memberIds));
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const groupName = (id: string | null) => groups.find((g) => g.id === id)?.name ?? null;

  // Peralatan pemeriksaan (X-Ray, WTMD, dst.) disusun per tempat di tab Preventive, jadi tidak bisa menjadi anggota group.
  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets
      .filter((a) => !isPlaceAssetType(a.assetType))
      .filter((a) => !q || a.name.toLowerCase().includes(q) || a.equipmentNumber.toLowerCase().includes(q))
      .sort((x, y) => x.name.localeCompare(y.name, 'id', { numeric: true }));
  }, [assets, query]);

  const toggle = (eq: string) =>
    setMembers((prev) => {
      const next = new Set(prev);
      if (next.has(eq)) next.delete(eq);
      else next.add(eq);
      return next;
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveGroup({ id: initial.id, name, memberIds: [...members] }, groups);
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="pgm-form-title">
      <form onSubmit={submit} className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h4 id="pgm-form-title" className="font-bold text-slate-800">
            {initial.id ? 'Ubah group asset' : 'Tambah group asset'}
          </h4>
          <button type="button" onClick={onClose} aria-label="Tutup" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-5 py-4">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-slate-700">Nama group</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_GROUP_NAME} className={inputClass} placeholder="mis. ACCESS CONTROL SYSTEM TERMINAL D" autoFocus />
          </label>

          <div>
            <p className="mb-1 text-sm font-semibold text-slate-700">Peralatan anggota ({members.size} dipilih)</p>
            <label className="relative mb-2 block">
              <span className="sr-only">Cari peralatan</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama atau nomor equipment" className={`${inputClass} pl-9`} />
            </label>
            <ul className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">
              {candidates.map((a) => {
                const other = a.groupId && a.groupId !== initial.id ? groupName(a.groupId) : null;
                return (
                  <li key={a.equipmentNumber} className="border-b border-slate-100 last:border-b-0">
                    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 px-3 py-2 hover:bg-slate-50">
                      <input type="checkbox" checked={members.has(a.equipmentNumber)} onChange={() => toggle(a.equipmentNumber)} className="mt-1 h-4 w-4" />
                      <span className="min-w-0 text-sm text-slate-800">
                        <span className="break-words">{a.name}</span>
                        <span className="block text-[11px] text-slate-500">
                          {typeLabel(a.assetType)}
                          {other ? ` · saat ini di ${other} (dipindah bila dipilih)` : ''}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
              {candidates.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">Tidak ada peralatan yang cocok.</li>}
            </ul>
          </div>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} disabled={saving} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            Batal
          </button>
          <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50">
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Simpan
          </button>
        </div>
      </form>
    </div>
  );
};
