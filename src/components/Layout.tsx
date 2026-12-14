import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  History,
  Users,
  ShieldAlert,
  UserCircle,
  Settings,
  Wifi,
  WifiOff,
  Wallet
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
    { to: '/', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
    { to: '/add', label: 'Add Expense', mobileLabel: 'Add', icon: PlusCircle },
    { to: '/history', label: 'History', mobileLabel: 'History', icon: History },
    { to: '/rooms', label: 'Room & Invites', mobileLabel: 'Room', icon: Users },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', mobileLabel: 'Admin', icon: ShieldAlert }] : []),
    { to: '/profile', label: 'Profile', mobileLabel: 'Profile', icon: UserCircle },
    { to: '/settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800">
        <div className="p-5 border-b border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-teal-700 rounded-lg text-white">
              <Wallet className="w-4 h-4" />
            </div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
              RoomLedger
            </h1>
          </div>
          <Link
            to="/rooms"
            className="mt-3 block px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 transition"
          >
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Active Room</p>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5">
              {roomName || 'Select a Room'}
            </p>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200/90 dark:border-slate-800 text-xs flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-teal-600" /> Synced
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-500" /> Offline Mode
              </>
            )}
          </span>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 rounded-full font-medium">
              {pendingCount} queued
            </span>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 pb-20 md:pb-8">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200/90 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 bg-teal-700 rounded-lg text-white shrink-0">
              <Wallet className="w-3.5 h-3.5" />
            </div>
            <span className="font-semibold text-sm text-slate-900 dark:text-white shrink-0">
              RoomLedger
            </span>
            {roomName && (
              <Link
                to="/rooms"
                className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md truncate"
              >
                {roomName}
              </Link>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs shrink-0">
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full font-medium">
                {pendingCount}
              </span>
            )}
            {isOnline ? (
              <Wifi className="w-4 h-4 text-teal-600" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-500" />
            )}
          </div>
        </header>

        <main className="max-w-5xl mx-auto p-4 md:p-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200/90 dark:border-slate-800 flex justify-around py-1.5">
        {navItems.slice(0, 6).map(({ to, mobileLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center py-1 px-2 text-[11px] font-medium transition-colors ${
                isActive ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <Icon className="w-5 h-5 mb-0.5" />
            {mobileLabel}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
