import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Profile({ profile, role, onUpdated }: { profile: any; role: string; onUpdated: () => void }) {
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [mobile, setMobile] = useState(profile?.mobile_number || '');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), mobile_number: mobile.trim(), updated_at: new Date().toISOString() })
      .eq('id', profile.id);
    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      onUpdated();
    }
  };

  return (
    <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
      <h1 className="text-lg font-bold">Your Profile</h1>
      {saved && <p className="text-xs text-emerald-600 font-medium">Profile updated successfully.</p>}
      <form onSubmit={handleSave} className="space-y-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Full Name</label>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2 text-sm border rounded-xl dark:bg-slate-800" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Email (Verified)</label>
          <input disabled value={profile?.email || ''} className="w-full px-3.5 py-2 text-sm border rounded-xl bg-slate-100 dark:bg-slate-800/50 text-slate-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Mobile Number</label>
          <input value={mobile} onChange={(e) => setMobile(e.target.value)} className="w-full px-3.5 py-2 text-sm border rounded-xl dark:bg-slate-800" />
        </div>
        <div className="pt-2 text-xs text-slate-500 flex justify-between">
          <span>Current Room Role: <strong>{role.toUpperCase()}</strong></span>
          <span>Joined: {profile?.created_at?.slice(0, 10)}</span>
        </div>
        <button type="submit" className="w-full py-2.5 bg-emerald-600 text-white text-sm font-medium rounded-xl">
          Update Profile
        </button>
      </form>
    </div>
  );
}
