import { useState, useRef, useEffect, useMemo } from 'react';

export interface SearchableOption {
  id: number;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  options: SearchableOption[];
  value: number | null;
  onChange: (id: number | null) => void;
  placeholder?: string;
  nullLabel?: string;
  className?: string;
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Buscar...',
  nullLabel = 'Seleccionar...',
  className = '',
}: SearchableSelectProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.id === value);

  const filtered = useMemo(() => {
    if (!query.trim()) return options;
    const q = normalizeText(query);
    return options.filter(
      (o) =>
        normalizeText(o.label).includes(q) ||
        (o.sublabel && normalizeText(o.sublabel).includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlightIndex(-1);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        listRef.current &&
        !listRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const selectOption = (id: number | null) => {
    onChange(id);
    setIsOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightIndex((prev) => Math.min(prev + 1, filtered.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightIndex((prev) => Math.max(prev - 1, -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightIndex >= 0 && highlightIndex < filtered.length) {
          selectOption(filtered[highlightIndex].id);
        } else if (highlightIndex === -1 && query.trim()) {
          setIsOpen(false);
          setQuery('');
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setQuery('');
        break;
    }
  };

  return (
    <div className={`relative ${className}`}>
      <div
        className="w-full p-3 border border-slate-300 rounded-lg bg-white cursor-text flex items-center justify-between"
        onClick={() => {
          inputRef.current?.focus();
          setIsOpen(true);
        }}
      >
        {isOpen ? (
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={selectedOption ? selectedOption.label : placeholder}
            className="flex-1 outline-none text-sm text-slate-800 bg-transparent"
            autoFocus
          />
        ) : (
          <span className="flex-1 text-sm truncate">
            {selectedOption ? (
              <span className="text-slate-800">
                {selectedOption.label}
                {selectedOption.sublabel && (
                  <span className="text-slate-400 ml-1.5 text-xs">
                    {selectedOption.sublabel}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-slate-400">{nullLabel}</span>
            )}
          </span>
        )}
        <svg
          className={`w-4 h-4 text-slate-400 ml-2 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {isOpen && (
        <div
          ref={listRef}
          className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-auto"
        >
          {nullLabel && (
            <button
              type="button"
              onClick={() => selectOption(null)}
              className={`w-full text-left px-3 py-2.5 text-sm border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                value === null ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-500'
              }`}
            >
              {nullLabel}
            </button>
          )}
          {filtered.length === 0 ? (
            <div className="px-3 py-2.5 text-sm text-slate-400 italic">
              Sin resultados
            </div>
          ) : (
            filtered.map((option, i) => (
              <button
                key={option.id}
                type="button"
                onClick={() => selectOption(option.id)}
                className={`w-full text-left px-3 py-2.5 text-sm hover:bg-slate-50 transition-colors ${
                  i === highlightIndex ? 'bg-slate-100' : ''
                } ${value === option.id ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700'}`}
              >
                <span>{option.label}</span>
                {option.sublabel && (
                  <span className="text-slate-400 ml-1.5 text-xs">{option.sublabel}</span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
