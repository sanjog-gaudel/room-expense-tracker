import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Copy, Users, Plus, LogIn } from 'lucide-react';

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
    const cleanCode = joinCode.trim().toUpperCase();
    if (!cleanCode) return;

    const { data: room } = await supabase
      .from('rooms')
      .select('id, name')
      .eq('room_code', cleanCode)
      .single();

    if (!room) {
      setStatusMsg('Invalid Room Code.');
      return;
    }

    const { error } = await supabase.from('room_members').insert({
      room_id: room.id,
      user_id: userId,
      role: 'member',
      status: 'pending'
    });

    setJoinCode('');
    setStatusMsg(
      error
        ? 'You already requested or joined this room.'
        : `Join request sent for "${room.name}". Ask the Room Admin to approve you.`
    );
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold flex items-center gap-2">
        <Users className="w-5 h-5 text-emerald-600" /> Room Sharing & Invites
      </h1>

      {statusMsg && (
        <div className="p-3 bg-emerald-50 text-emerald-800 text-sm rounded-xl border border-emerald-200">
          {statusMsg}
        </div>
      )}

      {activeRoom && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">Active Room Invite Code</p>
            <p className="text-2xl font-mono font-bold tracking-widest text-emerald-600 mt-1">
              {activeRoom.room_code}
            </p>
          </div>
          <button
            onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/rooms?code=${activeRoom.room_code}`);
              setStatusMsg('Invite link copied to clipboard!');
            }}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-xl flex items-center gap-2"
          >
            <Copy className="w-4 h-4" /> Copy Invite Link
          </button>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <form onSubmit={handleCreateRoom} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5"><Plus className="w-4 h-4" /> Create New Room</h2>
          <input
            type="text"
            placeholder="e.g., Flat 302 / Hostel Room 14"
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border rounded-xl dark:bg-slate-800 dark:border-slate-700"
          />
          <button type="submit" className="w-full py-2 bg-emerald-600 text-white text-sm font-medium rounded-xl">
            Create Room
          </button>
        </form>

        <form onSubmit={handleJoinRoom} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5"><LogIn className="w-4 h-4" /> Join Existing Room</h2>
          <input
            type="text"
            placeholder="Enter 6-character Room Code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            className="w-full px-3.5 py-2 text-sm font-mono uppercase border rounded-xl dark:bg-slate-800 dark:border-slate-700"
          />
          <button type="submit" className="w-full py-2 bg-slate-800 text-white text-sm font-medium rounded-xl">
            Request to Join
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <h2 className="text-sm font-semibold mb-3">Your Rooms</h2>
        <div className="space-y-2">
          {rooms.map((r) => (
            <button
              key={r.room_id}
              onClick={() => onSelectRoom(r.rooms)}
              className={`w-full text-left p-3 rounded-xl border flex justify-between items-center ${
                activeRoom?.id === r.room_id
                  ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <p className="font-medium text-sm">{r.rooms?.name}</p>
                <p className="text-xs text-slate-500">Code: {r.rooms?.room_code} • Role: {r.role.toUpperCase()}</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                {r.status}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
