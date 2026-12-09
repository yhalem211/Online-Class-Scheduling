import { useCallback, useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Feedback } from '../../types.ts';

interface ManageFeedbackPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function ManageFeedbackPage({ currentPath, navigate }: ManageFeedbackPageProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [entries, setEntries] = useState<Feedback[]>([]);
  const [roleFilter, setRoleFilter] = useState<'all' | 'Student' | 'Instructor'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadFeedback = useCallback(async () => {
    try {
      const res = await apiRequest<{ feedback: Feedback[] }>(
        `/api/feedback?role=${roleFilter}`
      );
      setEntries(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load feedback.');
    }
  }, [roleFilter]);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const handleMarkRead = async (feedbackId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/feedback/${feedbackId}/read`, {
        method: 'PATCH',
      });
      setMessage(res.message);
      await loadFeedback();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark as read.');
    }
  };

  const handleDelete = async (feedbackId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/feedback/${feedbackId}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      setConfirmDeleteId(null);
      await loadFeedback();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete feedback.');
    }
  };

  return (
    <PortalLayout
      currentPath={currentPath}
      navigate={navigate}
      title={isAdmin ? 'Manage Feedback' : 'View Feedback'}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-xl shadow-sm border border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Submitted Feedback</h2>
            <p className="text-sm text-slate-500">
              Feedback submitted by students and instructors.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-slate-700">Filter Role:</label>
            <select
              value={roleFilter}
              onChange={(e) =>
                setRoleFilter(e.target.value as 'all' | 'Student' | 'Instructor')
              }
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
            >
              <option value="all">All</option>
              <option value="Student">Student</option>
              <option value="Instructor">Instructor</option>
            </select>
          </div>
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

        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 overflow-x-auto">
          {entries.length === 0 ? (
            <p className="text-slate-500 text-sm text-center py-6">No feedback entries found.</p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">ID</th>
                  <th className="px-4 py-3 text-left">Message</th>
                  <th className="px-4 py-3 text-left">Submitted At</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((item) => (
                  <tr key={item.feedback_id} className="border-b border-slate-200 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{item.role}</td>
                    <td className="px-4 py-3 text-slate-700">{item.name}</td>
                    <td className="px-4 py-3 text-slate-600">{item.user_id || '—'}</td>
                    <td className="px-4 py-3 text-slate-700 max-w-md">{item.feedback_message}</td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {item.submitted_at}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                          item.is_read === 1
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.is_read === 1 ? 'Read' : 'Unread'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {item.is_read === 0 && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(item.feedback_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Mark Read
                        </button>
                      )}
                      {isAdmin &&
                        (confirmDeleteId === item.feedback_id ? (
                          <span className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(item.feedback_id)}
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
                            onClick={() => setConfirmDeleteId(item.feedback_id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </PortalLayout>
  );
}
