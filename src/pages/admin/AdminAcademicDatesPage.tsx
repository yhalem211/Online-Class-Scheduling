import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Pencil, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import type { AcademicDate } from '../../types.ts';

interface AdminAcademicDatesPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function AdminAcademicDatesPage({ currentPath, navigate }: AdminAcademicDatesPageProps) {
  const [dates, setDates] = useState<AcademicDate[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [academicYear, setAcademicYear] = useState('');
  const [semester, setSemester] = useState('1st semester');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadDates = useCallback(async () => {
    try {
      const res = await apiRequest<{ academic_dates: AcademicDate[] }>(
        '/api/admin/academic-dates'
      );
      setDates(res.academic_dates);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic dates.');
    }
  }, []);

  useEffect(() => {
    void loadDates();
  }, [loadDates]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      if (editingId) {
        const res = await apiRequest<{ message: string }>(
          `/api/admin/academic-dates/${editingId}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              academic_year: academicYear,
              semester,
              start_date: startDate,
              end_date: endDate,
            }),
          }
        );
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/admin/academic-dates', {
          method: 'POST',
          body: JSON.stringify({
            academic_year: academicYear,
            semester,
            start_date: startDate,
            end_date: endDate,
          }),
        });
        setMessage(res.message);
      }
      setEditingId(null);
      setAcademicYear('');
      setSemester('1st semester');
      setStartDate('');
      setEndDate('');
      await loadDates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save academic dates.');
    }
  };

  const handleDelete = async (dateId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/admin/academic-dates/${dateId}`,
        { method: 'DELETE' }
      );
      setMessage(res.message);
      await loadDates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete academic date.');
    }
  };

  return (
    <PortalLayout currentPath={currentPath} navigate={navigate} title="Set Academic Dates">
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
              <CalendarDays className="w-5 h-5 text-indigo-600" />
              {editingId ? 'Edit Academic Date' : 'Add Academic Date'}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Academic Year
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                required
                placeholder="e.g. 2025-2026"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Semester
              </label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="1st semester">1st Semester</option>
                <option value="2nd semester">2nd Semester</option>
                <option value="Summer">Summer</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
              >
                {editingId ? 'Update Dates' : 'Set Academic Dates'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setAcademicYear('');
                    setSemester('1st semester');
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="py-2.5 px-4 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-200">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Academic Dates Schedule</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="px-4 py-3 text-left">Academic Year</th>
                    <th className="px-4 py-3 text-left">Semester</th>
                    <th className="px-4 py-3 text-left">Start Date</th>
                    <th className="px-4 py-3 text-left">End Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dates.map((d) => (
                    <tr key={d.date_id} className="border-b border-slate-200 hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{d.academic_year}</td>
                      <td className="px-4 py-3 text-slate-700">{d.semester}</td>
                      <td className="px-4 py-3 text-slate-600">{d.start_date}</td>
                      <td className="px-4 py-3 text-slate-600">{d.end_date}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(d.date_id);
                            setAcademicYear(d.academic_year);
                            setSemester(d.semester);
                            setStartDate(d.start_date);
                            setEndDate(d.end_date);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(d.date_id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
