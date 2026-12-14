// src/components/shared/GantiGeneratorSection.tsx
// Switch "Ganti/Pasang Generator" + form penggantian generator X-Ray untuk tab Perbaikan dan Kegiatan.
// State ada di hook useGantiGenerator (dipegang tab induk) agar tab bisa memvalidasi & menyimpan.

import React from 'react';
import { AlertCircle, Camera, CheckCircle, ChevronDown, Circle, History, MoveRight, Radiation, Tag } from 'lucide-react';
import { GENERATOR_POSISI, type GeneratorPosisi, type KondisiLama } from '../../lib/utils/generatorMessage';
import type { GantiGeneratorController, GantiGeneratorEntry, GeneratorBlockInput } from '../../lib/hooks/useGantiGenerator';

const ERR_INPUT = 'border-red-500 ring-2 ring-red-300 bg-red-50/50';

interface Props {
  g: GantiGeneratorController;
  showErrors: boolean;
  /** Teks di bawah daftar unit (beda Perbaikan/Kegiatan). */
  pickerHint?: string;
  /** Peringatan di bawah switch saat switch mati (mis. Tindak Lanjut menyebut penggantian generator). */
  offWarning?: React.ReactNode;
}

const ErrorText: React.FC<{ show: boolean; children: React.ReactNode }> = ({ show, children }) =>
  show ? (
    <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
      <AlertCircle className="w-3.5 h-3.5" /> {children}
    </p>
  ) : null;

const BlockCard: React.FC<{ g: GantiGeneratorEntry; b: GeneratorBlockInput; showErrors: boolean }> = ({ g, b, showErrors }) => {
  const pos = b.posisi.toLowerCase();
  const snLama = g.snLamaOf(b.posisi);
  const st = g.statusOf(b);
  const snMissing = showErrors && !b.sn.trim();
  const fotoMissing = showErrors && !b.foto;
  const inputId = `gen-foto-${g.key}-${b.posisi}`;
  const fotoLabel = st.kind === 'dipasang_kembali' ? 'yang dipasang kembali' : st.kind === 'dipindah' ? 'yang dipindah' : 'baru';

  return (
    <div data-field={`generator-${pos}`} className={`rounded-xl border ${showErrors && (snMissing || fotoMissing || st.kind === 'sama') ? 'border-rose-400' : 'border-slate-200'} bg-white overflow-hidden`}>
      <div className="px-3 py-2 bg-slate-800 text-white text-xs font-black uppercase tracking-wide flex flex-wrap justify-between gap-x-2 gap-y-0.5">
        <span className="whitespace-nowrap">Generator {b.posisi}</span>
        <span className="normal-case font-semibold text-slate-300 text-[11px] whitespace-nowrap">
          lama: <span className="font-mono">{snLama || '(belum tercatat)'}</span>
        </span>
      </div>
      <div className="p-3 space-y-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            S/N generator baru <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={b.sn}
              onChange={e => g.updateBlock(b.posisi, { sn: e.target.value })}
              placeholder="Ketik S/N sesuai label"
              autoCapitalize="characters"
              className={`w-full pl-9 pr-3 py-2.5 border rounded-lg text-base font-mono outline-none focus:ring-2 focus:ring-amber-500 ${snMissing || (showErrors && st.kind === 'sama') ? ERR_INPUT : 'border-slate-300 bg-white'}`}
            />
          </div>
          <ErrorText show={snMissing}>S/N generator {pos} wajib diisi!</ErrorText>
          {st.kind === 'sama' && (
            <p className="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">
              <AlertCircle className="w-3.5 h-3.5" /> S/N ini sudah tercatat terpasang di posisi {pos} unit ini.
            </p>
          )}
          {st.kind === 'dipasang_kembali' && (
            <div className="mt-2 p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 flex gap-2">
              <History className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                <b>Generator lama dipasang kembali.</b> S/N ini pernah terpasang di posisi {pos} unit ini. Akan dicatat sebagai <b>"Dipasang kembali"</b>. Foto tetap wajib.
              </span>
            </div>
          )}
          {st.kind === 'dipindah' && (
            <div className="mt-2 p-2.5 rounded-lg bg-violet-50 border border-violet-200 text-xs text-violet-900 flex gap-2">
              <MoveRight className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                <b>
                  S/N ini sedang tercatat terpasang di {st.dari?.lokasiLabel || 'unit lain'} · {st.row.posisi}.
                </b>{' '}
                Saat laporan dibagikan, generator ini otomatis <b>dilepas dari unit tersebut</b>
                {g.unit ? ` (dicatat "Dipindah ke ${g.unit.lokasiLabel}")` : ''} dan posisi itu menjadi "Belum tercatat".
              </span>
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            S/N tabung <span className="text-slate-400 text-xs font-normal">(Opsional)</span>
          </label>
          <div className="relative">
            <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={b.snTabung}
              onChange={e => g.updateBlock(b.posisi, { snTabung: e.target.value })}
              placeholder="Boleh kosong"
              className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-base font-mono bg-white outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Foto generator {fotoLabel} (label S/N terlihat) <span className="text-rose-500">*</span>
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0] || null;
              e.target.value = '';
              if (file) g.setFoto(b.posisi, file);
            }}
          />
          {b.preview ? (
            <div className="flex items-center gap-3">
              <img src={b.preview} alt={`Foto generator ${pos}`} className="w-24 h-24 rounded-xl object-cover border border-slate-200" />
              <div className="text-xs text-slate-500 space-y-1">
                <p className="font-semibold text-emerald-600 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" /> 1 foto siap
                </p>
                <label htmlFor={inputId} className="font-bold text-blue-600 cursor-pointer hover:underline">
                  Ganti foto
                </label>
              </div>
            </div>
          ) : (
            <>
              <label
                htmlFor={inputId}
                className={`h-24 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors ${fotoMissing ? 'border-red-400 bg-red-50/50 text-rose-500' : 'border-slate-300 bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
              >
                <Camera className="w-7 h-7" />
                <span className="text-xs font-bold mt-1">Ambil / pilih foto</span>
              </label>
              <ErrorText show={fotoMissing}>Foto generator {pos} wajib diunggah!</ErrorText>
            </>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Kondisi generator lama</label>
          <div className="grid grid-cols-2 gap-2">
            {(['Rusak', 'Normal'] as KondisiLama[]).map(k => (
              <button
                key={k}
                type="button"
                onClick={() => g.updateBlock(b.posisi, { kondisiLama: k })}
                className={`py-2 text-center rounded-lg text-sm font-bold transition-colors ${k === b.kondisiLama ? 'bg-slate-800 text-white' : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50'}`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Catatan <span className="text-slate-400 text-xs font-normal">(Opsional)</span>
          </label>
          <textarea
            rows={2}
            value={b.catatan}
            onChange={e => g.updateBlock(b.posisi, { catatan: e.target.value })}
            placeholder="Tulis bila perlu keterangan tambahan…"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-amber-500 resize-none"
          />
        </div>
      </div>
    </div>
  );
};

/** Generator hanya bisa dicatat pada unit yang terdaftar (generator_unit.id_unit wajib). */
const UnitTidakTerdaftarHint: React.FC = () => (
  <p data-testid="generator-unit-tidak-terdaftar" className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 flex gap-1.5">
    <AlertCircle className="w-3.5 h-3.5 mt-px shrink-0" />
    <span>
      Unit/lokasi tidak ada di daftar? Daftarkan dulu lokasi, unit, dan penempatannya di tab <b>Data</b>,
      lalu pilih unitnya di sini. Tanpa unit terdaftar, data generator tidak bisa dicatat.
    </span>
  </p>
);

/** Pilihan posisi + form lengkap tiap generator untuk satu unit. */
const EntryForm: React.FC<{ e: GantiGeneratorEntry; showErrors: boolean }> = ({ e, showErrors }) => {
  const posisiMissing = showErrors && e.blocks.length === 0;
  return (
    <>
      <div>
        <p className="text-sm font-medium text-slate-700 mb-1">
          Generator yang diganti <span className="text-rose-500">*</span>
        </p>
        <p className="text-[11px] text-slate-500 mb-2">Boleh pilih keduanya bila 2 generator diganti sekaligus.</p>
        <div className="grid grid-cols-2 gap-2">
          {GENERATOR_POSISI.map((p: GeneratorPosisi) => {
            const checked = e.blocks.some(b => b.posisi === p);
            return (
              <button
                key={p}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => e.togglePosisi(p)}
                className={`py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 transition-colors ${checked ? 'bg-slate-800 text-white' : `bg-white border text-slate-600 hover:bg-slate-50 ${posisiMissing ? 'border-red-400' : 'border-slate-300'}`}`}
              >
                {checked ? (
                  <span className="w-4 h-4 rounded bg-white text-slate-800 text-[11px] leading-4 text-center">✓</span>
                ) : (
                  <span className="w-4 h-4 rounded border border-slate-400" />
                )}
                {p}
              </button>
            );
          })}
        </div>
        <ErrorText show={posisiMissing}>Pilih generator yang diganti (Vertikal / Horizontal).</ErrorText>
      </div>

      {e.blocks.map(b => (
        <BlockCard key={b.posisi} g={e} b={b} showErrors={showErrors} />
      ))}
    </>
  );
};

/** Mode centang: unit X-Ray dari baris Lokasi; unit yang dicentang mendapat form lengkap sendiri. */
const MultiUnitChecklist: React.FC<{ g: GantiGeneratorController; showErrors: boolean }> = ({ g, showErrors }) => {
  const adaDicentang = g.lokasiUnits.some(u => g.isChecked(u.unitId));
  return (
    <>
      <p className="text-sm font-medium text-slate-700">
        Unit X-Ray di lokasi laporan ini · centang yang generatornya diganti/dipasang <span className="text-rose-500">*</span>
      </p>
      {g.lokasiUnits.map(u => {
        const on = g.isChecked(u.unitId);
        return (
          <div
            key={u.unitId}
            data-field={`generator-unit-${u.unitId}`}
            className={`rounded-2xl border-2 bg-white ${on ? 'border-amber-300' : showErrors && !adaDicentang ? 'border-red-300' : 'border-slate-200'}`}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-label={`Generator ${u.lokasiLabel}`}
              onClick={() => g.toggleUnit(u.unitId)}
              className="w-full p-3 flex items-center gap-3 text-left"
            >
              {on ? <CheckCircle className="w-6 h-6 text-amber-600 shrink-0" /> : <Circle className="w-6 h-6 text-slate-300 shrink-0" />}
              <span className="flex-1 min-w-0">
                <span className="block font-bold text-slate-800 text-sm">{u.lokasiLabel}</span>
                <span className="block text-xs font-semibold text-blue-700">
                  {u.tipe} · S/N unit <span className="font-mono">{u.snUnit || 'belum ada'}</span>
                </span>
              </span>
            </button>
            {on && (
              <div className="px-3 pb-3 space-y-4">
                <EntryForm e={g.entryFor(u.unitId, u)} showErrors={showErrors} />
              </div>
            )}
          </div>
        );
      })}
      <ErrorText show={showErrors && !adaDicentang}>Centang minimal satu unit yang generatornya diganti/dipasang.</ErrorText>
      {g.lokasiTidakDikenali.length > 0 && (
        <p className="text-[11px] text-slate-600">
          Lokasi yang tidak dikenali sebagai unit X-Ray terdaftar (tidak bisa dicatat generatornya):{' '}
          <b>{g.lokasiTidakDikenali.join(', ')}</b>.
        </p>
      )}
      <p className="text-[11px] text-slate-500">Daftar mengikuti isian Lokasi di atas: unit dikenali dari lokasi + nomor titik.</p>
      <UnitTidakTerdaftarHint />
    </>
  );
};

export const GantiGeneratorSection: React.FC<Props> = ({ g, showErrors, pickerHint, offWarning }) => {
  const on = g.aktif;
  const unitMissing = showErrors && on && !g.multi && !g.unit;
  const jumlahDicentang = g.lokasiUnits.filter(u => g.isChecked(u.unitId)).length;

  return (
    <div data-field="generator">
      <div
        className={`border-2 bg-white px-4 py-3 flex items-center gap-3 ${on ? 'border-orange-300 rounded-t-2xl border-b-0' : 'border-slate-200 rounded-2xl'}`}
      >
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${on ? 'bg-gradient-to-b from-amber-600 via-amber-800 to-amber-950 text-white' : 'bg-slate-100 text-slate-500'}`}
        >
          <Radiation className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800">Ganti/Pasang Generator</p>
          <p className="text-xs text-slate-500">
            {!on
              ? 'Nyalakan bila ada generator X-Ray yang diganti'
              : g.multi
                ? `Aktif · ${jumlahDicentang} dari ${g.lokasiUnits.length} unit dicentang`
                : 'Aktif · isi data generator baru di bawah'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Ganti/Pasang Generator"
          onClick={() => g.setAktif(!on)}
          className={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-orange-500' : 'bg-slate-300'}`}
        >
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>

      {!on && offWarning}

      {on && (
        <div className="rounded-b-2xl border-2 border-t-0 border-orange-300 bg-orange-50/50 p-4 space-y-4">
          {g.multi ? (
            <MultiUnitChecklist g={g} showErrors={showErrors} />
          ) : (
            <>
          {g.autoUnit ? (
            <div className="rounded-xl bg-white border border-slate-200 p-3">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Unit X-Ray (dari Pilihan Peralatan + Lokasi)</p>
              <p className="font-bold text-slate-800 text-sm mt-0.5">
                {g.autoUnit.tipe} · {g.autoUnit.lokasiLabel}
              </p>
              <p className="text-xs font-semibold text-blue-700">
                S/N unit: <span className="font-mono">{g.autoUnit.snUnit || 'belum ada'}</span>
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Unit X-Ray <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={g.pickedUnitId}
                  onChange={e => g.setPickedUnitId(e.target.value)}
                  className={`w-full pl-3 pr-9 py-2.5 border rounded-lg text-base bg-white appearance-none outline-none focus:ring-2 focus:ring-amber-500 ${unitMissing ? ERR_INPUT : 'border-slate-300'}`}
                >
                  <option value="">-- Pilih Unit X-Ray --</option>
                  {g.pickerUnits.map(u => (
                    <option key={u.unitId} value={u.unitId}>
                      {u.lokasiLabel} · {u.tipe.replace(/^X-Ray\s+/i, '')} · S/N {u.snUnit || 'belum ada'}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              </div>
              <ErrorText show={unitMissing}>Unit X-Ray belum dipilih.</ErrorText>
              {pickerHint && <p className="text-[11px] text-slate-500 mt-1">{pickerHint}</p>}
              <UnitTidakTerdaftarHint />
            </div>
          )}

              <EntryForm e={g.single} showErrors={showErrors} />
            </>
          )}

          <p className="text-[11px] text-slate-500">
            Setelah dibagikan: S/N, foto, kondisi &amp; catatan tiap generator tercatat di unit masing-masing (tab Generator &amp; Data), apa pun status laporannya (termasuk On Progress). S/N generator ikut tampil di pesan WA; fotonya tidak masuk kolase.
          </p>
        </div>
      )}
    </div>
  );
};
