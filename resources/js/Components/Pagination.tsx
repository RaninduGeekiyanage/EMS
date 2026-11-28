import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface ClientPaginationProps {
    total: number;
    page: number;
    perPage: number;
    onPageChange: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;
    perPageOptions?: number[];
    className?: string;
}

export function useClientPagination<T>(items: T[], defaultPerPage = 15) {
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(defaultPerPage);

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));

    useEffect(() => {
        if (page > totalPages) {
            setPage(totalPages);
        }
    }, [page, totalPages]);

    const paginatedItems = useMemo(() => {
        const start = (page - 1) * perPage;
        return items.slice(start, start + perPage);
    }, [items, page, perPage]);

    return {
        page,
        setPage,
        perPage,
        setPerPage: (next: number) => {
            setPerPage(next);
            setPage(1);
        },
        total,
        totalPages,
        paginatedItems,
    };
}

export default function Pagination({
    total,
    page,
    perPage,
    onPageChange,
    onPerPageChange,
    perPageOptions = [10, 15, 25, 50],
    className = '',
}: ClientPaginationProps) {
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    if (total === 0) return null;

    const from = (page - 1) * perPage + 1;
    const to = Math.min(total, page * perPage);

    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, page - Math.floor(maxButtons / 2));
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
        start = Math.max(1, end - maxButtons + 1);
    }
    for (let i = start; i <= end; i++) pages.push(i);

    return (
        <div
            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 text-[0.6875rem] text-slate-600 dark:text-slate-400 ${className}`}
        >
            <div className="flex items-center gap-2">
                <span>
                    Showing <strong className="text-slate-900 dark:text-white">{from}</strong>–
                    <strong className="text-slate-900 dark:text-white">{to}</strong> of{' '}
                    <strong className="text-slate-900 dark:text-white">{total}</strong>
                </span>
                {onPerPageChange && (
                    <select
                        value={perPage}
                        onChange={(e) => onPerPageChange(Number(e.target.value))}
                        className="h-7 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 px-1.5 text-[0.6875rem] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        aria-label="Rows per page"
                    >
                        {perPageOptions.map((opt) => (
                            <option key={opt} value={opt}>
                                {opt} / page
                            </option>
                        ))}
                    </select>
                )}
            </div>

            {totalPages > 1 && (
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => onPageChange(page - 1)}
                        className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition"
                        aria-label="Previous page"
                    >
                        <ChevronLeft className="w-3.5 h-3.5" />
                    </button>

                    {pages.map((p) => (
                        <button
                            key={p}
                            type="button"
                            onClick={() => onPageChange(p)}
                            className={`min-w-[26px] h-6 px-1.5 rounded-md font-semibold transition ${
                                p === page
                                    ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500/40'
                                    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            {p}
                        </button>
                    ))}

                    <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => onPageChange(page + 1)}
                        className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition"
                        aria-label="Next page"
                    >
                        <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}
        </div>
    );
}
