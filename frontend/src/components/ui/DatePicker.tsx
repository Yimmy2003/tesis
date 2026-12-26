import { useState, useRef, useEffect, useMemo } from 'react';
import { DayPicker } from 'react-day-picker';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-day-picker/style.css';

export type DatePickerMode = 'single' | 'range';

export interface DatePickerPropsBase {
  label?: string;
  minDate?: Date;
  maxDate?: Date;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  placeholder?: string;
}

export interface DatePickerPropsSingle {
  mode: 'single';
  value: Date | null;
  onChange: (value: Date | null) => void;
  label?: string;
  minDate?: Date;
  maxDate?: Date;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  placeholder?: string;
}

export interface DatePickerPropsRange {
  mode: 'range';
  value: { from: Date; to: Date } | null;
  onChange: (value: { from: Date; to: Date } | null) => void;
  label?: string;
  minDate?: Date;
  maxDate?: Date;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  placeholder?: string;
}

export type DatePickerProps = DatePickerPropsSingle | DatePickerPropsRange;

function DatePickerSingle({
  value,
  onChange,
  label,
  minDate,
  maxDate,
  disabled = false,
  required = false,
  error,
  placeholder = 'Seleccionar fecha...',
}: DatePickerPropsSingle) {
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

  const displayValue = useMemo(() => {
    if (!value) return '';
    return format(value, 'dd MMM yyyy', { locale: es });
  }, [value]);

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
          aria-label={label || 'Fecha'}
          aria-invalid={error ? 'true' : 'false'}
          aria-expanded={open}
          aria-describedby={error ? `${label?.replace(/\s+/g, '-')}-error` : undefined}
        >
          <div className="flex items-center justify-between">
            <span className={`flex-1 text-sm ${open ? 'text-slate-900' : 'text-slate-400'}`}>
              {displayValue || placeholder}
            </span>
            <div className="flex items-center gap-1.5">
              <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 002-2H5a2 2 0 002 2z" />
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
          <p className="mt-1 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>

      {open && !disabled && (
        <div className="absolute z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg" style={{ minWidth: '340px', maxWidth: 'calc(100vw - 24px)' }}>
          <DayPicker
            mode="single"
            selected={value ?? undefined}
            onSelect={(date) => {
              if (date instanceof Date) {
                onChange(date);
                setOpen(false);
              }
            }}
            disabled={(date) => {
              if (minDate && date < minDate) return true;
              if (maxDate && date > maxDate) return true;
              return false;
            }}
            locale={es}
            numberOfMonths={1}
            classNames={{
              root: 'p-3',
              month: 'space-y-2',
              caption_label: 'font-medium text-slate-900',
              nav: 'flex items-center justify-between',
              button_next: 'p-1.5 rounded hover:bg-slate-100 text-slate-600 flex items-center justify-center w-7 h-7',
              button_previous: 'p-1.5 rounded hover:bg-slate-100 text-slate-600 flex items-center justify-center w-7 h-7',
              weekdays: 'grid grid-cols-7 gap-0.5',
              weekday: 'py-1.5 text-center text-xs font-medium text-slate-500 w-8 h-8 flex items-center justify-center',
              month_grid: 'grid grid-cols-7 gap-0.5',
              week: 'grid grid-cols-7',
              day: 'w-8 h-8 p-0 rounded-full flex items-center justify-center hover:bg-blue-50 text-slate-900 text-sm mx-auto aspect-square',
              outside: 'text-slate-300',
              disabled: 'text-slate-200 cursor-not-allowed',
              selected: 'bg-blue-600 text-white rounded-full',
              dropdown: 'px-2 py-1 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500',
            }}
          />
        </div>
      )}
    </div>
  );
}

function DatePickerRange({
  value,
  onChange,
  label,
  minDate,
  maxDate,
  disabled = false,
  required = false,
  error,
  placeholder = 'Seleccionar rango...',
}: DatePickerPropsRange) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ from?: Date; to?: Date } | undefined>(
    value ? { from: value.from, to: value.to } : undefined
  );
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

  const openPicker = () => {
    if (disabled) return;
    setDraft(value ? { from: value.from, to: value.to } : undefined);
    setOpen((v) => !v);
  };

  const displayValue = useMemo(() => {
    if (!value) return '';
    return `${format(value.from, 'dd MMM yyyy', { locale: es })} – ${format(value.to, 'dd MMM yyyy', { locale: es })}`;
  }, [value]);

  return (
    <div className="relative" ref={wrapperRef}>
      {label && (
        <label className="block text-sm font-medium text-slate-700 mb-1">
          {label} {required && <span className="text-red-500" aria-hidden="true">*</span>}
        </label>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={openPicker}
          disabled={disabled}
          className={`flex-1 px-4 py-2.5 text-left border rounded-lg bg-white transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
            disabled ? 'bg-slate-50 cursor-not-allowed text-slate-500' : 'cursor-pointer hover:bg-slate-50'
          } ${error ? 'border-red-500 focus:ring-red-500' : 'border-slate-300 focus:ring-blue-500'}`}
          aria-label={label || 'Rango de fechas'}
          aria-invalid={error ? 'true' : 'false'}
          aria-expanded={open}
        >
          <div className="flex items-center justify-between w-full">
            <span className={`flex-1 text-sm ${value ? 'text-slate-900' : 'text-slate-400'}`}>
              {displayValue || placeholder}
            </span>
            <svg className="w-5 h-5 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        </button>
        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(null); setDraft(undefined); }}
            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors rounded-lg"
            aria-label="Limpiar"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {error && (
        <p className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      {open && !disabled && (
        <div className="absolute z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg" style={{ minWidth: '320px', maxWidth: 'calc(100vw - 24px)' }}>
          <DayPicker
            mode="range"
            selected={draft as { from: Date; to?: Date } | undefined}
            onSelect={(range) => {
              setDraft(range ? { from: range.from, to: range.to } : undefined);
              if (range?.from && range?.to) {
                onChange({ from: range.from, to: range.to });
              }
            }}
            disabled={(date) => {
              if (minDate && date < minDate) return true;
              if (maxDate && date > maxDate) return true;
              return false;
            }}
            locale={es}
            numberOfMonths={1}
            classNames={{
              root: 'p-3',
              month: 'space-y-2',
              caption_label: 'font-medium text-slate-900',
              nav: 'flex items-center justify-between',
              button_next: 'p-1.5 rounded hover:bg-slate-100 text-slate-600 flex items-center justify-center w-7 h-7',
              button_previous: 'p-1.5 rounded hover:bg-slate-100 text-slate-600 flex items-center justify-center w-7 h-7',
              weekdays: 'grid grid-cols-7 gap-0.5',
              weekday: 'py-1.5 text-center text-xs font-medium text-slate-500 w-8 h-8 flex items-center justify-center',
              month_grid: 'w-full border-collapse',
              week: '',
              day: 'w-9 h-9 p-0 text-center text-sm',
              day_button: 'w-9 h-9 rounded-full hover:bg-blue-50 text-slate-900',
              outside: 'text-slate-300',
              disabled: 'text-slate-200 cursor-not-allowed',
              selected: 'bg-blue-600 text-white rounded-full',
              range_start: 'bg-blue-600 text-white rounded-full',
              range_end: 'bg-blue-600 text-white rounded-full',
              range_middle: 'bg-blue-50 text-blue-700 rounded-none',
            }}
          />

          <div className="p-3 border-t border-slate-100 flex justify-between items-center gap-2">
            <div className="flex-1">
              {draft?.from && (
                <p className="text-xs text-slate-500">
                  {draft.to
                    ? <>Del <strong>{format(draft.from, 'dd MMM yyyy', { locale: es })}</strong> al <strong>{format(draft.to, 'dd MMM yyyy', { locale: es })}</strong></>
                    : <>Desde <strong>{format(draft.from, 'dd MMM yyyy', { locale: es })}</strong> (elige fin)</>}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { onChange(null); setDraft(undefined); }}
                className="px-3 py-1.5 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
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

export function DatePicker(props: DatePickerProps) {
  if (props.mode === 'single') {
    return <DatePickerSingle {...props} />;
  }
  return <DatePickerRange {...props} />;
}