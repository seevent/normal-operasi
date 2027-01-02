import React, { useEffect, useRef, useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { copyPhotoLink } from '../../../lib/utils/copyPhotoLink';
import { sayPet } from '../../../store/useAppStore';

interface Props {
  url: string;
  /** Foto yang disalin, mis. "X-Ray Kabin PSCP D No.1" atau "foto ke-2 X-Ray Kabin PSCP D No.1". */
  label: string;
  className: string;
}

/** Salin link foto untuk ditempel sebagai Evidence di OPTIMA. */
export const CopyPhotoLinkButton: React.FC<Props> = ({ url, label, className }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleCopy = async () => {
    if (!(await copyPhotoLink(url))) {
      sayPet('Link foto gagal disalin: browser menolak akses clipboard. Buka fotonya di tab baru lalu salin alamatnya.', 'error');
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button type="button" onClick={handleCopy} aria-label={`Salin link ${label}`} className={className}>
      {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Link2 className="w-4 h-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Tersalin' : 'Salin link'}</span>
    </button>
  );
};
