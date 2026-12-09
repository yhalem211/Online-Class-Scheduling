import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { apiRequest } from '../api.ts';
import { PublicLayout } from '../components/PublicLayout.tsx';

interface FeedbackPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function FeedbackPage({ currentPath, navigate }: FeedbackPageProps) {
  const [role, setRole] = useState<'Student' | 'Instructor'>('Student');
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          role,
          name,
          id,
          feedback_message: feedbackMessage,
        }),
      });
      setSuccess(res.message);
      setName('');
      setId('');
      setFeedbackMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout
      currentPath={currentPath}
      navigate={navigate}
      backgroundStyle="gradient-feedback"
    >
      <div className="max-w-lg mx-auto my-8 px-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white/95 backdrop-blur-md rounded-2xl p-8 shadow-2xl space-y-4"
        >
          <h2 className="text-2xl sm:text-3xl font-bold text-center text-slate-800">
            Give Feedback
          </h2>
          <p className="text-sm text-center text-slate-500">
            Students and instructors can report schedule conflicts or share suggestions.
          </p>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-lg text-sm">
              {success}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'Student' | 'Instructor')}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white focus:border-purple-500 focus:outline-none"
            >
              <option value="Student">Student</option>
              <option value="Instructor">Instructor</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Enter your name"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-purple-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              {role === 'Student' ? 'Student ID (STU-12345)' : 'Employee ID (EMP-12345)'}
            </label>
            <input
              type="text"
              value={id}
              onChange={(e) => setId(e.target.value)}
              required
              placeholder={role === 'Student' ? 'STU-12345' : 'EMP-12345'}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-purple-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Feedback Message
            </label>
            <textarea
              rows={4}
              value={feedbackMessage}
              onChange={(e) => setFeedbackMessage(e.target.value)}
              required
              placeholder="Write your feedback or schedule issue here..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-purple-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-gradient-to-r from-rose-500 to-purple-600 hover:opacity-95 text-white font-semibold shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}
