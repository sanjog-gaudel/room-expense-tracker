import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, PlusCircle, History, Users, ShieldAlert, UserCircle, Settings, Wifi, WifiOff
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  isAdmin: boolean;
  isOnline: boolean;
  pendingCount: number;
  roomName?: string;
}

export default function Layout({ children, isAdmin, isOnline, pendingCount, roomName }: LayoutProps) {
  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/add', label: 'Add Expense', icon: PlusCircle },
    { to: '/history', label: 'History', icon: History },
    { to: '/rooms', label: 'Room', icon: Users },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: ShieldAlert }] : []),
    { to: '/profile', label: 'Profile', icon: UserCircle },
    { to: '/settings', label: 'Settings', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h1 className="text-lg font-bold tracking-tight text-emerald-600">RoomLedger</h1>
          <p className="text-xs text-slate-500 truncate mt-0.5">{roomName || 'No Active Room'}</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            {isOnline ? (
              <><Wifi className="w-3.5 h-3.5 text-emerald-500" /> Synced</>
            ) : (
              <><WifiOff className="w-3.5 h-3.5 text-amber-500" /> Offline Mode</>
            )}
          </span>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full font-medium">
              {pendingCount} queued
            </span>
          )}
        </div>
      </aside>

      <div className="flex-1 md:pl-64 pb-20 md:pb-8">
        <header className="md:hidden sticky top-0 z-20 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
          <div>
            <span className="font-bold text-emerald-600">RoomLedger</span>
            {roomName && <span className="text-xs text-slate-500 ml-2">• {roomName}</span>}
          </div>
          <div className="flex items-center gap-2 text-xs">
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full">
                {pendingCount} pending
              </span>
            )}
            {isOnline ? (
              <Wifi className="w-4 h-4 text-emerald-500" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-500" />
            )}
          </div>
        </header>

        <main className="max-w-5xl mx-auto p-4 md:p-8">{children}</main>
      </div>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-around py-1.5">
        {navItems.slice(0, 6).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center py-1 px-2 text-[11px] font-medium ${
                isActive ? 'text-emerald-600' : 'text-slate-500'
              }`
            }
          >
            <Icon className="w-5 h-5 mb-0.5" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
