// src/lib/server/preventive.functions.ts
// Server function (RPC dari browser ke server) untuk unggah foto Preventive.
// Logika sebenarnya ada di preventiveUpload.server.ts agar bisa diuji; berkas ini hanya menyambungkan
// environment server (rahasia tidak pernah dikirim ke browser).

import { createServerFn } from '@tanstack/react-start';
import { confirmUpload, createUploadTicket } from './preventiveUpload.server.ts';
import { copyPhotoToAssets } from './preventiveCopy.server.ts';
import { deletePreventiveGroupPhotos, deletePreventivePhotos } from './preventiveDelete.server.ts';
import type { DeletePhotosResult } from './preventiveDelete.server.ts';
import { confirmGroupUpload, createGroupQrUploadTicket, createGroupUploadTicket } from './preventiveGroup.server.ts';
import type { GroupQrUploadTicket } from './preventiveGroup.server.ts';
import { listPreventiveQrCodes } from './preventiveQr.server.ts';
import { createQrUploadTicket } from './preventiveQrUpload.server.ts';
import type { QrUploadTicket } from './preventiveQrUpload.server.ts';
import type { ConfirmResult, CopyResult, UploadTicket } from '../data/preventiveTypes.ts';

interface TicketInput {
  period: string;
  equipmentNumber: string;
}

interface ConfirmInput extends TicketInput {
  version: number;
  photoIndex?: number;
}

const serverDeps = () => ({
  env: process.env as Record<string, string | undefined>,
  fetch: globalThis.fetch,
  now: () => new Date(),
});

/** Langkah 1: minta tanda tangan unggah untuk satu peralatan pada periode berjalan. */
export const getPreventiveUploadTicket = createServerFn({ method: 'POST' })
  .validator((data: TicketInput) => data)
  .handler(async ({ data }): Promise<UploadTicket> => createUploadTicket(data, serverDeps()));

/** Langkah 2: setelah browser selesai mengunggah ke Cloudinary, verifikasi dan catat log. */
export const confirmPreventiveUpload = createServerFn({ method: 'POST' })
  .validator((data: ConfirmInput) => data)
  .handler(async ({ data }): Promise<ConfirmResult> => confirmUpload(data, serverDeps()));

/** Salin satu foto arsip (Storing ke Daily, Kalibrasi ke Monthly) ke beberapa aset sekaligus (maks. MAX_COPY_ASSETS); aset yang sudah berfoto mendapat foto tambahan. */
export const copyPreventivePhotoFn = createServerFn({ method: 'POST' })
  .validator((data: { period: string; expectedKey: string; sourceUrl: string; equipmentNumbers: string[] }) => data)
  .handler(async ({ data }): Promise<CopyResult> => copyPhotoToAssets(data, serverDeps()));

/** Peta nomor equipment → URL gambar QR code peralatan di Cloudinary (folder PRIMA/QR CODE). */
export const getPreventiveQrCodes = createServerFn({ method: 'POST' })
  .handler(async (): Promise<Record<string, string>> => listPreventiveQrCodes(serverDeps()));

/** Tanda tangan unggah gambar QR code satu peralatan (tab Data > Peralatan Preventive). Wajib login. */
export const getPreventiveQrUploadTicket = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string; equipmentNumber: string }) => data)
  .handler(async ({ data }): Promise<QrUploadTicket> => createQrUploadTicket(data, serverDeps()));

/** Hapus satu atau beberapa foto peralatan pada periode berjalan (berkas Cloudinary + catatan). Wajib login. */
export const deletePreventivePhotosFn = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string; period: string; equipmentNumber: string; photoIndexes: number[] }) => data)
  .handler(async ({ data }): Promise<DeletePhotosResult> => deletePreventivePhotos(data, serverDeps()));

/** Foto per GROUP asset (hanya group yang sudah punya QR): langkah 1, tanda tangan unggah periode berjalan. */
export const getPreventiveGroupUploadTicket = createServerFn({ method: 'POST' })
  .validator((data: { period: string; groupId: string }) => data)
  .handler(async ({ data }): Promise<UploadTicket> => createGroupUploadTicket(data, serverDeps()));

/** Foto per GROUP asset: langkah 2, verifikasi di Cloudinary lalu catat. */
export const confirmPreventiveGroupUpload = createServerFn({ method: 'POST' })
  .validator((data: { period: string; groupId: string; version: number; photoIndex?: number }) => data)
  .handler(async ({ data }): Promise<ConfirmResult> => confirmGroupUpload(data, serverDeps()));

/** Hapus foto group pada periode berjalan. Wajib login. */
export const deletePreventiveGroupPhotosFn = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string; period: string; groupId: string; photoIndexes: number[] }) => data)
  .handler(async ({ data }): Promise<DeletePhotosResult> => deletePreventiveGroupPhotos(data, serverDeps()));

/** Tanda tangan unggah gambar QR group (tab Data). Wajib login. */
export const getPreventiveGroupQrUploadTicket = createServerFn({ method: 'POST' })
  .validator((data: { accessToken: string; groupId: string }) => data)
  .handler(async ({ data }): Promise<GroupQrUploadTicket> => createGroupQrUploadTicket(data, serverDeps()));
