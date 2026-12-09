import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { apiRequest } from '../api.ts';
import { PublicLayout } from '../components/PublicLayout.tsx';
import type { UserRole } from '../types.ts';

interface SignupPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function SignupPage({ currentPath, navigate }: SignupPageProps) {
  const [employeeId, setEmployeeId] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('dept_head');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters long!');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: employeeId,
          username,
          email,
          full_name: fullName,
          password,
          role,
          department,
        }),
      });
      setSuccess(res.message);
      setEmployeeId('');
      setUsername('');
      setEmail('');
      setFullName('');
      setPassword('');
      setDepartment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout currentPath={currentPath} navigate={navigate} backgroundStyle="gradient-auth">
      <div className="max-w-md mx-auto my-8 px-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white/95 backdrop-blur-md rounded-2xl p-8 shadow-2xl space-y-4"
        >
          <h2 className="text-2xl sm:text-3xl font-bold text-center text-slate-800">Sign Up</h2>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-lg text-sm">
              {success}{' '}
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="font-semibold underline cursor-pointer"
              >
                Login here
              </button>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Employee ID</label>
            <input
              type="text"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none bg-white"
            >
              <option value="admin">Admin</option>
              <option value="dept_head">Department Head</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Department (optional)
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Computer Science"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-gradient-to-r from-[#ff6f61] to-[#ffcb77] hover:opacity-95 text-slate-900 font-bold shadow transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Creating Account...' : 'Register'}
          </button>
        </form>
      </div>
    </PublicLayout>
  );
}
