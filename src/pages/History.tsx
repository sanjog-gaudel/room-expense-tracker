import React, { useState, useMemo } from 'react';
import { LocalExpense } from '../lib/db';
import { exportExpensesToCSV } from '../lib/exportUtils';
import { Download, Printer, Search } from 'lucide-react';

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Transaction History & Reports</h1>
        <div className="flex gap-2">
          <button
            onClick={() => exportExpensesToCSV(filtered, roomName, totalContribution)}
            className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-medium rounded-xl flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-slate-800 text-white text-xs font-medium rounded-xl flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Print / PDF
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search title or member..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border rounded-xl dark:bg-slate-800 dark:border-slate-700"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm border rounded-xl dark:bg-slate-800 dark:border-slate-700"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value as any)}
          className="px-3 py-2 text-sm border rounded-xl dark:bg-slate-800 dark:border-slate-700"
        >
          <option value="MONTHLY">This Month</option>
          <option value="WEEKLY">Last 7 Days</option>
          <option value="DAILY">Today</option>
          <option value="ALL">All Time</option>
        </select>
      </div>

      <div className="bg-emerald-50 dark:bg-emerald-950/40 p-3.5 rounded-xl flex justify-between text-sm font-medium">
        <span>Showing {filtered.length} records</span>
        <span>Filtered Total: {currency}{filteredTotal.toFixed(2)}</span>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.map((exp) => (
          <div key={exp.id} className="p-4 flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">{exp.title}</p>
              <p className="text-xs text-slate-500">
                {exp.expense_date} • {exp.category_name} • By {exp.added_by_name}
              </p>
              {exp.description && <p className="text-xs text-slate-400 mt-0.5">{exp.description}</p>}
            </div>
            <span className="font-bold text-sm">{currency}{Number(exp.amount).toFixed(2)}</span>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="p-8 text-center text-sm text-slate-400">No matching transactions found.</p>
        )}
      </div>
    </div>
  );
}
