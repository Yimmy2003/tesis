import { useEffect, useRef, useState, type ImgHTMLAttributes, type ReactNode } from 'react';
import { mediaService } from '../services/api';

interface AuthImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallback?: ReactNode;
}

interface ResolvedImage {
  src: string;
  objectUrl: string | null;
  failed: boolean;
}

export function AuthImage({ src, alt = '', className, fallback = null, ...props }: AuthImageProps) {
  const objectUrlRef = useRef<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedImage>({
    src: '',
    objectUrl: null,
    failed: false,
  });

  useEffect(() => {
    if (!src) return;

    let cancelled = false;
    const controller = new AbortController();

    mediaService
      .getBlob(src, controller.signal)
      .then(({ data }) => {
        if (cancelled) return;
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        const objectUrl = URL.createObjectURL(data);
        objectUrlRef.current = objectUrl;
        setResolved({ src, objectUrl, failed: false });
      })
      .catch((error) => {
        if (cancelled || error?.code === 'ERR_CANCELED') return;
        setResolved({ src, objectUrl: null, failed: true });
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [src]);

  const current = src && resolved.src === src ? resolved : null;

  if (!src || current?.failed) return <>{fallback}</>;

  if (!current?.objectUrl) {
    const placeholderClasses = [className, 'bg-slate-100 animate-pulse'].filter(Boolean).join(' ');
    return <div className={placeholderClasses} role="img" aria-label={alt || 'Cargando imagen'} />;
  }

  return <img {...props} src={current.objectUrl} alt={alt} className={className} />;
}
