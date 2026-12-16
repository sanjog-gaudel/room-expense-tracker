import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { localDB, LocalExpense } from './lib/db';
import { flushSyncQueue, pullRoomExpenses } from './lib/syncEngine';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import AddExpense from './pages/AddExpense';
import History from './pages/History';
import Contributions from './pages/Contributions';
import RoomSharing from './pages/RoomSharing';
import AdminDashboard from './pages/AdminDashboard';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

// Bump this string whenever you deploy UI updates so existing shared links auto-refresh stale PWA caches
const APP_BUILD_VERSION = '2026.12.16-v5';

function BackButtonGuard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showExitHint, setShowExitHint] = useState(false);
  const lastBackPressRef = useRef<number>(0);

  useEffect(() => {
    window.history.replaceState({ appSentinel: true }, '');
    window.history.pushState({ appRoot: true }, '');

    const handlePopState = () => {
      if (window.location.pathname !== '/') {
        navigate('/', { replace: true });
        window.history.pushState({ appRoot: true }, '');
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        window.history.back();
        return;
      }

      lastBackPressRef.current = now;
      setShowExitHint(true);
      window.history.pushState({ appRoot: true }, '');
      setTimeout(() => setShowExitHint(false), 2000);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [navigate, location.pathname]);

  if (!showExitHint) return null;

  return (
    <div className="fixed bottom-16 lg:bottom-6 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
      <div className="px-4 py-2 rounded-full bg-slate-900/95 text-white text-xs font-medium shadow-lg border border-slate-700">
        Press back again to exit
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [memberships, setMemberships] = useState<any[]>([]);
  const [activeRoom, setActiveRoom] = useState<any>(null);
  const [roomMembers, setRoomMembers] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<LocalExpense[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);

  const [inviteConflictRoom, setInviteConflictRoom] = useState<any>(null);
  const [existingRoomChoice, setExistingRoomChoice] = useState<any>(null);
  const [joiningInvite, setJoiningInvite] = useState(false);

  const initialRoomResolved = useRef(false);

  // Force stale Service Worker / browser caches on already-shared links to update to the latest build once
  useEffect(() => {
    const savedVersion = localStorage.getItem('app_build_version');
    if (savedVersion !== APP_BUILD_VERSION) {
      localStorage.setItem('app_build_version', APP_BUILD_VERSION);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          registrations.forEach((reg) => reg.unregister());
        });
      }
      if ('caches' in window) {
        caches.keys().then((names) => {
          Promise.all(names.map((name) => caches.delete(name))).then(() => {
            if (savedVersion !== null) {
              window.location.reload();
            }
          });
        });
      }
    }
  }, []);

  const selectActiveRoom = useCallback((room: any) => {
    setActiveRoom(room);
    if (room?.id) {
      localStorage.setItem('selected_room_id', room.id);
    } else {
      localStorage.removeItem('selected_room_id');
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('code') || params.get('join') || params.get('room');
    if (inviteCode) {
      localStorage.setItem('pending_room_code', inviteCode.trim());
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      if (!sess) {
        initialRoomResolved.current = false;
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const refreshLocalState = useCallback(async (roomId?: string) => {
    const queueCount = await localDB.syncQueue.count();
    setPendingCount(queueCount);
    if (roomId) {
      const localItems = await localDB.expenses
        .where('room_id')
        .equals(roomId)
        .reverse()
        .sortBy('expense_date');
      setExpenses(localItems);
    }
  }, []);

  const loadRoomDetailsForId = useCallback(async (rid: string) => {
    if (!rid) return;
    if (navigator.onLine) {
      await flushSyncQueue();
      await pullRoomExpenses(rid);

      const [{ data: roomRow }, { data: mems }, { data: cats }] = await Promise.all([
        supabase.from('rooms').select('*').eq('id', rid).single(),
        supabase.from('room_members').select('*, profiles(full_name, email)').eq('room_id', rid),
        supabase.from('categories').select('*').eq('room_id', rid).order('name')
      ]);
      if (roomRow) setActiveRoom(roomRow);
      if (mems) setRoomMembers(mems);
      if (cats) setCategories(cats);
    }
    await refreshLocalState(rid);
  }, [refreshLocalState]);

  // Submits a pending membership request so the Room Admin MUST approve before access is granted
  const requestRoomMembership = async (
    uid: string,
    targetRoom: any
  ): Promise<'approved' | 'pending' | 'error'> => {
    const { data: existingMember, error: fetchErr } = await supabase
      .from('room_members')
      .select('*')
      .eq('room_id', targetRoom.id)
      .eq('user_id', uid)
      .maybeSingle();

    if (fetchErr) {
      alert(`Could not verify room membership: ${fetchErr.message}`);
      return 'error';
    }

    if (existingMember) {
      if (existingMember.status === 'approved') return 'approved';
      if (existingMember.status === 'rejected') {
        const { error: updateErr } = await supabase
          .from('room_members')
          .update({ status: 'pending' })
          .eq('id', existingMember.id);
        if (updateErr) {
          alert(`Could not send join request: ${updateErr.message}`);
          return 'error';
        }
      }
      return 'pending';
    }

    const { error: insertErr } = await supabase.from('room_members').insert({
      room_id: targetRoom.id,
      user_id: uid,
      role: 'member',
      status: 'pending'
    });

    if (insertErr) {
      alert(`Could not send join request: ${insertErr.message}`);
      return 'error';
    }

    return 'pending';
  };

  const loadUserData = useCallback(async () => {
    if (!session?.user) return;
    const uid = session.user.id;

    const { data: prof } = await supabase.from('profiles').select('*').eq('id', uid).single();
    if (prof) setProfile(prof);

    const { data: roomsData } = await supabase
      .from('room_members')
      .select('*, rooms(*)')
      .eq('user_id', uid);

    const currentRooms = roomsData || [];
    setMemberships(currentRooms);

    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get('code') || params.get('join') || params.get('room');
    const pendingCode = (urlCode || localStorage.getItem('pending_room_code') || '').trim();

    if (pendingCode) {
      const { data: invitedRoom } = await supabase
        .from('rooms')
        .select('*')
        .ilike('room_code', pendingCode)
        .maybeSingle();

      // Clear pending code only after querying the room so auth/email redirects never lose it
      localStorage.removeItem('pending_room_code');
      if (urlCode) {
        window.history.replaceState({}, '', '/');
      }

      if (invitedRoom) {
        const alreadyInInvitedRoom = currentRooms.find(
          (r) => r.room_id === invitedRoom.id && r.status === 'approved'
        );
        const savedId = localStorage.getItem('selected_room_id');
        const currentPinnedRoom =
          currentRooms.find((r) => r.room_id === savedId && r.status === 'approved') ||
          currentRooms.find((r) => r.room_id !== invitedRoom.id && r.status === 'approved');

        if (alreadyInInvitedRoom) {
          initialRoomResolved.current = true;
          selectActiveRoom(invitedRoom);
          await loadRoomDetailsForId(invitedRoom.id);
          return;
        } else if (currentPinnedRoom) {
          setExistingRoomChoice(currentPinnedRoom.rooms);
          setInviteConflictRoom(invitedRoom);
          if (!initialRoomResolved.current) {
            initialRoomResolved.current = true;
            selectActiveRoom(currentPinnedRoom.rooms);
          }
          return;
        } else {
          const outcome = await requestRoomMembership(uid, invitedRoom);
          if (outcome === 'error') return;

          const { data: refreshedRooms } = await supabase
            .from('room_members')
            .select('*, rooms(*)')
            .eq('user_id', uid);
          if (refreshedRooms) setMemberships(refreshedRooms);

          initialRoomResolved.current = true;
          if (outcome === 'approved') {
            selectActiveRoom(invitedRoom);
            await loadRoomDetailsForId(invitedRoom.id);
          } else {
            alert(
              `Join request sent for "${invitedRoom.name}". You will get full access to the room once the Room Admin approves your request.`
            );
          }
          return;
        }
      }
    }

    // Also auto-activate room if a pending user was just approved by Admin or just created a new room
    if (!initialRoomResolved.current || !activeRoom) {
      const savedRoomId = localStorage.getItem('selected_room_id');
      const savedRoom = currentRooms.find(
        (r) => r.room_id === savedRoomId && r.status === 'approved'
      );
      const approved = savedRoom || currentRooms.find((r) => r.status === 'approved');
      if (approved) {
        initialRoomResolved.current = true;
        selectActiveRoom(approved.rooms);
        await loadRoomDetailsForId(approved.rooms.id);
      } else {
        initialRoomResolved.current = true;
      }
    }
  }, [session, activeRoom, selectActiveRoom, loadRoomDetailsForId]);

  const handleConfirmJoinInvitedRoom = async () => {
    if (!session?.user || !inviteConflictRoom) return;
    setJoiningInvite(true);

    const targetRoom = inviteConflictRoom;
    const outcome = await requestRoomMembership(session.user.id, targetRoom);

    if (outcome === 'error') {
      setJoiningInvite(false);
      return;
    }

    const { data: refreshedRooms } = await supabase
      .from('room_members')
      .select('*, rooms(*)')
      .eq('user_id', session.user.id);

    if (refreshedRooms) setMemberships(refreshedRooms);

    setInviteConflictRoom(null);
    setExistingRoomChoice(null);

    if (outcome === 'approved') {
      initialRoomResolved.current = true;
      selectActiveRoom(targetRoom);
      await loadRoomDetailsForId(targetRoom.id);
    } else {
      alert(
        `Join request sent for "${targetRoom.name}". You will get full access to the room once the Room Admin approves your request.`
      );
    }

    setJoiningInvite(false);
  };

  const handleContinueExistingRoom = () => {
    if (existingRoomChoice) {
      selectActiveRoom(existingRoomChoice);
    }
    setInviteConflictRoom(null);
    setExistingRoomChoice(null);
  };

  const loadRoomDetails = useCallback(async () => {
    if (!activeRoom?.id) return;
    await loadRoomDetailsForId(activeRoom.id);
  }, [activeRoom?.id, loadRoomDetailsForId]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  useEffect(() => {
    loadRoomDetails();
  }, [loadRoomDetails]);

  // Re-check approval status automatically when a pending user returns to the app/tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && session?.user && !activeRoom) {
        loadUserData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [session, activeRoom, loadUserData]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      loadRoomDetails();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadRoomDetails]);

  // Active billing cycle expenses (resets cleanly when Admin starts a new month, while keeping all expenses in History)
  const cycleExpenses = useMemo(() => {
    if (!activeRoom?.cycle_started_at) return expenses;
    const cycleStartMs = new Date(activeRoom.cycle_started_at).getTime();
    if (isNaN(cycleStartMs)) return expenses;
    return expenses.filter((e) => {
      const createdMs = e.created_at ? new Date(e.created_at).getTime() : NaN;
      if (!isNaN(createdMs)) return createdMs >= cycleStartMs;
      return e.expense_date >= activeRoom.cycle_started_at.slice(0, 10);
    });
  }, [expenses, activeRoom?.cycle_started_at]);

  if (!session) return <Auth />;

  const currentMembership = memberships.find((m) => m.room_id === activeRoom?.id && m.status === 'approved');
  const isAdmin = currentMembership?.role === 'admin';
  const approvedMembers = roomMembers.filter((m) => m.status === 'approved');
  const memberContributions = approvedMembers.reduce((s, m) => s + Number(m.monthly_contribution || 0), 0);
  const carryForwardBalance = Number(activeRoom?.carry_forward_balance || 0);
  const totalAvailableFund = carryForwardBalance + memberContributions;
  const cycleSpent = cycleExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const remainingBalance = totalAvailableFund - cycleSpent;

  return (
    <BrowserRouter>
      <BackButtonGuard />
      {inviteConflictRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              You are already in another room
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              You are currently a member of{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {existingRoomChoice?.name || 'an existing room'}
              </span>
              . Would you like to request to join{' '}
              <span className="font-semibold text-emerald-600">
                {inviteConflictRoom.name}
              </span>{' '}
              instead? (Requires Admin approval)
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={handleConfirmJoinInvitedRoom}
                disabled={joiningInvite}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-md transition active:scale-[0.99]"
              >
                {joiningInvite ? 'Sending Request...' : 'Request to Join This Room'}
              </button>
              <button
                onClick={handleContinueExistingRoom}
                disabled={joiningInvite}
                className="w-full py-2 px-4 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 transition"
              >
                Continue to Existing Room
              </button>
            </div>
          </div>
        </div>
      )}

      <Layout isAdmin={isAdmin} isOnline={isOnline} pendingCount={pendingCount} roomName={activeRoom?.name}>
        {!activeRoom ? (
          <RoomSharing
            userId={session.user.id}
            rooms={memberships}
            activeRoom={activeRoom}
            onSelectRoom={selectActiveRoom}
            onRefresh={loadUserData}
          />
        ) : (
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  expenses={cycleExpenses}
                  totalContribution={totalAvailableFund}
                  memberContributionTotal={memberContributions}
                  carryForwardBalance={carryForwardBalance}
                  memberCount={approvedMembers.length}
                  userName={profile?.full_name || session?.user?.user_metadata?.full_name}
                  roomName={activeRoom?.name}
                />
              }
            />
            <Route
              path="/add"
              element={
                <AddExpense
                  roomId={activeRoom.id}
                  userId={session.user.id}
                  userName={profile?.full_name || 'Member'}
                  categories={categories}
                  expenses={expenses}
                  remainingBalance={remainingBalance}
                  totalAvailableFund={totalAvailableFund}
                  onAdded={() => loadRoomDetails()}
                />
              }
            />
            <Route
              path="/history"
              element={
                <History
                  expenses={expenses}
                  roomName={activeRoom.name}
                  totalContribution={totalAvailableFund}
                  cycleStartedAt={activeRoom?.cycle_started_at}
                />
              }
            />
            <Route
              path="/contributions"
              element={
                <Contributions
                  roomName={activeRoom.name}
                  members={roomMembers}
                  totalContribution={memberContributions}
                  currentUserId={session.user.id}
                />
              }
            />
            <Route
              path="/rooms"
              element={
                <RoomSharing
                  userId={session.user.id}
                  rooms={memberships}
                  activeRoom={activeRoom}
                  onSelectRoom={selectActiveRoom}
                  onRefresh={loadUserData}
                />
              }
            />
            {isAdmin && (
              <Route
                path="/admin"
                element={
                  <AdminDashboard
                    roomId={activeRoom.id}
                    currentUserId={session.user.id}
                    members={roomMembers}
                    expenses={expenses}
                    cycleExpenses={cycleExpenses}
                    carryForwardBalance={carryForwardBalance}
                    onRefresh={loadRoomDetails}
                  />
                }
              />
            )}
            <Route
              path="/profile"
              element={
                <Profile
                  profile={profile || { id: session.user.id, email: session.user.email }}
                  role={currentMembership?.role || 'member'}
                  onUpdated={loadUserData}
                />
              }
            />
            <Route
              path="/settings"
              element={
                <Settings
                  isOnline={isOnline}
                  pendingCount={pendingCount}
                  onSynced={loadRoomDetails}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </Layout>
    </BrowserRouter>
  );
}
