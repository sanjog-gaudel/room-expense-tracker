import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { localDB, LocalExpense } from '../lib/db';
import {
  Trash2,
  Check,
  X,
  Shield,
  UserMinus,
  RefreshCw,
  Copy,
  KeyRound,
  Lock,
  Save,
  Eye,
  EyeOff,
  CalendarPlus
} from 'lucide-react';

interface AdminDashboardProps {
  roomId: string;
  currentUserId: string;
  members: any[];
  expenses: LocalExpense[];
  cycleExpenses: LocalExpense[];
  carryForwardBalance: number;
  currency?: string;
  onRefresh: () => void;
}

function generateSixCharCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function AdminDashboard({
  roomId,
  currentUserId,
  members,
  expenses,
  cycleExpenses,
  carryForwardBalance,
  currency = '₹',
  onRefresh
}: AdminDashboardProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifyingPassword, setVerifyingPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [newCategory, setNewCategory] = useState('');
  const [roomCode, setRoomCode] = useState<string>('');
  const [rotatingCode, setRotatingCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [startingNewMonth, setStartingNewMonth] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [contributionDrafts, setContributionDrafts] = useState<Record<string, string>>({});
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);
  const [savedMemberId, setSavedMemberId] = useState<string | null>(null);

  useEffect(() => {
    const initialDrafts: Record<string, string> = {};
    for (const m of members) {
      initialDrafts[m.id] = String(m.monthly_contribution ?? 0);
    }
    setContributionDrafts(initialDrafts);
  }, [members]);

  useEffect(() => {
    if (!isUnlocked) return;
    let active = true;
    supabase
      .from('rooms')
      .select('room_code')
      .eq('id', roomId)
      .single()
      .then(({ data }) => {
        if (active && data?.room_code) {
          setRoomCode(data.room_code);
        }
      });
    return () => {
      active = false;
    };
  }, [roomId, isUnlocked]);

  const approvedMembers = members.filter((m) => m.status === 'approved');
  const currentContributionsTotal = approvedMembers.reduce(
    (s, m) => s + Number(m.monthly_contribution || 0),
    0
  );
  const currentFundTotal = carryForwardBalance + currentContributionsTotal;
  const currentCycleSpent = cycleExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const currentRemaining = Math.max(0, Number((currentFundTotal - currentCycleSpent).toFixed(2)));

  const handleUnlockAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPassword.trim()) return;

    setVerifyingPassword(true);
    setAuthError(null);

    const { data: userData } = await supabase.auth.getUser();
    const userEmail = userData?.user?.email;

    if (!userEmail) {
      setVerifyingPassword(false);
      setAuthError('Unable to verify account email. Please sign in again.');
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: userEmail,
      password: adminPassword
    });

    setVerifyingPassword(false);

    if (error) {
      setAuthError('Incorrect password. Please enter your account password to access Admin.');
      return;
    }

    setAdminPassword('');
    setIsUnlocked(true);
  };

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

  const handleStartNewMonth = async () => {
    const confirmText =
      `Start a new monthly cycle?\n\n` +
      `• Remaining balance carried forward: ${currency}${currentRemaining.toFixed(2)}\n` +
      `• Dashboard active expenses will reset to ${currency}0.00\n` +
      `• All past expenses remain permanently saved in History.\n\n` +
      `Tip: You can edit any member's monthly contribution below before or right after starting the new month.`;

    if (!window.confirm(confirmText)) return;

    setStartingNewMonth(true);
    setStatusMessage(null);

    // Save any unsaved contribution draft edits at the same time
    for (const m of approvedMembers) {
      const draftVal = parseFloat(contributionDrafts[m.id] ?? String(m.monthly_contribution ?? 0));
      if (!isNaN(draftVal) && draftVal >= 0 && draftVal !== Number(m.monthly_contribution ?? 0)) {
        await supabase
          .from('room_members')
          .update({ monthly_contribution: draftVal })
          .eq('id', m.id)
          .eq('room_id', roomId);
      }
    }

    const newCycleStart = new Date().toISOString();
    const { error } = await supabase
      .from('rooms')
      .update({
        carry_forward_balance: currentRemaining,
        cycle_started_at: newCycleStart
      })
      .eq('id', roomId);

    setStartingNewMonth(false);

    if (error) {
      setStatusMessage({
        type: 'error',
        text: `Could not start new month: ${error.message}. Make sure the SQL columns were added in Supabase.`
      });
      return;
    }

    await logAudit('START_NEW_MONTH', 'rooms', roomId, {
      carried_forward: currentRemaining,
      previous_cycle_spent: currentCycleSpent,
      cycle_started_at: newCycleStart
    });

    setStatusMessage({
      type: 'success',
      text: `New month started! ${currency}${currentRemaining.toFixed(2)} carried forward into the new room balance, and all past expenses are archived in History.`
    });
    onRefresh();
  };

  const handleRegenerateRoomCode = async () => {
    if (
      !window.confirm(
        'Generate a new room invite code? The old invite link and code will stop working immediately.'
      )
    ) {
      return;
    }

    setRotatingCode(true);
    setStatusMessage(null);
    const nextCode = generateSixCharCode();

    const { error } = await supabase
      .from('rooms')
      .update({ room_code: nextCode })
      .eq('id', roomId);

    setRotatingCode(false);

    if (error) {
      setStatusMessage({ type: 'error', text: `Could not update invite code: ${error.message}` });
      return;
    }

    setRoomCode(nextCode);
    await logAudit('REGENERATE_ROOM_CODE', 'rooms', roomId, { room_code: nextCode });
    setStatusMessage({
      type: 'success',
      text: `New invite code (${nextCode}) generated. Old invite links are now invalid.`
    });
    onRefresh();
  };

  const handleCopyInviteLink = async () => {
    if (!roomCode) return;
    const inviteUrl = `${window.location.origin}/?code=${encodeURIComponent(roomCode)}`;
    await navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleMemberDecision = async (memberId: string, status: 'approved' | 'rejected') => {
    setStatusMessage(null);
    const { error } = await supabase
      .from('room_members')
      .update({ status })
      .eq('id', memberId)
      .eq('room_id', roomId);

    if (error) {
      setStatusMessage({ type: 'error', text: error.message });
    } else {
      await logAudit(`MEMBER_${status.toUpperCase()}`, 'room_members', memberId, { status });
      onRefresh();
    }
  };

  const handleSaveContribution = async (member: any) => {
    const rawValue = contributionDrafts[member.id] ?? '0';
    const numericAmount = parseFloat(rawValue);

    if (isNaN(numericAmount) || numericAmount < 0) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid non-negative contribution amount.' });
      return;
    }

    setSavingMemberId(member.id);
    setStatusMessage(null);

    const { error } = await supabase
      .from('room_members')
      .update({ monthly_contribution: numericAmount })
      .eq('id', member.id)
      .eq('room_id', roomId);

    setSavingMemberId(null);

    if (error) {
      setStatusMessage({ type: 'error', text: `Failed to save contribution: ${error.message}` });
      return;
    }

    const memberName = member.profiles?.full_name || 'Member';
    await logAudit('UPDATE_CONTRIBUTION', 'room_members', member.id, {
      member: memberName,
      amount: numericAmount
    });

    setSavedMemberId(member.id);
    setStatusMessage({
      type: 'success',
      text: `Saved monthly contribution (${currency}${numericAmount.toFixed(2)}) for ${memberName}.`
    });
    setTimeout(() => {
      setSavedMemberId((prev) => (prev === member.id ? null : prev));
    }, 2500);

    onRefresh();
  };

  const handleRemoveMember = async (member: any) => {
    if (member.user_id === currentUserId) return;
    const displayName = member.profiles?.full_name || member.profiles?.email || 'this member';
    if (
      !window.confirm(
        `Remove ${displayName} from this room? They will lose access to room expenses immediately.`
      )
    ) {
      return;
    }

    setStatusMessage(null);
    const { error } = await supabase
      .from('room_members')
      .delete()
      .eq('id', member.id)
      .eq('room_id', roomId);

    if (error) {
      setStatusMessage({ type: 'error', text: `Failed to remove member: ${error.message}` });
      return;
    }

    await logAudit('REMOVE_MEMBER', 'room_members', member.id, {
      removed_user_id: member.user_id,
      name: displayName
    });
    setStatusMessage({
      type: 'success',
      text: `${displayName} has been removed from the room.`
    });
    onRefresh();
  };

  const handleDeleteExpense = async (expense: LocalExpense) => {
    if (!window.confirm(`Delete "${expense.title}" (${expense.amount})?`)) return;
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', expense.id)
      .eq('room_id', roomId);

    if (!error) {
      await localDB.expenses.delete(expense.id);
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

  if (!isUnlocked) {
    return (
      <div className="max-w-md mx-auto mt-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
              Admin Verification Required
            </h1>
            <p className="text-xs text-slate-500">
              Enter your account password to unlock the Admin Control Center.
            </p>
          </div>
        </div>

        {authError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900 text-xs">
            {authError}
          </div>
        )}

        <form onSubmit={handleUnlockAdmin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Account Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoFocus
                placeholder="Enter your login password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full pl-3.5 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={verifyingPassword}
            className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-xl flex items-center justify-center gap-2 transition"
          >
            <Shield className="w-4 h-4" />
            {verifyingPassword ? 'Verifying Password...' : 'Unlock Admin Panel'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-teal-700" />
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
              Admin Control Center
            </h1>
            <p className="text-xs text-slate-500">
              Manage monthly cycles, member contributions, invite security, and expense audits.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsUnlocked(false)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 transition"
        >
          <Lock className="w-3.5 h-3.5" /> Lock Admin
        </button>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-xl text-xs sm:text-sm ${
            statusMessage.type === 'error'
              ? 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900'
              : 'bg-teal-50 text-teal-800 border border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-900'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Monthly Billing Cycle & Carry-Forward Card */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <CalendarPlus className="w-4 h-4 text-teal-700" /> Monthly Cycle & Balance Carry-Forward
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Start a fresh month cleanly—unspent balance carries forward to the new month, and all past expenses remain saved in History.
            </p>
          </div>

          <button
            type="button"
            onClick={handleStartNewMonth}
            disabled={startingNewMonth}
            className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition shrink-0"
          >
            <CalendarPlus className="w-4 h-4" />
            {startingNewMonth ? 'Starting New Month...' : 'Start New Month'}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
            <p className="text-[11px] text-slate-500">Current Fund</p>
            <p className="text-sm sm:text-base font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {currency}{currentFundTotal.toFixed(2)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
            <p className="text-[11px] text-slate-500">Cycle Spent</p>
            <p className="text-sm sm:text-base font-semibold tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
              {currency}{currentCycleSpent.toFixed(2)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900/50">
            <p className="text-[11px] text-teal-800 dark:text-teal-300">Will Carry Forward</p>
            <p className="text-sm sm:text-base font-bold tabular-nums text-teal-900 dark:text-white mt-0.5">
              {currency}{currentRemaining.toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Room Invite Code Security Card */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-teal-700" /> Room Invite Code & Access Security
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generate a new code anytime if an unwanted person gets the old invite link.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-sm font-semibold tracking-wider text-slate-900 dark:text-white">
              {roomCode || '------'}
            </span>
            <button
              type="button"
              onClick={handleCopyInviteLink}
              disabled={!roomCode}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedLink ? 'Copied!' : 'Copy Link'}
            </button>
            <button
              type="button"
              onClick={handleRegenerateRoomCode}
              disabled={rotatingCode}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-medium flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rotatingCode ? 'animate-spin' : ''}`} />
              {rotatingCode ? 'Updating...' : 'New Code'}
            </button>
          </div>
        </div>
      </div>

      {/* Room Members & Monthly Contributions (With Explicit Save Button) */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
          Room Members & Monthly Contributions ({members.length})
        </h2>
        <div className="space-y-3">
          {members.map((m) => {
            const isSelf = m.user_id === currentUserId;
            const draftValue = contributionDrafts[m.id] ?? String(m.monthly_contribution ?? 0);
            const hasUnsavedChanges = Number(draftValue) !== Number(m.monthly_contribution ?? 0);
            const isSaving = savingMemberId === m.id;
            const isSaved = savedMemberId === m.id;

            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {m.profiles?.full_name || 'Room Member'}{' '}
                    {isSelf && <span className="text-xs text-teal-700 dark:text-teal-400">(You)</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    Role: {m.role.toUpperCase()} • Status: {m.status.toUpperCase()}
                  </p>
                </div>

                {m.status === 'pending' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleMemberDecision(m.id, 'approved')}
                      className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium rounded-lg flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMemberDecision(m.id, 'rejected')}
                      className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-lg flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs text-slate-500">Contribution:</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={draftValue}
                        onChange={(e) =>
                          setContributionDrafts((prev) => ({
                            ...prev,
                            [m.id]: e.target.value
                          }))
                        }
                        className="w-24 px-2.5 py-1.5 text-sm tabular-nums border border-slate-200 rounded-lg bg-white dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveContribution(m)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
                        isSaved
                          ? 'bg-emerald-600 text-white'
                          : hasUnsavedChanges
                          ? 'bg-teal-700 hover:bg-teal-800 text-white shadow-2xs'
                          : 'bg-slate-200/80 hover:bg-slate-300/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Saved
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" /> {isSaving ? 'Saving...' : 'Save'}
                        </>
                      )}
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m)}
                        title="Remove member from room"
                        className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/50 dark:hover:bg-red-900/60 dark:text-red-300 border border-red-200/70 dark:border-red-900/60 text-xs font-medium flex items-center gap-1 transition"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Custom Category */}
      <form
        onSubmit={handleAddCategory}
        className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 flex gap-3"
      >
        <input
          type="text"
          placeholder="Add custom expense category..."
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          className="flex-1 min-w-0 px-3.5 py-2 text-sm border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-xl shrink-0 transition"
        >
          Add Category
        </button>
      </form>

      {/* Expense Audit & Deletion */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
          Expense Audit & Deletion (Admin Only)
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {expenses.map((exp) => (
            <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                  {exp.title}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {exp.expense_date} • {exp.category_name} • Added by {exp.added_by_name}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-semibold tabular-nums text-sm text-slate-900 dark:text-white">
                  {Number(exp.amount).toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteExpense(exp)}
                  className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition"
                  title="Delete Expense"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {expenses.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-400">No expenses recorded in this room yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
