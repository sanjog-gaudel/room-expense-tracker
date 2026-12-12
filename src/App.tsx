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

  // 1. Capture invite code from URL before login/redirect clears it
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

  const loadUserData = useCallback(async () => {
    if (!session?.user) return;
    const uid = session.user.id;

    // 2. Check if user arrived via an invite link and auto-join them directly
    const pendingCode = localStorage.getItem('pending_room_code');
    if (pendingCode) {
      localStorage.removeItem('pending_room_code');
      const { data: invitedRoom } = await supabase
        .from('rooms')
        .select('*')
        .ilike('room_code', pendingCode)
        .single();

      if (invitedRoom) {
        const { data: existingMember } = await supabase
          .from('room_members')
          .select('*')
          .eq('room_id', invitedRoom.id)
          .eq('user_id', uid)
          .maybeSingle();

        if (!existingMember) {
          await supabase.from('room_members').insert({
            room_id: invitedRoom.id,
            user_id: uid,
            role: 'member',
            status: 'approved'
          });
        } else if (existingMember.status !== 'approved') {
          await supabase
            .from('room_members')
            .update({ status: 'approved' })
            .eq('room_id', invitedRoom.id)
            .eq('user_id', uid);
        }
        setActiveRoom(invitedRoom);
      }
    }

    const { data: prof } = await supabase.from('profiles').select('*').eq('id', uid).single();
    if (prof) setProfile(prof);

    const { data: roomsData } = await supabase
      .from('room_members')
      .select('*, rooms(*)')
      .eq('user_id', uid);

    if (roomsData) {
      setMemberships(roomsData);
      const approved = roomsData.find((r) => r.status === 'approved');
      if (approved && !activeRoom) setActiveRoom(approved.rooms);
    }
  }, [session, activeRoom]);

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
      <Layout isAdmin={isAdmin} isOnline={isOnline} pendingCount={pendingCount} roomName={activeRoom?.name}>
        {!activeRoom ? (
          <RoomSharing
            userId={session.user.id}
            rooms={memberships}
            activeRoom={activeRoom}
            onSelectRoom={setActiveRoom}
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
                  onSelectRoom={setActiveRoom}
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
