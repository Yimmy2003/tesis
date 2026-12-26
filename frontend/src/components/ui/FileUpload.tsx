import { useState, useCallback, useId, useRef } from 'react';

interface FileUploadProps {
  value: File | null;
  onChange: (file: File | null) => void;
  label?: string;
  accept?: string;
  maxSizeMB?: number;
  disabled?: boolean;
}

export function FileUpload({ value, onChange, label, accept = '*/*', maxSizeMB = 10, disabled }: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback((file: File) => {
    if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
      return `El archivo no puede superar ${maxSizeMB}MB`;
    }
    if (accept !== '*/*') {
      const acceptedTypes = accept.split(',').map((t) => t.trim());
      const isValid = acceptedTypes.some((type) => {
        if (type.endsWith('/*')) {
          return file.type.startsWith(type.slice(0, -1));
        }
        return file.type === type || file.name.toLowerCase().endsWith(type.toLowerCase());
      });
      if (!isValid) {
        return `Tipo de archivo no permitido. Tipos aceptados: ${accept}`;
      }
    }
    return null;
  }, [accept, maxSizeMB]);

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) {
      onChange(null);
      return;
    }
    const file = files[0];
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      onChange(null);
      return;
    }
    setError(null);
    onChange(file);
  }, [onChange, validateFile]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
  }, [handleFiles]);

  const clearFile = useCallback(() => {
    onChange(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  }, [onChange]);

  return (
    <div className="space-y-2">
      {label && <label className="block text-sm font-medium text-slate-700">{label}</label>}

      <div
        className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
          dragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-blue-400'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleInputChange}
          className="hidden"
          disabled={disabled}
          id={inputId}
        />
        <label htmlFor={inputId} className={disabled ? 'cursor-not-allowed' : 'cursor-pointer block'}>
          <svg className="mx-auto h-12 w-12 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="mt-2 text-sm text-slate-600">
            {dragActive ? 'Suelta el archivo aquí' : 'Arrastra y suelta o haz clic para seleccionar'}
          </p>
          <p className="text-xs text-slate-400 mt-1">Tipos permitidos: {accept} • Máx: {maxSizeMB}MB</p>
        </label>
      </div>

      {value && (
        <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center gap-3 min-w-0">
            <svg className="w-5 h-5 text-green-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="min-w-0">
              <p className="text-sm font-medium text-green-800 truncate">{value.name}</p>
              <p className="text-xs text-green-600">{(value.size / 1024).toFixed(1)} KB</p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearFile}
            className="text-green-600 hover:text-green-800 text-sm font-medium shrink-0 ml-3"
            disabled={disabled}
          >
            Quitar
          </button>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
