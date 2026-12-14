// src/lib/utils/generatorFormReport.ts
// Menanggapi form Ganti Generator yang belum lengkap: maskot menyebut galat pertama, lalu layar
// bergulir ke bagian generator (sama dengan pola reportMissingFields).

import { sayPet } from '../../store/useAppStore';
import { focusFirstMissing } from './missingFields';

export const reportGeneratorErrors = (errors: string[], fieldKey = 'generator'): void => {
  if (!errors.length) return;
  const extra = errors.length > 1 ? ` (+${errors.length - 1} lainnya)` : '';
  sayPet(`Data generator belum lengkap: ${errors[0]}${extra}`, 'warning');
  focusFirstMissing([{ key: fieldKey, label: 'Ganti/Pasang Generator' }]);
};
