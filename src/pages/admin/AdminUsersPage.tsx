import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Power, Trash2, UserPlus } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import type { Department, PublicUser, UserRole } from '../../types.ts';

interface AdminUsersPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

interface UserRow extends PublicUser {
  dept_name: string | null;
}

export function AdminUsersPage({ currentPath, navigate }: AdminUsersPageProps) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);

  const [employeeId, setEmployeeId] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('dept_head');
  const [deptSelectionType, setDeptSelectionType] = useState<'existing' | 'new'>('existing');
  const [departmentId, setDepartmentId] = useState('');
  const [newDepartmentName, setNewDepartmentName] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<{ users: UserRow[]; departments: Department[] }>(
        '/api/admin/users'
      );
      setUsers(res.users);
      setDepartments(res.departments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingUserId(null);
    setEmployeeId('');
    setUsername('');
    setEmail('');
    setFullName('');
    setPassword('');
    setRole('dept_head');
    setDeptSelectionType('existing');
    setDepartmentId('');
    setNewDepartmentName('');
  };

  const startEdit = (u: UserRow) => {
    setShowForm(true);
    setEditingUserId(u.user_id);
    setEmployeeId(u.employee_id);
    setUsername(u.username);
    setEmail(u.email);
    setFullName(u.full_name);
    setPassword('');
    setRole(u.role);
    setDeptSelectionType('existing');
    setDepartmentId(u.department_id ? String(u.department_id) : '');
    setNewDepartmentName('');
    setMessage('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const payload = {
        employee_id: employeeId,
        username,
        email,
        full_name: fullName,
        password: password || undefined,
        role,
        department_selection_type: deptSelectionType,
        department_id: departmentId ? Number(departmentId) : undefined,
        new_department_name: newDepartmentName || undefined,
      };
      if (editingUserId) {
        const res = await apiRequest<{ message: string }>(`/api/admin/users/${editingUserId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage(res.message);
      }
      resetForm();
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save user.');
    }
  };

  const handleToggleActive = async (userId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/users/${userId}/toggle-active`,
        { method: 'PATCH' }
      );
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleDelete = async (userId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/users/${userId}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      setConfirmDeleteId(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setConfirmDeleteId(null);
    }
  };

  return (
    <PortalLayout currentPath={currentPath} navigate={navigate} title="Manage Users">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Staff Accounts</h2>
            <p className="text-sm text-slate-500">
              Create, update, activate, or remove Admin and Department Head accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showForm && editingUserId) {
                resetForm();
              } else {
                setShowForm((prev) => !prev);
                if (!showForm) resetForm();
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Create New User'}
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

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 grid sm:grid-cols-2 gap-4"
          >
            <h3 className="sm:col-span-2 text-lg font-bold text-slate-800">
              {editingUserId ? 'Edit User Account' : 'Add New User Account'}
            </h3>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Employee ID
              </label>
              <input
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Password {editingUserId ? '(leave blank to keep current)' : ''}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={!editingUserId}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="dept_head">Department Head</option>
                <option value="admin">Admin</option>
                <option value="user">Standard User (Files)</option>
              </select>
            </div>

            {role === 'dept_head' && (
              <>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Department Selection
                  </label>
                  <select
                    value={deptSelectionType}
                    onChange={(e) => setDeptSelectionType(e.target.value as 'existing' | 'new')}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="existing">Existing Department</option>
                    <option value="new">Create New Department</option>
                  </select>
                </div>

                {deptSelectionType === 'existing' ? (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Department
                    </label>
                    <select
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      required
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">-- Select Department --</option>
                      {departments.map((d) => (
                        <option key={d.dept_id} value={d.dept_id}>
                          {d.dept_name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      New Department Name
                    </label>
                    <input
                      type="text"
                      value={newDepartmentName}
                      onChange={(e) => setNewDepartmentName(e.target.value)}
                      required
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                )}
              </>
            )}

            <div className="sm:col-span-2 flex gap-2 pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
              >
                {editingUserId ? 'Update User' : 'Create User'}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="px-5 py-2.5 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="px-4 py-3 text-left">Emp ID</th>
                <th className="px-4 py-3 text-left">Username</th>
                <th className="px-4 py-3 text-left">Full Name</th>
                <th className="px-4 py-3 text-left">Email</th>
                <th className="px-4 py-3 text-left">Role</th>
                <th className="px-4 py-3 text-left">Department</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.user_id} className="border-b border-slate-200 hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-600">{u.employee_id}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{u.username}</td>
                  <td className="px-4 py-3 text-slate-700">{u.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.dept_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        u.is_active === 1
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {u.is_active === 1 ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(u.user_id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Power className="w-3 h-3" />
                      {u.is_active === 1 ? 'Deactivate' : 'Activate'}
                    </button>
                    {confirmDeleteId === u.user_id ? (
                      <span className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(u.user_id)}
                          className="px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(u.user_id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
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
    </PortalLayout>
  );
}
