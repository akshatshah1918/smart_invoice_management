import React, { useMemo, useState } from 'react';

export type Column<T> = {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
};

type Props<T> = {
  columns: Column<T>[];
  data: T[];
  total?: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  searchableFields?: (keyof T)[];
  onSearchChange?: (value: string) => void;
  showArchived: boolean;
  onShowArchivedChange: (value: boolean) => void;
  actions?: (row: T) => React.ReactNode;
};

export function DataTable<T extends { id: number }>({
  columns,
  data,
  total,
  page = 1,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  searchableFields,
  onSearchChange,
  showArchived,
  onShowArchivedChange,
  actions
}: Props<T>) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search || !searchableFields) return data;
    const lower = search.toLowerCase();
    return data.filter((row) =>
      searchableFields.some((field) => {
        const val = row[field];
        if (val == null) return false;
        return String(val).toLowerCase().includes(lower);
      })
    );
  }, [data, search, searchableFields]);

  const pageCount = total ? Math.ceil(total / pageSize) : 1;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-100">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            onSearchChange?.(e.target.value);
          }}
          placeholder="Search..."
          className="w-full sm:w-64 px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
        />
        <label className="inline-flex items-center gap-2 text-xs text-slate-500">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => onShowArchivedChange(e.target.checked)}
            className="rounded border-slate-300 text-primary-500 focus:ring-primary-500"
          />
          Show archived
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50/80">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-2 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide"
                >
                  {col.header}
                </th>
              ))}
              {actions && (
                <th className="px-4 py-2 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-2 align-middle text-slate-700">
                    {col.render ? col.render(row) : (row as any)[col.key]}
                  </td>
                ))}
                {actions && (
                  <td className="px-4 py-2 text-right align-middle">
                    <div className="inline-flex items-center gap-1">
                      {actions(row)}
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + (actions ? 1 : 0)}
                  className="px-4 py-8 text-center text-sm text-slate-400"
                >
                  No records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {(total != null && total > 0) && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              Page {page} of {pageCount}
            </span>
            {onPageSizeChange && (
              <label className="inline-flex items-center gap-1.5">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  className="px-2 py-1 rounded border border-slate-200 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-primary-300"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </label>
            )}
          </div>
          <div className="inline-flex rounded-md border border-slate-200 overflow-hidden">
            <button
              disabled={page <= 1}
              onClick={() => onPageChange && onPageChange(page - 1)}
              className="px-3 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
            >
              Prev
            </button>
            <button
              disabled={page >= pageCount}
              onClick={() => onPageChange && onPageChange(page + 1)}
              className="px-3 py-1.5 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

