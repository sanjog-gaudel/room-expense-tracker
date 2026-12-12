import React, { useEffect, useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { localDB, LocalExpense } from './lib/db';
import { flushSyncQueue, pullRoomExpenses } from './lib/syncEngine';
import Layout from './components/Layout';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import AddExpense from './pages/AddExpense';
import History from './pages/History';
import RoomSharing from './pages/RoomSharing';
import AdminDashboard from './pages/AdminDashboard';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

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

  // State for the invite conflict popup dialog
  const [inviteConflictRoom, setInviteConflictRoom] = useState<any>(null);
  const [existingRoomChoice, setExistingRoomChoice] = useState<any>(null);
  const [joiningInvite, setJoiningInvite] = useState(false);

  // Helper that switches rooms AND remembers the choice across page refreshes
  const selectActiveRoom = useCallback((room: any) => {
    setActiveRoom(room);
    if (room?.id) {
      localStorage.setItem('selected_room_id', room.id);
    } else {
      localStorage.removeItem('selected_room_id');
    }
  }, []);

  // Capture invite code from URL immediately before login redirects clear it
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('code');
    if (inviteCode) {
      localStorage.setItem('pending_room_code', inviteCode.trim());
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => setSession(sess));
    return () => listener.subscription.unsubscribe();
  }, []);

  const refreshLocalState = useCallback(async (roomId?: string) => {
    const queueCount = await localDB.syncQueue.count();
    setPendingCount(queueCount);
    if (roomId) {
      const localItems = await localDB.expenses.where('room_id').equals(roomId).reverse().sortBy('expense_date');
      setExpenses(localItems);
    }
  }, []);

  const joinRoomDirectly = async (uid: string, targetRoom: any) => {
    const { data: existingMember } = await supabase
      .from('room_members')
      .select('*')
      .eq('room_id', targetRoom.id)
      .eq('user_id', uid)
      .maybeSingle();

    if (!existingMember) {
      await supabase.from('room_members').insert({
        room_id: targetRoom.id,
        user_id: uid,
        role: 'member',
        status: 'approved'
      });
    } else if (existingMember.status !== 'approved') {
      await supabase
        .from('room_members')
        .update({ status: 'approved' })
        .eq('room_id', targetRoom.id)
        .eq('user_id', uid);
    }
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

    // Check if an invite code was opened via link
    const urlCode = new URLSearchParams(window.location.search).get('code');
    const pendingCode = (urlCode || localStorage.getItem('pending_room_code') || '').trim();

    if (pendingCode) {
      localStorage.removeItem('pending_room_code');
      if (urlCode) {
        window.history.replaceState({}, '', '/');
      }

      const { data: invitedRoom } = await supabase
        .from('rooms')
        .select('*')
        .ilike('room_code', pendingCode)
        .maybeSingle();

      if (invitedRoom) {
        const alreadyInInvitedRoom = currentRooms.find(
          (r) => r.room_id === invitedRoom.id && r.status === 'approved'
        );
        const otherApprovedRoom = currentRooms.find(
          (r) => r.room_id !== invitedRoom.id && r.status === 'approved'
        );

        if (alreadyInInvitedRoom) {
          selectActiveRoom(invitedRoom);
          return;
        } else if (otherApprovedRoom) {
          setExistingRoomChoice(otherApprovedRoom.rooms);
          setInviteConflictRoom(invitedRoom);
          if (!activeRoom) {
            const savedId = localStorage.getItem('selected_room_id');
            const savedMatch = currentRooms.find((r) => r.room_id === savedId && r.status === 'approved');
            selectActiveRoom(savedMatch ? savedMatch.rooms : otherApprovedRoom.rooms);
          }
          return;
        } else {
          await joinRoomDirectly(uid, invitedRoom);
          const { data: refreshedRooms } = await supabase
            .from('room_members')
            .select('*, rooms(*)')
            .eq('user_id', uid);
          if (refreshedRooms) setMemberships(refreshedRooms);
          selectActiveRoom(invitedRoom);
          return;
        }
      }
    }

    // Restore last selected room on page refresh instead of jumping to the old first room
    if (!activeRoom) {
      const savedRoomId = localStorage.getItem('selected_room_id');
      const savedRoom = currentRooms.find(
        (r) => r.room_id === savedRoomId && r.status === 'approved'
      );
      if (savedRoom) {
        selectActiveRoom(savedRoom.rooms);
      } else {
        const approved = currentRooms.find((r) => r.status === 'approved');
        if (approved) selectActiveRoom(approved.rooms);
      }
    }
  }, [session, activeRoom, selectActiveRoom]);

  const handleConfirmJoinInvitedRoom = async () => {
    if (!session?.user || !inviteConflictRoom) return;
    setJoiningInvite(true);
    await joinRoomDirectly(session.user.id, inviteConflictRoom);

    const { data: refreshedRooms } = await supabase
      .from('room_members')
      .select('*, rooms(*)')
      .eq('user_id', session.user.id);

    if (refreshedRooms) setMemberships(refreshedRooms);
    selectActiveRoom(inviteConflictRoom);
    setInviteConflictRoom(null);
    setExistingRoomChoice(null);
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
    const rid = activeRoom.id;

    if (navigator.onLine) {
      await flushSyncQueue();
      await pullRoomExpenses(rid);

      const [{ data: mems }, { data: cats }] = await Promise.all([
        supabase.from('room_members').select('*, profiles(full_name, email)').eq('room_id', rid),
        supabase.from('categories').select('*').eq('room_id', rid).order('name')
      ]);
      if (mems) setRoomMembers(mems);
      if (cats) setCategories(cats);
    }
    await refreshLocalState(rid);
  }, [activeRoom, refreshLocalState]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  useEffect(() => {
    loadRoomDetails();
  }, [loadRoomDetails]);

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

  if (!session) return <Auth />;

  const currentMembership = memberships.find((m) => m.room_id === activeRoom?.id && m.status === 'approved');
  const isAdmin = currentMembership?.role === 'admin';
  const approvedMembers = roomMembers.filter((m) => m.status === 'approved');
  const totalContribution = approvedMembers.reduce((s, m) => s + Number(m.monthly_contribution || 0), 0);

  return (
    <BrowserRouter>
      {/* Popup Dialogue Box when user is already in another room */}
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
              . Would you like to join{' '}
              <span className="font-semibold text-emerald-600">
                {inviteConflictRoom.name}
              </span>{' '}
              instead?
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={handleConfirmJoinInvitedRoom}
                disabled={joiningInvite}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-md transition active:scale-[0.99]"
              >
                {joiningInvite ? 'Joining Room...' : 'Anyway, Join This Room'}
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
                  expenses={expenses}
                  totalContribution={totalContribution}
                  memberCount={approvedMembers.length}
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
                  totalContribution={totalContribution}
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
