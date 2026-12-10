import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { LocalExpense } from '../lib/db';
import { Trash2, Check, X, Shield } from 'lucide-react';

interface AdminDashboardProps {
  roomId: string;
  currentUserId: string;
  members: any[];
  expenses: LocalExpense[];
  onRefresh: () => void;
}

export default function AdminDashboard({
  roomId,
  currentUserId,
  members,
  expenses,
  onRefresh
}: AdminDashboardProps) {
  const [newCategory, setNewCategory] = useState('');

  const logAudit = async (action: string, targetTable: string, targetId: string, details: object) => {
    await supabase.from('audit_logs').insert({
      room_id: roomId,
      actor_id: currentUserId,
      action,
      target_table: targetTable,
      target_id: targetId,
      details
    });
  };

  const handleMemberDecision = async (memberId: string, status: 'approved' | 'rejected') => {
    const { error } = await supabase
      .from('room_members')
      .update({ status })
      .eq('id', memberId)
      .eq('room_id', roomId);

    if (!error) {
      await logAudit(`MEMBER_${status.toUpperCase()}`, 'room_members', memberId, { status });
      onRefresh();
    }
  };

  const handleContributionUpdate = async (memberId: string, amount: number) => {
    if (amount < 0) return;
    const { error } = await supabase
      .from('room_members')
      .update({ monthly_contribution: amount })
      .eq('id', memberId)
      .eq('room_id', roomId);

    if (!error) {
      await logAudit('UPDATE_CONTRIBUTION', 'room_members', memberId, { amount });
      onRefresh();
    }
  };

  const handleDeleteExpense = async (expense: LocalExpense) => {
    if (!window.confirm(`Delete "${expense.title}" (${expense.amount})?`)) return;
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', expense.id)
      .eq('room_id', roomId);

    if (!error) {
      await logAudit('DELETE_EXPENSE', 'expenses', expense.id, {
        title: expense.title,
        amount: expense.amount
      });
      onRefresh();
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    const { data, error } = await supabase
      .from('categories')
      .insert({ room_id: roomId, name: newCategory.trim(), is_default: false })
      .select()
      .single();

    if (!error && data) {
      await logAudit('ADD_CATEGORY', 'categories', data.id, { name: newCategory.trim() });
      setNewCategory('');
      onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Shield className="w-5 h-5 text-emerald-600" />
        <h1 className="text-xl font-bold">Admin Control Center</h1>
      </div>

      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <h2 className="text-sm font-semibold mb-4">Room Members & Monthly Contributions</h2>
        <div className="space-y-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50"
            >
              <div>
                <p className="text-sm font-medium">{m.profiles?.full_name}</p>
                <p className="text-xs text-slate-500">
                  Role: {m.role.toUpperCase()} • Status: {m.status.toUpperCase()}
                </p>
              </div>

              {m.status === 'pending' ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleMemberDecision(m.id, 'approved')}
                    className="px-3 py-1.5 bg-emerald-600 text-white text-xs rounded-lg flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => handleMemberDecision(m.id, 'rejected')}
                    className="px-3 py-1.5 bg-red-600 text-white text-xs rounded-lg flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500">Contribution:</label>
                  <input
                    type="number"
                    defaultValue={m.monthly_contribution}
                    onBlur={(e) => handleContributionUpdate(m.id, parseFloat(e.target.value) || 0)}
                    className="w-28 px-2.5 py-1 text-sm border rounded-lg dark:bg-slate-800 dark:border-slate-700"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleAddCategory}
        className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex gap-3"
      >
        <input
          type="text"
          placeholder="Add custom expense category..."
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          className="flex-1 px-3.5 py-2 text-sm border rounded-xl dark:bg-slate-800 dark:border-slate-700"
        />
        <button type="submit" className="px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-xl">
          Add Category
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <h2 className="text-sm font-semibold mb-4">Expense Audit & Deletion (Admin Only)</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {expenses.map((exp) => (
            <div key={exp.id} className="py-2.5 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{exp.title}</p>
                <p className="text-xs text-slate-500">
                  {exp.expense_date} • {exp.category_name} • Added by {exp.added_by_name}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold text-sm">{Number(exp.amount).toFixed(2)}</span>
                <button
                  onClick={() => handleDeleteExpense(exp)}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                  title="Delete Expense"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
