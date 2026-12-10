import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { LocalExpense } from '../lib/db';

interface DashboardProps {
  expenses: LocalExpense[];
  totalContribution: number;
  memberCount: number;
  currency?: string;
}

const COLORS = ['#059669', '#0284c7', '#d97706', '#7c3aed', '#db2777', '#475569'];

export default function Dashboard({
  expenses,
  totalContribution,
  memberCount,
  currency = '₹'
}: DashboardProps) {
  const currentMonth = new Date().toISOString().slice(0, 7);

  const monthlyExpenses = useMemo(
    () => expenses.filter((e) => e.expense_date.startsWith(currentMonth)),
    [expenses, currentMonth]
  );

  const totalSpent = useMemo(
    () => monthlyExpenses.reduce((sum, item) => sum + Number(item.amount), 0),
    [monthlyExpenses]
  );

  const remainingBalance = totalContribution - totalSpent;

  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    monthlyExpenses.forEach((e) => {
      map[e.category_name] = (map[e.category_name] || 0) + Number(e.amount);
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [monthlyExpenses]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Monthly Contribution</p>
          <p className="text-2xl font-bold mt-1">{currency}{totalContribution.toFixed(2)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Monthly Expenses</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{currency}{totalSpent.toFixed(2)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Remaining Balance</p>
          <p className={`text-2xl font-bold mt-1 ${remainingBalance < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
            {currency}{remainingBalance.toFixed(2)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Active Members</p>
          <p className="text-2xl font-bold mt-1">{memberCount}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Category-Wise Spending ({currentMonth})</h2>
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
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold mb-4">Recent Transactions</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {monthlyExpenses.slice(0, 6).map((exp) => (
              <div key={exp.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{exp.title}</p>
                  <p className="text-xs text-slate-500">
                    {exp.category_name} • {exp.expense_date} • {exp.added_by_name}
                    {exp.sync_status === 'pending' && ' (Offline Queued)'}
                  </p>
                </div>
                <span className="font-semibold text-sm">{currency}{Number(exp.amount).toFixed(2)}</span>
              </div>
            ))}
            {monthlyExpenses.length === 0 && (
              <p className="text-sm text-slate-400 py-8 text-center">No expenses recorded this month.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
