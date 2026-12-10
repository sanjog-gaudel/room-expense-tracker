import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { flushSyncQueue } from '../lib/syncEngine';

export default function Settings({ isOnline, pendingCount, onSynced }: { isOnline: boolean; pendingCount: number; onSynced: () => void }) {
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');

  const toggleDark = () => {
    document.documentElement.classList.toggle('dark');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) return setMsg('Password must be at least 8 characters.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setMsg(error ? error.message : 'Password updated securely.');
    setNewPassword('');
  };

  const handleManualSync = async () => {
    const res = await flushSyncQueue();
    setMsg(`Sync complete: ${res.synced} uploaded, ${res.failed} failed.`);
    onSynced();
  };

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <h1 className="text-xl font-bold">Settings & Sync</h1>
      {msg && <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-xl">{msg}</div>}

      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm font-medium">Appearance</p>
            <p className="text-xs text-slate-500">Switch between Light and Dark theme</p>
          </div>
          <button onClick={toggleDark} className="px-3.5 py-1.5 border rounded-xl text-xs font-medium">
            Toggle Theme
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <div>
            <p className="text-sm font-medium">Cloud Synchronization</p>
            <p className="text-xs text-slate-500">
              Status: {isOnline ? 'Online' : 'Offline'} • Pending Queue: {pendingCount}
            </p>
          </div>
          <button onClick={handleManualSync} className="px-3.5 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-medium">
            Sync Now
          </button>
        </div>
      </div>

      <form onSubmit={handlePasswordChange} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <p className="text-sm font-medium">Change Password</p>
        <input
          type="password"
          placeholder="New Password (min 8 chars)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full px-3.5 py-2 text-sm border rounded-xl dark:bg-slate-800"
        />
        <button type="submit" className="w-full py-2 bg-slate-800 text-white text-xs font-medium rounded-xl">
          Update Password
        </button>
      </form>

      <button
        onClick={() => supabase.auth.signOut()}
        className="w-full py-2.5 bg-red-600 text-white text-sm font-medium rounded-xl"
      >
        Sign Out
      </button>
    </div>
  );
}
