import React, { useState } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface LoginPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function LoginPage({ currentPath, navigate }: LoginPageProps) {
  const { login, loginWithGoogle } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectByRole = (role: string) => {
    if (role === 'admin') {
      navigate('/admin');
    } else if (role === 'dept_head') {
      navigate('/dept-head');
    } else {
      navigate('/files');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(username, password);
      redirectByRole(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      const user = await loginWithGoogle();
      redirectByRole(user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout currentPath={currentPath} navigate={navigate} backgroundStyle="gradient-auth">
      <div className="max-w-4xl mx-auto my-10 px-4">
        <div className="grid md:grid-cols-2 gap-6 items-stretch">
          <div className="bg-white/15 backdrop-blur-md border border-white/30 rounded-2xl p-8 text-white shadow-xl flex flex-col items-center justify-center text-center">
            <img
              src="/image/admin.jpg"
              alt="Portal Access"
              className="w-32 h-32 object-cover rounded-full border-4 border-white/40 shadow-lg mb-4"
            />
            <h2 className="text-2xl font-bold mb-2">Staff & File Portal</h2>
            <p className="text-sm sm:text-base text-white/90 leading-relaxed">
              Welcome to the Login panel where Administrators, Department Heads, and staff can
              authenticate to manage schedules and stored files.
            </p>
          </div>

          <div className="bg-white/95 backdrop-blur-md border border-white/40 rounded-2xl p-8 shadow-xl space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-center bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Login
            </h2>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm font-medium text-center">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold shadow-xs transition flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-xs uppercase text-slate-400 font-semibold">
                or staff credentials
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-lg border-2 border-blue-400 focus:border-purple-500 focus:outline-none text-slate-800"
                  placeholder="Enter username"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 pr-11 rounded-lg border-2 border-blue-400 focus:border-purple-500 focus:outline-none text-slate-800"
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-purple-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Signing in...' : 'Login'}
              </button>
            </form>

            <p className="text-center text-sm text-slate-600">
              Need an account?{' '}
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="text-blue-600 hover:underline font-semibold cursor-pointer"
              >
                Sign Up here
              </button>
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
