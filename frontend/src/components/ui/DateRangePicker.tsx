import { useState, useRef, useEffect } from 'react';
import { DayPicker } from 'react-day-picker';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, subDays, format } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-day-picker/style.css';

interface DateRangePickerProps {
  value: { startDate: Date; endDate: Date } | null;
  onChange: (value: { startDate: Date; endDate: Date } | null) => void;
  label?: string;
  minDate?: Date;
  maxDate?: Date;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  placeholder?: string;
}

export function DateRangePicker({
  value,
  onChange,
  label,
  minDate,
  maxDate,
  disabled = false,
  required = false,
  error,
  placeholder = 'Seleccionar rango...',
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayValue = value
    ? `${format(value.startDate, 'dd MMM yyyy', { locale: es })} – ${format(value.endDate, 'dd MMM yyyy', { locale: es })}`
    : '';

  return (
    <div className="relative" ref={wrapperRef}>
      {label && (
        <label className="block text-sm font-medium text-slate-700 mb-1">
          {label} {required && <span className="text-red-500" aria-hidden="true">*</span>}
        </label>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => !disabled && setOpen(true)}
          disabled={disabled}
          className={`w-full px-4 py-2.5 text-left border rounded-lg bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
            disabled ? 'bg-slate-50 cursor-not-allowed text-slate-500' : 'cursor-pointer hover:bg-slate-50'
          } ${error ? 'border-red-500 focus:ring-red-500' : 'border-slate-300 focus:ring-blue-500'}`}
          aria-label={label || 'Rango de fechas'}
          aria-invalid={error ? 'true' : 'false'}
          aria-expanded={open}
          aria-describedby={error ? `${label?.replace(/\s+/g, '-')}-error` : undefined}
        >
          <div className="flex items-center justify-between">
            <span className={`flex-1 text-sm ${value ? 'text-slate-900' : 'text-slate-400'}`}>
              {displayValue || placeholder}
            </span>
            <div className="flex items-center gap-1.5">
              <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 002 2z" />
              </svg>
              {value && !disabled && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onChange(null); }}
                  className="p-1 text-slate-400 hover:text-red-500 transition-colors rounded"
                  aria-label="Limpiar"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </button>

        {error && (
          <p id={`${label?.replace(/\s+/g, '-')}-error`} className="mt-1 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>

      {open && !disabled && (
        <div className="absolute z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg" style={{ minWidth: '340px', maxWidth: 'calc(100vw - 24px)' }}>
          {/* Header con accesos rápidos */}
          <div className="p-3 border-b border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium text-slate-700">Accesos rápidos</h4>
              <button
                type="button"
                onClick={() => { onChange(null); setOpen(false); }}
                className="text-xs text-slate-500 hover:text-slate-700 px-2 py-1 rounded hover:bg-slate-100"
              >
                Limpiar
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                { label: 'Hoy', get: () => { const d = new Date(); return { startDate: d, endDate: d }; } },
                { label: 'Esta semana', get: () => { const d = new Date(); return { startDate: startOfWeek(d, { weekStartsOn: 1 }), endDate: endOfWeek(d, { weekStartsOn: 1 }) }; } },
                { label: 'Mes actual', get: () => { const d = new Date(); return { startDate: startOfMonth(d), endDate: endOfMonth(d) }; } },
                { label: 'Últimos 7 días', get: () => { const d = new Date(); return { startDate: subDays(d, 6), endDate: d }; } },
                { label: 'Últimos 30 días', get: () => { const d = new Date(); return { startDate: subDays(d, 29), endDate: d }; } },
                { label: 'Año actual', get: () => { const d = new Date(); return { startDate: startOfYear(d), endDate: endOfYear(d) }; } },
              ] as const).map((qr) => (
                <button
                  key={qr.label}
                  type="button"
                  onClick={() => {
                    const range = qr.get();
                    const clampedStart = minDate && range.startDate < minDate ? minDate : range.startDate;
                    const clampedEnd = maxDate && range.endDate > maxDate ? maxDate : range.endDate;
                    if (clampedEnd < clampedStart) return;
                    onChange({ startDate: clampedStart, endDate: clampedEnd });
                    setOpen(false);
                  }}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  {qr.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100" />

          <DayPicker
            mode="range"
            selected={value ? { from: value.startDate, to: value.endDate } : undefined}
            onSelect={(range) => {
              if (range?.from && range?.to) {
                const clampedStart = minDate && range.from < minDate ? minDate : range.from;
                const clampedEnd = maxDate && range.to > maxDate ? maxDate : range.to;
                if (clampedEnd < clampedStart) return;
                onChange({ startDate: clampedStart, endDate: clampedEnd });
              }
            }}
            disabled={(date) => {
              if (minDate && date < minDate) return true;
              if (maxDate && date > maxDate) return true;
              return false;
            }}
            locale={es}
            numberOfMonths={2}
            classNames={{
              root: 'p-3',
              month: 'space-y-2',
              caption_label: 'font-medium text-slate-900',
              nav: 'flex items-center gap-1',
              button_next: 'p-2 rounded hover:bg-slate-100 text-slate-600',
              button_previous: 'p-2 rounded hover:bg-slate-100 text-slate-600',
              weekdays: 'flex',
              weekday: 'w-full py-1.5 text-center text-xs font-medium text-slate-500',
              day: 'p-2 rounded hover:bg-blue-50 text-slate-900',
              outside: 'text-slate-300',
              disabled: 'text-slate-200 cursor-not-allowed',
              range_start: 'bg-blue-600 text-white rounded-l',
              range_end: 'bg-blue-600 text-white rounded-r',
              range_middle: 'bg-blue-50 text-blue-700',
            }}
          />

          <div className="p-3 border-t border-slate-100 flex justify-between items-center gap-2">
            <div className="flex-1">
              {value && (
                <p className="text-xs text-slate-500">
                  Del <strong>{format(value.startDate, 'dd MMM yyyy', { locale: es })}</strong> al <strong>{format(value.endDate, 'dd MMM yyyy', { locale: es })}</strong>
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { onChange(null); setOpen(false); }}
                className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={!value || value.endDate < value.startDate}
                className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}