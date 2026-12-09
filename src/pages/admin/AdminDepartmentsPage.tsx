import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import type { Department } from '../../types.ts';

interface AdminDepartmentsPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

interface HeadOption {
  user_id: number;
  full_name: string;
  username: string;
}

export function AdminDepartmentsPage({ currentPath, navigate }: AdminDepartmentsPageProps) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [allHeads, setAllHeads] = useState<HeadOption[]>([]);
  const [editingDept, setEditingDept] = useState<Department | null>(null);

  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [headId, setHeadId] = useState<string>('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<{
        departments: Department[];
        all_dept_heads: HeadOption[];
      }>('/api/admin/departments');
      setDepartments(res.departments);
      setAllHeads(res.all_dept_heads);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load departments.');
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const startEdit = (dept: Department) => {
    setEditingDept(dept);
    setDeptName(dept.dept_name);
    setDeptCode(dept.dept_code);
    setHeadId(dept.head_id ? String(dept.head_id) : '');
    setMessage('');
    setError('');
  };

  const resetForm = () => {
    setEditingDept(null);
    setDeptName('');
    setDeptCode('');
    setHeadId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      if (editingDept) {
        const res = await apiRequest<{ message: string }>(
          `/api/admin/departments/${editingDept.dept_id}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              dept_name: deptName,
              dept_code: deptCode,
              head_id: headId ? Number(headId) : null,
            }),
          }
        );
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/admin/departments', {
          method: 'POST',
          body: JSON.stringify({
            dept_name: deptName,
            dept_code: deptCode,
            head_id: headId ? Number(headId) : null,
          }),
        });
        setMessage(res.message);
      }
      resetForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    }
  };

  const handleDelete = async (deptId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/departments/${deptId}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      setConfirmDeleteId(null);
      if (editingDept?.dept_id === deptId) resetForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <PortalLayout currentPath={currentPath} navigate={navigate} title="Manage Departments">
      <div className="space-y-6">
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

        <div className="grid lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4 h-fit"
          >
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" />
              {editingDept ? 'Edit Department' : 'Register Department'}
            </h2>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Department Name
              </label>
              <input
                type="text"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                required
                placeholder="e.g. Computer Science"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Department Code
              </label>
              <input
                type="text"
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
                required
                placeholder="e.g. cs1"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Assign Department Head
              </label>
              <select
                value={headId}
                onChange={(e) => setHeadId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- Not Assigned --</option>
                {allHeads.map((h) => (
                  <option key={h.user_id} value={h.user_id}>
                    {h.full_name} ({h.username})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition cursor-pointer"
              >
                {editingDept ? 'Update Department' : 'Add Department'}
              </button>
              {editingDept && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="py-2.5 px-4 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-sm transition cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Existing Departments</h2>
            {departments.length === 0 ? (
              <p className="text-slate-500 text-sm">No departments registered yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-800 text-white">
                      <th className="px-4 py-3 text-left">Department Name</th>
                      <th className="px-4 py-3 text-left">Code</th>
                      <th className="px-4 py-3 text-left">Department Head</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departments.map((dept) => (
                      <tr key={dept.dept_id} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-800">{dept.dept_name}</td>
                        <td className="px-4 py-3 text-slate-600">{dept.dept_code}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {dept.head_name || 'Not Assigned'}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEdit(dept)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          {confirmDeleteId === dept.dept_id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(dept.dept_id)}
                                className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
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
                              onClick={() => setConfirmDeleteId(dept.dept_id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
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
            )}
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
