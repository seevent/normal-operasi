// src/lib/utils/copyPhotoLink.ts

/** Salin URL foto ke clipboard; false bila browser menolak atau tidak mendukung. */
export const copyPhotoLink = async (
  url: string,
  clipboard: Pick<Clipboard, 'writeText'> | undefined = globalThis.navigator?.clipboard,
): Promise<boolean> => {
  if (!clipboard) return false;
  try {
    await clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
};
