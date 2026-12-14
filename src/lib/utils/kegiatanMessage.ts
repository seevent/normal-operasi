// src/lib/utils/kegiatanMessage.ts
// Pesan WhatsApp laporan Kegiatan.
// Modul murni tanpa akses store/jaringan supaya bisa diuji langsung.

import { formatTanggalIndo } from './dateFormat.ts';
import { normalizeLokasi } from './lokasiFormat.ts';
import { formatGeneratorBlock, type GeneratorGantiInfo } from './generatorMessage.ts';

export const generateWA_Kegiatan = (kegiatanData: any, generator?: GeneratorGantiInfo | GeneratorGantiInfo[] | null) => {
  const formattedDate = formatTanggalIndo(kegiatanData.tanggal);
  const waktuText = kegiatanData.waktuSelesai
    ? `${kegiatanData.waktuMulai} - ${kegiatanData.waktuSelesai}`
    : kegiatanData.waktuMulai;
  // Peralatan bersifat opsional: baris hanya dicantumkan bila diisi.
  const peralatan = String(kegiatanData.peralatan ?? '').trim();
  const peralatanLine = peralatan ? `Peralatan : ${peralatan}\n` : '';

  const generatorBlock = formatGeneratorBlock(generator);

  return `*KEGIATAN SSES T2*\n\nHari/Tanggal/Jam : ${formattedDate}, ${waktuText}\n${peralatanLine}Lokasi : ${normalizeLokasi(kegiatanData.lokasi)}\nKegiatan : ${kegiatanData.kegiatan}${generatorBlock ? `\n\n${generatorBlock}` : ''}`;
};
