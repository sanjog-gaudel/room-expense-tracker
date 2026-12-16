import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  History,
  HandCoins,
  Users,
  ShieldAlert,
  UserCircle,
  Settings,
  Wifi,
  WifiOff,
  Menu,
  X
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  isAdmin: boolean;
  isOnline: boolean;
  pendingCount: number;
  roomName?: string;
}

export default function Layout({ children, isAdmin, isOnline, pendingCount, roomName }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/add', label: 'Add Expense', icon: PlusCircle },
    { to: '/history', label: 'History', icon: History },
    { to: '/contributions', label: 'Contributions', icon: HandCoins },
    { to: '/rooms', label: 'Room & Invites', icon: Users },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: ShieldAlert }] : []),
    { to: '/profile', label: 'Profile', icon: UserCircle },
    { to: '/settings', label: 'Settings', icon: Settings }
  ];

  const quickBottomItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/history', label: 'History', icon: History }
  ];

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-slate-200/90 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/expense-tracker-icon.svg"
              alt="RoomLedger"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
              RoomLedger
            </h1>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <Link
          to="/rooms"
          onClick={onNavigate}
          className="mt-3.5 block px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 transition"
        >
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Active Room</p>
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5">
            {roomName || 'Select a Room'}
          </p>
        </Link>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onNavigate}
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
    </div>
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Laptop / Large Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Out Left Drawer (Includes Contributions + All Options) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity"
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full shadow-2xl border-r border-slate-200 dark:border-slate-800">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 w-full lg:pl-64 pb-20 lg:pb-8 overflow-x-hidden">
        {/* Mobile Top Bar with Three-Line Hamburger Menu Button on the Left */}
        <header className="lg:hidden sticky top-0 z-20 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200/90 dark:border-slate-800 px-3.5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="p-2 -ml-1 rounded-xl text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 active:scale-95 transition shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <img
              src="/icons/expense-tracker-icon.svg"
              alt="RoomLedger"
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
            <span className="font-semibold text-sm text-slate-900 dark:text-white shrink-0">
              RoomLedger
            </span>
            {roomName && (
              <Link
                to="/rooms"
                className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md truncate max-w-[110px]"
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

        <main className="w-full max-w-5xl mx-auto p-4 sm:p-6 lg:p-8 overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Slim Mobile Bottom Bar: Only Dashboard & History */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200/90 dark:border-slate-800 grid grid-cols-2 py-1.5">
        {quickBottomItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1 text-xs font-medium transition-colors ${
                isActive
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`
            }
          >
            <Icon className="w-5 h-5 mb-0.5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
