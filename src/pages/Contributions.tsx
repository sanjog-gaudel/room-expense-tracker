import React, { useMemo } from 'react';
import { HandCoins, Users, ShieldCheck, Eye } from 'lucide-react';

interface ContributionsProps {
  roomName: string;
  members: any[];
  totalContribution: number;
  currentUserId: string;
  currency?: string;
}

export default function Contributions({
  roomName,
  members,
  totalContribution,
  currentUserId,
  currency = '₹'
}: ContributionsProps) {
  const approvedMembers = useMemo(
    () =>
      members
        .filter((m) => m.status === 'approved')
        .sort((a, b) => Number(b.monthly_contribution || 0) - Number(a.monthly_contribution || 0)),
    [members]
  );

  const myRecord = useMemo(
    () => approvedMembers.find((m) => m.user_id === currentUserId),
    [approvedMembers, currentUserId]
  );

  const myContribution = Number(myRecord?.monthly_contribution || 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <HandCoins className="w-5 h-5 text-teal-700" /> Member Contributions
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monthly room fund deposits recorded by the Room Admin for <span className="font-medium text-slate-700 dark:text-slate-300">{roomName}</span>.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium">
          <Eye className="w-3.5 h-3.5 text-teal-700" /> View Only
        </span>
      </div>

      {/* Summary Cards: Total Room Pool & Your Own Contribution */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500">Total Room Pool</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {currency}{totalContribution.toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Across {approvedMembers.length} active {approvedMembers.length === 1 ? 'member' : 'members'}
          </p>
        </div>

        <div className="bg-teal-50/70 dark:bg-teal-950/30 p-4 rounded-2xl border border-teal-200/80 dark:border-teal-900/60">
          <p className="text-xs font-medium text-teal-800 dark:text-teal-300">Your Contribution</p>
          <p className="text-2xl font-bold tabular-nums text-teal-900 dark:text-white mt-1">
            {currency}{myContribution.toFixed(2)}
          </p>
          <p className="text-[11px] text-teal-700/80 dark:text-teal-400 mt-1">
            {totalContribution > 0
              ? `${Math.round((myContribution / totalContribution) * 100)}% of total room fund`
              : 'No contribution recorded yet'}
          </p>
        </div>
      </div>

      {/* Read-Only List of Every Member's Contribution */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-700" /> Individual Breakdown
          </span>
          <span className="text-xs text-slate-400">Managed by Admin</span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {approvedMembers.map((member) => {
            const amount = Number(member.monthly_contribution || 0);
            const sharePercent = totalContribution > 0 ? Math.round((amount / totalContribution) * 100) : 0;
            const isSelf = member.user_id === currentUserId;
            const displayName = member.profiles?.full_name || 'Room Member';

            return (
              <div key={member.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {displayName}
                        </p>
                        {isSelf && (
                          <span className="px-1.5 py-0.5 text-[10px] font-medium rounded-md bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 shrink-0">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        {member.role === 'admin' && (
                          <ShieldCheck className="w-3 h-3 text-teal-600 shrink-0" />
                        )}
                        <span className="capitalize">{member.role}</span> • {sharePercent}% of pool
                      </p>
                    </div>
                  </div>

                  <span className="text-sm sm:text-base font-semibold tabular-nums text-slate-900 dark:text-white shrink-0">
                    {currency}{amount.toFixed(2)}
                  </span>
                </div>

                {/* Subtle visual share bar */}
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-600 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, sharePercent)}%` }}
                  />
                </div>
              </div>
            );
          })}

          {approvedMembers.length === 0 && (
            <p className="p-8 text-center text-sm text-slate-400">
              No approved members found in this room yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
