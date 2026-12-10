import React, { useState } from 'react';
import { queueOrSyncExpense } from '../lib/syncEngine';
import { PlusCircle, CheckCircle2 } from 'lucide-react';

interface AddExpenseProps {
  roomId: string;
  userId: string;
  userName: string;
  categories: { id: string; name: string }[];
  onAdded: () => void;
}

export default function AddExpense({ roomId, userId, userName, categories, onAdded }: AddExpenseProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'Food');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numericAmount) || numericAmount <= 0) return;

    const newId = crypto.randomUUID();
    await queueOrSyncExpense({
      id: newId,
      idempotency_key: newId,
      room_id: roomId,
      category_name: category,
      title: title.trim(),
      amount: numericAmount,
      expense_date: expenseDate,
      description: description.trim() || undefined,
      added_by: userId,
      added_by_name: userName,
      created_at: new Date().toISOString()
    });

    setTitle('');
    setAmount('');
    setDescription('');
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
    onAdded();
  };

  return (
    <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
      <h1 className="text-lg font-bold mb-4 flex items-center gap-2">
        <PlusCircle className="w-5 h-5 text-emerald-600" /> Record New Expense
      </h1>

      {savedBanner && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> Expense saved! Syncs automatically across devices.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Expense Title *</label>
          <input
            type="text"
            required
            placeholder="e.g., Rice Bag, Electricity Bill"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Amount *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
            >
              {(categories.length ? categories : [{ id: '1', name: 'Food' }, { id: '2', name: 'Groceries' }, { id: '3', name: 'Rent' }, { id: '4', name: 'Other' }]).map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Date *</label>
          <input
            type="date"
            required
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            className="w-full px-3.5 py-2.5 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Notes / Description (Optional)</label>
          <textarea
            rows={2}
            placeholder="Quantity, shop name, or split notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2 border rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700"
          />
        </div>

        <button
          type="submit"
          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl"
        >
          Save Expense
        </button>
      </form>
    </div>
  );
}
