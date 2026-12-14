// src/components/shared/LokasiRowsField.tsx
// Isian Lokasi bertingkat (lokasi + nomor titik, "Tambah Lokasi") dengan tampilan sama seperti tab Perbaikan.
// Opsi lokasi diambil dari data Penempatan sesuai peralatan yang dipilih.

import React from 'react';
import { AlertCircle, MapPin, Plus, X } from 'lucide-react';
import { getGeneralLokasiOptions, getLokasi2Options } from '../../lib/utils/locationRules';
import {
  LOKASI_MANUAL_ENTRY,
  addLokasiRow,
  lokasiRowOptions,
  lokasiRowToList,
  removeLokasiRow,
  updateLokasiRow,
  type LokasiRow,
} from '../../lib/utils/lokasiRows';

interface LokasiRowsFieldProps {
  rows: LokasiRow[];
  onChange: (rows: LokasiRow[]) => void;
  /** Nama tipe peralatan terpilih (sumber opsi lokasi). */
  peralatan: string;
  /** Peralatan diketik manual: semua baris lokasi juga manual. */
  peralatanManual: boolean;
  showErrors: boolean;
}

export const LokasiRowsField: React.FC<LokasiRowsFieldProps> = ({ rows, onChange, peralatan, peralatanManual, showErrors }) => {
  const lokasi2Options = (lokasi1: string) => getLokasi2Options(lokasi1, [peralatan]);
  const generalOptions = getGeneralLokasiOptions(peralatan);

  return (
    <div className="space-y-3" data-field="lokasi">
      <label className="block text-sm font-medium text-slate-700">Lokasi</label>
      {rows.map((loc, index) => {
        const opsi = lokasiRowOptions(rows, index, generalOptions, lokasi2Options);
        const isRowManual = loc.isManual || peralatanManual;
        const error = showErrors && index === 0 && !loc.lokasi1;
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
                      onChange={(e) => onChange(updateLokasiRow(rows, index, 'lokasi1', e.target.value, { peralatanManual, lokasi2Options }))}
                      className={`w-full pl-10 pr-4 py-2 bg-white border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm text-slate-800 font-medium shadow-sm ${
                        error ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-blue-300'
                      }`}
                    />
                  </div>
                  {!peralatanManual && (
                    <button
                      type="button"
                      onClick={() => onChange(lokasiRowToList(rows, index))}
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
                      disabled={!peralatan}
                      value={loc.lokasi1}
                      onChange={(e) => onChange(updateLokasiRow(rows, index, 'lokasi1', e.target.value, { peralatanManual, lokasi2Options }))}
                      className={`w-full pl-10 pr-4 py-2 bg-white border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none disabled:bg-slate-200 disabled:opacity-70 disabled:cursor-not-allowed text-sm ${
                        error ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300'
                      }`}
                    >
                      <option value="">{index === 0 ? '- Pilih Lokasi -' : '- Pilih Lokasi Tambahan (Opsional) -'}</option>
                      {opsi.lokasi1.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      <option value={LOKASI_MANUAL_ENTRY}>+ Ketik Manual (Lokasi Lainnya)</option>
                    </select>
                  </div>
                  <div className="w-1/3">
                    <select
                      value={loc.lokasi2}
                      onChange={(e) => onChange(updateLokasiRow(rows, index, 'lokasi2', e.target.value, { peralatanManual, lokasi2Options }))}
                      disabled={opsi.lokasi2Disabled}
                      className={`w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none appearance-none text-sm ${opsi.lokasi2Disabled ? 'opacity-50 cursor-not-allowed bg-slate-200' : ''}`}
                    >
                      <option value="">- No -</option>
                      {opsi.lokasi2.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>
                </>
              )}
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => onChange(removeLokasiRow(rows, index, peralatanManual))}
                  className="p-2 bg-rose-100 text-rose-600 hover:bg-rose-200 rounded-lg transition-colors flex items-center justify-center shrink-0"
                  title="Hapus lokasi tambahan ini"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
            {error && (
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
          disabled={!peralatan && !peralatanManual}
          onClick={() => onChange(addLokasiRow(rows, peralatanManual))}
          className="text-sm font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 pt-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tambah Lokasi
        </button>
      </div>
    </div>
  );
};
