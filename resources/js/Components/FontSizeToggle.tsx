import React, { useEffect, useState } from 'react';

export type FontSizeMode = 'small' | 'medium' | 'large';

const STORAGE_KEY = 'ems_font_size';

const OPTIONS: Array<{ value: FontSizeMode; label: string; title: string }> = [
    { value: 'small', label: 'S', title: 'Small text (Default)' },
    { value: 'medium', label: 'M', title: 'Medium text (112.5%)' },
    { value: 'large', label: 'L', title: 'Large text (125% — Accessibility)' },
];

export default function FontSizeToggle() {
    const [fontSize, setFontSize] = useState<FontSizeMode>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem(STORAGE_KEY) as FontSizeMode | null;
            if (saved === 'small' || saved === 'medium' || saved === 'large') {
                return saved;
            }
        }
        return 'small';
    });

    useEffect(() => {
        const root = document.documentElement;
        root.setAttribute('data-font-size', fontSize);
        localStorage.setItem(STORAGE_KEY, fontSize);
    }, [fontSize]);

    return (
        <div
            role="group"
            aria-label="System text size"
            className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-0.5 shadow-sm"
        >
            <span className="px-1.5 text-[0.625rem] font-bold text-slate-400 dark:text-slate-500 select-none hidden sm:inline" aria-hidden="true">
                Aa
            </span>
            {OPTIONS.map((opt) => {
                const active = fontSize === opt.value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFontSize(opt.value)}
                        title={opt.title}
                        aria-label={opt.title}
                        aria-pressed={active}
                        className={`px-2 py-1 rounded-lg text-[0.6875rem] font-bold leading-none transition focus:outline-none ${
                            active
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        {opt.label}
                    </button>
                );
            })}
        </div>
    );
}
