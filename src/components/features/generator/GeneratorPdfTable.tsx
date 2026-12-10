// Tabel A4 lanskap untuk export PDF tab Generator (dirender di luar layar, lalu generatePdfBlob).

import React from 'react';
import { GENERATOR_EXPORT_HEADERS, type GeneratorExportRow } from '../../../lib/utils/generatorExport';
import { exportPhotoUrl } from '../../../lib/services/generatorExportService';

export const GeneratorPdfTable = React.forwardRef<HTMLDivElement, { rows: GeneratorExportRow[]; foto: boolean; judul: string; keterangan: string }>(
  ({ rows, foto, judul, keterangan }, ref) => (
    <div ref={ref} style={{ width: '277mm', fontFamily: 'Arial, sans-serif', color: '#0f172a', background: '#ffffff' }}>
      <h1 style={{ fontSize: '14pt', fontWeight: 700, margin: '0 0 2mm' }}>{judul}</h1>
      <p style={{ fontSize: '8pt', color: '#475569', margin: '0 0 3mm' }}>{keterangan}</p>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '7pt' }}>
        <thead style={{ display: 'table-header-group' }}>
          <tr>
            {GENERATOR_EXPORT_HEADERS.map(h => (
              <th key={h} style={{ background: '#78350f', color: '#ffffff', border: '1px solid #451a03', padding: '1.5mm', textAlign: 'center' }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const cell: React.CSSProperties = {
              border: '1px solid #cbd5e1',
              padding: '1.2mm',
              verticalAlign: 'middle',
              color: r.riwayat ? '#64748b' : '#0f172a',
              fontStyle: r.riwayat ? 'italic' : 'normal',
            };
            return (
              <tr key={r.no} style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
                <td style={{ ...cell, textAlign: 'center' }}>{r.no}</td>
                <td style={cell}>{r.lokasi}</td>
                <td style={cell}>{r.tipe}</td>
                <td style={{ ...cell, fontFamily: 'monospace' }}>{r.snUnit}</td>
                <td style={cell}>{r.milik}</td>
                <td style={{ ...cell, fontFamily: 'monospace' }}>{r.kodeSumber}</td>
                <td style={cell}>{r.posisi}</td>
                <td style={{ ...cell, fontFamily: 'monospace', fontWeight: 700 }}>{r.snGenerator}</td>
                <td style={{ ...cell, fontFamily: 'monospace' }}>{r.snTabung}</td>
                <td style={{ ...cell, textAlign: 'center', width: '22mm' }}>
                  {r.fotoUrl && foto ? (
                    <img src={exportPhotoUrl(r.fotoUrl, 240)} crossOrigin="anonymous" alt="" style={{ width: '20mm', height: '20mm', objectFit: 'cover', display: 'block', margin: '0 auto' }} />
                  ) : null}
                </td>
                <td style={cell}>{r.dipasang}</td>
                <td style={cell}>{r.sumber}</td>
                <td style={{ ...cell, color: !r.snGenerator ? '#b45309' : cell.color }}>{r.catatan}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  ),
);
GeneratorPdfTable.displayName = 'GeneratorPdfTable';
