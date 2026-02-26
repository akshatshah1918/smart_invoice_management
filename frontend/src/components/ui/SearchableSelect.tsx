import React, { useState, useRef, useEffect, useMemo } from 'react';

type Option = { label: string; value: string };

type Props = {
    label: string;
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    required?: boolean;
    error?: string;
    disabled?: boolean;
};

export const SearchableSelect: React.FC<Props> = ({
    label,
    options,
    value,
    onChange,
    placeholder = 'Select...',
    required,
    error,
    disabled,
}) => {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const ref = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const filtered = useMemo(() => {
        if (!query) return options;
        const q = query.toLowerCase();
        return options.filter((o) => o.label.toLowerCase().includes(q));
    }, [options, query]);

    const selectedLabel = options.find((o) => o.value === value)?.label ?? '';

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
                setQuery('');
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    return (
        <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">
                {label}
                {required && <span className="text-red-500 ml-0.5">*</span>}
            </label>
            <div ref={ref} className="relative">
                <input
                    ref={inputRef}
                    type="text"
                    disabled={disabled}
                    className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400 bg-white ${error ? 'border-red-300' : 'border-slate-200'
                        } ${disabled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : ''}`}
                    placeholder={placeholder}
                    value={open ? query : selectedLabel}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        if (!open) setOpen(true);
                    }}
                    onFocus={() => {
                        setOpen(true);
                        setQuery('');
                    }}
                    readOnly={disabled}
                />
                <svg
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                {open && !disabled && (
                    <div className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {filtered.length === 0 ? (
                            <div className="px-3 py-2 text-xs text-slate-400">No results</div>
                        ) : (
                            filtered.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    className={`w-full text-left px-3 py-2 text-sm hover:bg-primary-50 transition-colors ${opt.value === value ? 'bg-primary-50 text-primary-700 font-medium' : 'text-slate-700'
                                        }`}
                                    onClick={() => {
                                        onChange(opt.value);
                                        setOpen(false);
                                        setQuery('');
                                    }}
                                >
                                    {opt.label}
                                </button>
                            ))
                        )}
                    </div>
                )}
            </div>
            {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
    );
};
