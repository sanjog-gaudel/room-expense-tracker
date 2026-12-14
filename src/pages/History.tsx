import React, { useState, useMemo } from 'react';
import { LocalExpense } from '../lib/db';
import { exportExpensesToCSV } from '../lib/exportUtils';
import { Download, Printer, Search, Image as ImageIcon, X, PieChart } from 'lucide-react';

interface HistoryProps {
  expenses: LocalExpense[];
  roomName: string;
  totalContribution: number;
  cycleStartedAt?: string | null;
  currency?: string;
}

// Formats YYYY-MM-DD into dd/mm/yy and dd/mm/yyyy for display & search matching
function formatToDdMmYy(isoDate: string): string {
  const parts = (isoDate || '').slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const [yyyy, mm, dd] = parts;
  return `${dd}/${mm}/${yyyy.slice(-2)}`;
}

function formatMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (isNaN(d.getTime())) return yyyyMm;
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export default function History({
  expenses,
  roomName,
  totalContribution,
  cycleStartedAt,
  currency = '₹'
}: HistoryProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [periodFilter, setPeriodFilter] = useState<string>('CURRENT_CYCLE');
  const [previewItem, setPreviewItem] = useState<LocalExpense | null>(null);

  // Distinct calendar months present in expense history (e.g., 2026-12, 2026-11)
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach((e) => {
      if (e.expense_date && e.expense_date.length >= 7) {
        set.add(e.expense_date.slice(0, 7));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const previousCalendarMonth = useMemo(() => {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const yyyy = prev.getFullYear();
    const mm = String(prev.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
  }, []);

  const filtered = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const currentMonthStr = today.toISOString().slice(0, 7);
    const weekAgo = new Date(today.getTime() - 7 * 86400000).toISOString().slice(0, 10);
    const q = search.trim().toLowerCase();

    return expenses.filter((e) => {
      if (categoryFilter !== 'ALL' && e.category_name !== categoryFilter) return false;

      if (periodFilter === 'CURRENT_CYCLE') {
        if (cycleStartedAt) {
          const cycleStartMs = new Date(cycleStartedAt).getTime();
          const createdMs = e.created_at ? new Date(e.created_at).getTime() : NaN;
          if (!isNaN(cycleStartMs)) {
            if (!isNaN(createdMs) ? createdMs < cycleStartMs : e.expense_date < cycleStartedAt.slice(0, 10)) {
              return false;
            }
          }
        } else if (!e.expense_date.startsWith(currentMonthStr)) {
          return false;
        }
      } else if (periodFilter === 'PREVIOUS_MONTH') {
        if (!e.expense_date.startsWith(previousCalendarMonth)) return false;
      } else if (periodFilter === 'DAILY') {
        if (e.expense_date !== todayStr) return false;
      } else if (periodFilter === 'WEEKLY') {
        if (e.expense_date < weekAgo) return false;
      } else if (periodFilter.startsWith('MONTH:')) {
        const targetMonth = periodFilter.replace('MONTH:', '');
        if (!e.expense_date.startsWith(targetMonth)) return false;
      }

      if (q) {
        const ddMmYy = formatToDdMmYy(e.expense_date).toLowerCase();
        const ddMmYyyy = `${ddMmYy.slice(0, 6)}${(e.expense_date || '').slice(0, 4)}`;
        const matchesTitle = (e.title || '').toLowerCase().includes(q);
        const matchesMember = (e.added_by_name || '').toLowerCase().includes(q);
        const matchesCategory = (e.category_name || '').toLowerCase().includes(q);
        const matchesDate =
          ddMmYy.includes(q) || ddMmYyyy.includes(q) || (e.expense_date || '').includes(q);

        if (!matchesTitle && !matchesMember && !matchesCategory && !matchesDate) {
          return false;
        }
      }

      return true;
    });
  }, [expenses, search, categoryFilter, periodFilter, cycleStartedAt, previousCalendarMonth]);

  const categories = useMemo(
    () => Array.from(new Set(expenses.map((e) => e.category_name))),
    [expenses]
  );

  const filteredTotal = useMemo(
    () => filtered.reduce((s, e) => s + Number(e.amount), 0),
    [filtered]
  );

  // Category-wise breakdown for whichever month/cycle is currently selected
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach((e) => {
      map[e.category_name] = (map[e.category_name] || 0) + Number(e.amount);
    });
    return Object.entries(map)
      .map(([name, total]) => ({
        name,
        total,
        percent: filteredTotal > 0 ? Math.round((total / filteredTotal) * 100) : 0
      }))
      .sort((a, b) => b.total - a.total);
  }, [filtered, filteredTotal]);

  const selectedPeriodTitle = useMemo(() => {
    if (periodFilter === 'CURRENT_CYCLE') return 'Current Active Cycle';
    if (periodFilter === 'PREVIOUS_MONTH') return formatMonthLabel(previousCalendarMonth);
    if (periodFilter === 'DAILY') return 'Today';
    if (periodFilter === 'WEEKLY') return 'Last 7 Days';
    if (periodFilter === 'ALL') return 'All Time';
    if (periodFilter.startsWith('MONTH:')) {
      return formatMonthLabel(periodFilter.replace('MONTH:', ''));
    }
    return 'Selected Period';
  }, [periodFilter, previousCalendarMonth]);

  return (
    <div className="space-y-4">
      {/* Header & Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Transaction History & Monthly Reports
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare category spending across months, search by date (dd/mm/yy) or roommate, and export reports.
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

      {/* Filters (Search with dd/mm/yy, Category, and Month/Cycle Selector) */}
      <div className="grid sm:grid-cols-3 gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search item, member, or dd/mm/yy..."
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
          onChange={(e) => setPeriodFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
        >
          <option value="CURRENT_CYCLE">Current Active Cycle</option>
          <option value="PREVIOUS_MONTH">Previous Month ({formatMonthLabel(previousCalendarMonth)})</option>
          <option value="WEEKLY">Last 7 Days</option>
          <option value="DAILY">Today</option>
          <option value="ALL">All Time (All Months)</option>
          {availableMonths.length > 0 && (
            <optgroup label="By Specific Month">
              {availableMonths.map((ym) => (
                <option key={ym} value={`MONTH:${ym}`}>
                  {formatMonthLabel(ym)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {/* Selected Month / Cycle Total Banner */}
      <div className="bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-900/60 text-teal-900 dark:text-teal-200 p-4 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-medium">
        <span>
          {selectedPeriodTitle} • {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
        </span>
        <span className="tabular-nums font-bold">
          Total Spent: {currency}{filteredTotal.toFixed(2)}
        </span>
      </div>

      {/* Category-Wise Breakdown for the Selected Month / Period */}
      {categoryBreakdown.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <PieChart className="w-3.5 h-3.5 text-teal-700" /> Category Breakdown ({selectedPeriodTitle})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {categoryBreakdown.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() =>
                  setCategoryFilter((prev) => (prev === item.name ? 'ALL' : item.name))
                }
                className={`p-2.5 rounded-xl border text-left transition ${
                  categoryFilter === item.name
                    ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/40'
                    : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                    {item.name}
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">{item.percent}%</span>
                </div>
                <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {currency}{item.total.toFixed(2)}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Expense List with dd/mm/yy Date & Item Thumbnails */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.map((exp) => {
          const formattedDate = formatToDdMmYy(exp.expense_date);
          return (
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
                    {formattedDate} • {exp.category_name} • By {exp.added_by_name}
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
          );
        })}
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
                  {currency}{Number(previewItem.amount).toFixed(2)} • {formatToDdMmYy(previewItem.expense_date)} • By {previewItem.added_by_name}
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
