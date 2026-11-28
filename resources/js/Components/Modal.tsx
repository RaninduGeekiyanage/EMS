import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

interface ModalProps {
    open: boolean;
    onClose: () => void;
    title?: React.ReactNode;
    subtitle?: React.ReactNode;
    size?: ModalSize;
    footer?: React.ReactNode;
    children: React.ReactNode;
    closeOnBackdrop?: boolean;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
    sm: 'max-w-sm sm:max-w-md',
    md: 'max-w-md md:max-w-xl xl:max-w-2xl',
    lg: 'max-w-lg md:max-w-2xl xl:max-w-4xl',
    xl: 'max-w-xl md:max-w-3xl xl:max-w-5xl 2xl:max-w-6xl',
};

export default function Modal({
    open,
    onClose,
    title,
    subtitle,
    size = 'md',
    footer,
    children,
    closeOnBackdrop = true,
}: ModalProps) {
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
            onClick={closeOnBackdrop ? onClose : undefined}
        >
            <div
                className={`w-full ${SIZE_CLASSES[size]} max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100`}
                onClick={(e) => e.stopPropagation()}
            >
                {(title || subtitle) && (
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0 bg-slate-50/80 dark:bg-slate-900/95">
                        <div className="min-w-0">
                            {title && (
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                    {title}
                                </h3>
                            )}
                            {subtitle && (
                                <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition shrink-0"
                            aria-label="Close modal"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
                    {children}
                </div>

                {footer && (
                    <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/95 flex flex-wrap items-center justify-end gap-2 shrink-0">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
