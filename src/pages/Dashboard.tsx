import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Plus, HelpCircle, X, Receipt, Users, Wallet, TrendingDown } from 'lucide-react';
import { LocalExpense } from '../lib/db';

interface DashboardProps {
  expenses: LocalExpense[];
  totalContribution: number;
  memberContributionTotal?: number;
  carryForwardBalance?: number;
  memberCount: number;
  userName?: string;
  roomName?: string;
  currency?: string;
}

const COLORS = ['#0f766e', '#0369a1', '#b45309', '#4338ca', '#be185d', '#475569'];

function getEnglishTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Good evening';
}

export default function Dashboard({
  expenses,
  totalContribution,
  memberContributionTotal,
  carryForwardBalance = 0,
  memberCount,
  userName,
  roomName,
  currency = '₹'
}: DashboardProps) {
  const [showGuide, setShowGuide] = useState(false);

  const formattedToday = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
      }),
    []
  );

  const firstName = useMemo(() => {
    const clean = (userName || '').trim();
    if (!clean) return 'there';
    return clean.split(/\s+/)[0];
  }, [userName]);

  const greeting = useMemo(() => getEnglishTimeGreeting(), []);

  // `expenses` passed from App.tsx is already scoped to the active monthly cycle
  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + Number(item.amount), 0),
    [expenses]
  );

  const remainingBalance = Math.max(0, totalContribution - totalSpent);
  const spentPercent =
    totalContribution > 0 ? Math.min(100, Math.round((totalSpent / totalContribution) * 100)) : 0;

  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach((e) => {
      map[e.category_name] = (map[e.category_name] || 0) + Number(e.amount);
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [expenses]);

  return (
    <div className="space-y-6">
      {/* Header with Time-Based English Greeting & Primary Action */}
      <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {formattedToday}
              {roomName ? ` • ${roomName}` : ''}
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-0.5">
              {greeting}, {firstName}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {remainingBalance > 0
                ? `You have ${currency}${remainingBalance.toFixed(2)} left in the shared room fund.`
                : `Room fund limit reached (${currency}0.00 remaining).`}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className="px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl flex items-center gap-1.5 transition"
            >
              <HelpCircle className="w-4 h-4 text-slate-500" />
              <span>How it works</span>
            </button>
            <Link
              to="/add"
              className="px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-xl flex items-center gap-1.5 shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Expense</span>
            </Link>
          </div>
        </div>

        {/* Collapsible Plain-English Quick Guide */}
        {showGuide && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-start justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl">
              <div className="grid sm:grid-cols-3 gap-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">1. Shared Room Pool</p>
                  <p>
                    Everyone’s monthly contribution plus any carried-forward balance goes into one shared pool.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">2. Log Purchases & Photos</p>
                  <p>
                    Tap <strong>Add Expense</strong> whenever you buy groceries, gas, or supplies up to the available fund limit.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white mb-1">3. Automatic Carry-Forward</p>
                  <p>
                    When the Admin starts a new month, any remaining balance carries forward while past bills stay in History.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close guide"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Room Fund</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-xl sm:text-2xl font-semibold tabular-nums text-slate-900 dark:text-white mt-2">
            {currency}{totalContribution.toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            {carryForwardBalance > 0 && memberContributionTotal !== undefined
              ? `${currency}${memberContributionTotal.toFixed(0)} + ${currency}${carryForwardBalance.toFixed(0)} prev`
              : 'Total available pool'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total Spent</span>
            <TrendingDown className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-500 mt-2">
            {currency}{totalSpent.toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {totalContribution > 0 ? `${spentPercent}% of fund used` : `${expenses.length} entries`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Remaining</span>
            <Receipt className="w-4 h-4 text-teal-600" />
          </div>
          <p
            className={`text-xl sm:text-2xl font-semibold tabular-nums mt-2 ${
              remainingBalance <= 0 ? 'text-red-600' : 'text-teal-700 dark:text-teal-400'
            }`}
          >
            {currency}{remainingBalance.toFixed(2)}
          </p>
          {totalContribution > 0 && (
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
              <div
                className={`h-full rounded-full transition-all ${
                  remainingBalance <= 0 ? 'bg-red-500' : 'bg-teal-600'
                }`}
                style={{ width: `${spentPercent}%` }}
              />
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Roommates</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-xl sm:text-2xl font-semibold tabular-nums text-slate-900 dark:text-white mt-2">
            {memberCount}
          </p>
          <Link to="/rooms" className="inline-block text-[11px] text-teal-700 dark:text-teal-400 hover:underline mt-1">
            Invite or switch room
          </Link>
        </div>
      </div>

      {/* Charts & Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Spending by Category (Current Cycle)
            </h2>
          </div>
          {categoryData.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => `${currency}${val.toFixed(2)}`} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {categoryData.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm text-slate-500">No category breakdown yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Add your first room expense to see where the shared fund goes.
              </p>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Purchases</h2>
            <Link to="/history" className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {expenses.slice(0, 6).map((exp: any) => (
              <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {exp.image_url ? (
                    <img
                      src={exp.image_url}
                      alt={exp.title}
                      className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                      {(exp.title || '?').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{exp.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {exp.category_name} • {exp.expense_date} • {exp.added_by_name}
                      {exp.sync_status === 'pending' && ' • Offline'}
                    </p>
                  </div>
                </div>
                <span className="font-semibold tabular-nums text-sm text-slate-900 dark:text-white shrink-0">
                  {currency}{Number(exp.amount).toFixed(2)}
                </span>
              </div>
            ))}
            {expenses.length === 0 && (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500">No purchases recorded in this cycle yet.</p>
                <Link
                  to="/add"
                  className="inline-flex items-center gap-1.5 mt-3 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Record your first purchase
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
