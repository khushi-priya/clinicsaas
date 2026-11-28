import { useEffect, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';
import { mediaUrl } from '../../services/api';

/** A clinic media image with a stable loading placeholder and a readable failure state. */
export default function ClinicImage({ src, alt, className = '', imageClassName = '', loading = 'lazy', fallback = null }) {
  const [state, setState] = useState(src ? 'loading' : 'error');
  useEffect(() => { setState(src ? 'loading' : 'error'); }, [src]);
  const imageSrc = mediaUrl(src);
  const needsSession = typeof src === 'string' && src.startsWith('/uploads/clinics/');

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`} aria-busy={state === 'loading'}>
      {src && state !== 'error' && (
        <img
          src={imageSrc}
          alt={alt || ''}
          loading={loading}
          crossOrigin={needsSession ? 'use-credentials' : undefined}
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
          className={`${imageClassName} ${state === 'loading' ? 'opacity-0' : 'opacity-100'} transition-opacity duration-200`}
        />
      )}
      {state === 'loading' && <div className="absolute inset-0 grid place-items-center text-slate-400" role="status" aria-label="Loading clinic image"><Loader2 className="h-5 w-5 animate-spin" /></div>}
      {state === 'error' && <div className="absolute inset-0 grid place-content-center justify-items-center gap-1 p-2 text-center text-xs text-slate-500" role="img" aria-label={`${alt || 'Clinic image'} unavailable`}>{fallback || <><ImageOff className="h-5 w-5" /><span>Image unavailable</span></>}</div>}
    </div>
  );
}
