import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Copy, Users, Plus, LogIn, Clock } from 'lucide-react';

interface RoomSharingProps {
  userId: string;
  rooms: any[];
  activeRoom: any;
  onSelectRoom: (room: any) => void;
  onRefresh: () => void;
}

export default function RoomSharing({ userId, rooms, activeRoom, onSelectRoom, onRefresh }: RoomSharingProps) {
  const [newRoomName, setNewRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const { data, error } = await supabase
      .from('rooms')
      .insert({ name: newRoomName.trim(), room_code: code, created_by: userId })
      .select()
      .single();

    if (!error && data) {
      setNewRoomName('');
      setStatusMsg(`Room "${data.name}" created! Share code: ${data.room_code}`);
      onRefresh();
    } else if (error) {
      setStatusMsg(error.message);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCode.trim();
    if (!cleanCode) return;

    const { data: room } = await supabase
      .from('rooms')
      .select('*')
      .ilike('room_code', cleanCode)
      .maybeSingle();

    if (!room) {
      setStatusMsg('Invalid Room Code.');
      return;
    }

    // Check if user already has a membership row in this room
    const { data: existing } = await supabase
      .from('room_members')
      .select('*')
      .eq('room_id', room.id)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      setJoinCode('');
      if (existing.status === 'approved') {
        setStatusMsg(`You are already an approved member of "${room.name}".`);
        onSelectRoom(room);
      } else if (existing.status === 'pending') {
        setStatusMsg(`Your request to join "${room.name}" is already waiting for Admin approval.`);
      } else {
        const { error: resubmitErr } = await supabase
          .from('room_members')
          .update({ status: 'pending' })
          .eq('id', existing.id);
        setStatusMsg(
          resubmitErr
            ? resubmitErr.message
            : `Join request re-sent for "${room.name}". Waiting for Admin approval.`
        );
      }
      onRefresh();
      return;
    }

    const { error } = await supabase.from('room_members').insert({
      room_id: room.id,
      user_id: userId,
      role: 'member',
      status: 'pending'
    });

    setJoinCode('');
    if (error) {
      setStatusMsg(`Could not send join request: ${error.message}`);
    } else {
      setStatusMsg(
        `Join request sent for "${room.name}"! You will gain access once the Room Admin approves your request.`
      );
    }
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold flex items-center gap-2">
        <Users className="w-5 h-5 text-teal-700" /> Room Sharing & Invites
      </h1>

      {statusMsg && (
        <div className="p-3 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200 text-sm rounded-xl border border-teal-200 dark:border-teal-900">
          {statusMsg}
        </div>
      )}

      {activeRoom && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">Active Room Invite Code</p>
            <p className="text-2xl font-mono font-bold tracking-widest text-teal-700 dark:text-teal-400 mt-1">
              {activeRoom.room_code}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/?code=${activeRoom.room_code}`);
              setStatusMsg('Invite link copied to clipboard!');
            }}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-xl flex items-center gap-2 transition"
          >
            <Copy className="w-4 h-4" /> Copy Invite Link
          </button>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <form onSubmit={handleCreateRoom} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-teal-700" /> Create New Room
          </h2>
          <input
            type="text"
            placeholder="e.g., Flat 302 / Hostel Room 14"
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700"
          />
          <button type="submit" className="w-full py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-xl transition">
            Create Room
          </button>
        </form>

        <form onSubmit={handleJoinRoom} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <LogIn className="w-4 h-4 text-teal-700" /> Request to Join Room
          </h2>
          <input
            type="text"
            placeholder="Enter 6-character Room Code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl dark:bg-slate-800 dark:border-slate-700"
          />
          <button type="submit" className="w-full py-2 bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium rounded-xl transition">
            Send Join Request
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <h2 className="text-sm font-semibold mb-3">Your Rooms</h2>
        <div className="space-y-2">
          {rooms.map((r) => {
            const isApproved = r.status === 'approved';
            const isPending = r.status === 'pending';

            return (
              <button
                key={r.room_id}
                type="button"
                onClick={() => {
                  if (isApproved) {
                    onSelectRoom(r.rooms);
                  } else if (isPending) {
                    setStatusMsg(
                      `Your membership in "${r.rooms?.name}" is waiting for the Room Admin to approve it.`
                    );
                  } else {
                    setStatusMsg(`Your request to join "${r.rooms?.name}" was declined by the Admin.`);
                  }
                }}
                className={`w-full text-left p-3 rounded-xl border flex justify-between items-center transition ${
                  activeRoom?.id === r.room_id && isApproved
                    ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30'
                    : isApproved
                    ? 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    : 'border-amber-200/80 dark:border-amber-900/50 bg-amber-50/30 dark:bg-amber-950/10 cursor-not-allowed'
                }`}
              >
                <div>
                  <p className="font-medium text-sm">{r.rooms?.name}</p>
                  <p className="text-xs text-slate-500">
                    Code: {r.rooms?.room_code} • Role: {r.role.toUpperCase()}
                  </p>
                </div>
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1 ${
                    isApproved
                      ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                      : isPending
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                  }`}
                >
                  {isPending && <Clock className="w-3 h-3" />}
                  {isPending ? 'Pending Approval' : r.status}
                </span>
              </button>
            );
          })}
          {rooms.length === 0 && (
            <p className="text-xs text-slate-400 py-2">
              You are not in any room yet. Create one above or enter an invite code.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
