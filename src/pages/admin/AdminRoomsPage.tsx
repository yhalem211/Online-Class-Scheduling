import React, { useCallback, useEffect, useState } from 'react';
import { Building2, DoorOpen, Pencil, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import type { Building, Room, RoomType } from '../../types.ts';

interface AdminRoomsPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function AdminRoomsPage({ currentPath, navigate }: AdminRoomsPageProps) {
  const [activeTab, setActiveTab] = useState<'buildings' | 'rooms'>('buildings');
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | RoomType>('all');

  // Building form state
  const [editingBuildingId, setEditingBuildingId] = useState<number | null>(null);
  const [buildingName, setBuildingName] = useState('');
  const [location, setLocation] = useState('');
  const [confirmDeleteBuildingId, setConfirmDeleteBuildingId] = useState<number | null>(null);

  // Room form state
  const [editingRoomId, setEditingRoomId] = useState<number | null>(null);
  const [roomBuildingId, setRoomBuildingId] = useState('');
  const [roomName, setRoomName] = useState('');
  const [roomType, setRoomType] = useState<RoomType>('Regular');
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<number | null>(null);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [bldRes, roomRes] = await Promise.all([
        apiRequest<{ buildings: Building[] }>('/api/admin/buildings'),
        apiRequest<{ rooms: Room[] }>(`/api/admin/rooms?type=${typeFilter}`),
      ]);
      setBuildings(bldRes.buildings);
      setRooms(roomRes.rooms);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load buildings and rooms.');
    }
  }, [typeFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleBuildingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      if (editingBuildingId) {
        const res = await apiRequest<{ message: string }>(
          `/api/admin/buildings/${editingBuildingId}`,
          {
            method: 'PUT',
            body: JSON.stringify({ building_name: buildingName, location }),
          }
        );
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/admin/buildings', {
          method: 'POST',
          body: JSON.stringify({ building_name: buildingName, location }),
        });
        setMessage(res.message);
      }
      setEditingBuildingId(null);
      setBuildingName('');
      setLocation('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save building.');
    }
  };

  const handleDeleteBuilding = async (id: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/buildings/${id}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      setConfirmDeleteBuildingId(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot delete building.');
    }
  };

  const handleRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      if (editingRoomId) {
        const res = await apiRequest<{ message: string }>(`/api/admin/rooms/${editingRoomId}`, {
          method: 'PUT',
          body: JSON.stringify({
            building_id: Number(roomBuildingId),
            room_name: roomName,
            type: roomType,
          }),
        });
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/admin/rooms', {
          method: 'POST',
          body: JSON.stringify({
            building_id: Number(roomBuildingId),
            room_name: roomName,
            type: roomType,
          }),
        });
        setMessage(res.message);
      }
      setEditingRoomId(null);
      setRoomBuildingId('');
      setRoomName('');
      setRoomType('Regular');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save room.');
    }
  };

  const handleDeleteRoom = async (id: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/rooms/${id}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      setConfirmDeleteRoomId(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot delete room.');
    }
  };

  return (
    <PortalLayout
      currentPath={currentPath}
      navigate={navigate}
      title="Manage Buildings & Rooms"
    >
      <div className="space-y-6">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('buildings');
              setMessage('');
              setError('');
            }}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm transition cursor-pointer ${
              activeTab === 'buildings'
                ? 'bg-indigo-600 text-white shadow'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Manage Buildings
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('rooms');
              setMessage('');
              setError('');
            }}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm transition cursor-pointer ${
              activeTab === 'rooms'
                ? 'bg-indigo-600 text-white shadow'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <DoorOpen className="w-4 h-4" />
            Manage Rooms
          </button>
        </div>

        {message && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-medium">
            {message}
          </div>
        )}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-lg text-sm font-medium">
            {error}
          </div>
        )}

        {activeTab === 'buildings' ? (
          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleBuildingSubmit}
              className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4 h-fit"
            >
              <h2 className="text-lg font-bold text-slate-800">
                {editingBuildingId ? 'Edit Building' : 'Add Building'}
              </h2>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Building Name
                </label>
                <input
                  type="text"
                  value={buildingName}
                  onChange={(e) => setBuildingName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
                >
                  {editingBuildingId ? 'Update Building' : 'Add Building'}
                </button>
                {editingBuildingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBuildingId(null);
                      setBuildingName('');
                      setLocation('');
                    }}
                    className="py-2.5 px-4 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-200">
              <h2 className="text-lg font-bold text-slate-800 mb-4">Registered Buildings</h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-800 text-white">
                      <th className="px-4 py-3 text-left">ID</th>
                      <th className="px-4 py-3 text-left">Building Name</th>
                      <th className="px-4 py-3 text-left">Location</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {buildings.map((b) => (
                      <tr key={b.id} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-500">{b.id}</td>
                        <td className="px-4 py-3 font-medium text-slate-800">{b.building_name}</td>
                        <td className="px-4 py-3 text-slate-600">{b.location}</td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBuildingId(b.id);
                              setBuildingName(b.building_name);
                              setLocation(b.location);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          {confirmDeleteBuildingId === b.id ? (
                            <span className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteBuilding(b.id)}
                                className="px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBuildingId(null)}
                                className="px-2.5 py-1.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBuildingId(b.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleRoomSubmit}
              className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4 h-fit"
            >
              <h2 className="text-lg font-bold text-slate-800">
                {editingRoomId ? 'Edit Room' : 'Add Room'}
              </h2>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Building
                </label>
                <select
                  value={roomBuildingId}
                  onChange={(e) => setRoomBuildingId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">Select Building</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.building_name} ({b.location})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Room Name
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Type</label>
                <select
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value as RoomType)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Regular">Regular</option>
                  <option value="Lab">Lab</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
                >
                  {editingRoomId ? 'Update Room' : 'Add Room'}
                </button>
                {editingRoomId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoomId(null);
                      setRoomBuildingId('');
                      setRoomName('');
                      setRoomType('Regular');
                    }}
                    className="py-2.5 px-4 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-800">Rooms</h2>
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-slate-600">Filter by Type:</label>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as 'all' | RoomType)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    <option value="all">All</option>
                    <option value="Lab">Lab</option>
                    <option value="Regular">Regular</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-800 text-white">
                      <th className="px-4 py-3 text-left">ID</th>
                      <th className="px-4 py-3 text-left">Building</th>
                      <th className="px-4 py-3 text-left">Room Name</th>
                      <th className="px-4 py-3 text-left">Type</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rooms.map((r) => (
                      <tr key={r.id} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-500">{r.id}</td>
                        <td className="px-4 py-3 text-slate-700">{r.building_name}</td>
                        <td className="px-4 py-3 font-medium text-slate-800">{r.room_name}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                              r.type === 'Lab'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {r.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRoomId(r.id);
                              setRoomBuildingId(String(r.building_id));
                              setRoomName(r.room_name);
                              setRoomType(r.type);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          {confirmDeleteRoomId === r.id ? (
                            <span className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteRoom(r.id)}
                                className="px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRoomId(null)}
                                className="px-2.5 py-1.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRoomId(r.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
