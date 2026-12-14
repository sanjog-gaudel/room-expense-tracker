import React, { useState, useMemo } from 'react';
import { LocalExpense } from '../lib/db';
import { exportExpensesToCSV } from '../lib/exportUtils';
import { Download, Printer, Search, Image as ImageIcon, X } from 'lucide-react';

interface HistoryProps {
  expenses: LocalExpense[];
  roomName: string;
  totalContribution: number;
  currency?: string;
}

export default function History({ expenses, roomName, totalContribution, currency = '₹' }: HistoryProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [periodFilter, setPeriodFilter] = useState<'ALL' | 'DAILY' | 'WEEKLY' | 'MONTHLY'>('MONTHLY');
  const [previewItem, setPreviewItem] = useState<LocalExpense | null>(null);

  const filtered = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const monthStr = today.toISOString().slice(0, 7);
    const weekAgo = new Date(today.getTime() - 7 * 86400000).toISOString().slice(0, 10);

    return expenses.filter((e) => {
      if (categoryFilter !== 'ALL' && e.category_name !== categoryFilter) return false;
      if (periodFilter === 'DAILY' && e.expense_date !== todayStr) return false;
      if (periodFilter === 'WEEKLY' && e.expense_date < weekAgo) return false;
      if (periodFilter === 'MONTHLY' && !e.expense_date.startsWith(monthStr)) return false;
      if (
        search &&
        !e.title.toLowerCase().includes(search.toLowerCase()) &&
        !(e.added_by_name || '').toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, search, categoryFilter, periodFilter]);

  const categories = useMemo(() => Array.from(new Set(expenses.map((e) => e.category_name))), [expenses]);
  const filteredTotal = useMemo(() => filtered.reduce((s, e) => s + Number(e.amount), 0), [filtered]);

  return (
    <div className="space-y-4">
      {/* Header & Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Transaction History & Reports
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Search purchases, view attached item photos, or export a statement.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => exportExpensesToCSV(filtered, roomName, totalContribution)}
            className="px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium rounded-xl flex items-center gap-1.5 transition"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium rounded-xl flex items-center gap-1.5 transition"
          >
            <Printer className="w-4 h-4" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid sm:grid-cols-3 gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search title or member..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value as any)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
        >
          <option value="MONTHLY">This Month</option>
          <option value="WEEKLY">Last 7 Days</option>
          <option value="DAILY">Today</option>
          <option value="ALL">All Time</option>
        </select>
      </div>

      {/* Summary Strip */}
      <div className="bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-900/60 text-teal-900 dark:text-teal-200 p-3.5 rounded-xl flex justify-between text-xs sm:text-sm font-medium">
        <span>Showing {filtered.length} records</span>
        <span className="tabular-nums">
          Filtered Total: {currency}{filteredTotal.toFixed(2)}
        </span>
      </div>

      {/* Expense List with Item & Receipt Thumbnails */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.map((exp) => (
          <div key={exp.id} className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {exp.image_url ? (
                <button
                  type="button"
                  onClick={() => setPreviewItem(exp)}
                  title="Tap to view photo"
                  className="relative group w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <img
                    src={exp.image_url}
                    alt={exp.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </button>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sm font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                  {(exp.title || '?').charAt(0).toUpperCase()}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm text-slate-900 dark:text-white truncate">{exp.title}</p>
                  {exp.image_url && (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(exp)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline shrink-0"
                    >
                      <ImageIcon className="w-3 h-3" /> Photo
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {exp.expense_date} • {exp.category_name} • By {exp.added_by_name}
                  {exp.sync_status === 'pending' && ' • Offline'}
                </p>
                {exp.description && (
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{exp.description}</p>
                )}
              </div>
            </div>

            <span className="font-semibold tabular-nums text-sm text-slate-900 dark:text-white shrink-0">
              {currency}{Number(exp.amount).toFixed(2)}
            </span>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="p-8 text-center text-sm text-slate-400">No matching transactions found.</p>
        )}
      </div>

      {/* Full-Size Photo / Receipt Lightbox Modal */}
      {previewItem && previewItem.image_url && (
        <div
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {previewItem.title}
                </p>
                <p className="text-xs text-slate-500">
                  {currency}{Number(previewItem.amount).toFixed(2)} • {previewItem.expense_date} • By {previewItem.added_by_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close image preview"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[70vh] overflow-hidden">
              <img
                src={previewItem.image_url}
                alt={previewItem.title}
                className="w-full h-auto max-h-[70vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
