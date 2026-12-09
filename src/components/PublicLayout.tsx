import React from 'react';
import { Calendar, Home, LogIn, MessageSquare, UserPlus, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface PublicLayoutProps {
  currentPath: string;
  navigate: (path: string) => void;
  children: React.ReactNode;
  backgroundStyle?: 'campus' | 'gradient-auth' | 'gradient-feedback' | 'schedule';
}

export function PublicLayout({
  currentPath,
  navigate,
  children,
  backgroundStyle = 'campus',
}: PublicLayoutProps) {
  const { user } = useAuth();

  const navItems = [
    { path: '/', label: 'Home', icon: Home },
    { path: '/public-schedule', label: 'View Schedule', icon: Calendar },
    { path: '/login', label: 'Login', icon: LogIn },
    { path: '/signup', label: 'Sign Up', icon: UserPlus },
    { path: '/feedback', label: 'Give Feedback', icon: MessageSquare },
  ];

  const bgClasses =
    backgroundStyle === 'campus'
      ? 'bg-slate-900 bg-cover bg-center bg-fixed'
      : backgroundStyle === 'gradient-auth'
      ? 'bg-gradient-to-br from-slate-300 via-blue-600 to-purple-600'
      : backgroundStyle === 'gradient-feedback'
      ? 'bg-gradient-to-br from-rose-500 via-fuchsia-600 to-purple-700'
      : 'bg-gradient-to-br from-slate-100 via-indigo-50 to-sky-100';

  return (
    <div
      className={`min-h-screen flex flex-col ${bgClasses}`}
      style={
        backgroundStyle === 'campus'
          ? {
              backgroundImage:
                "linear-gradient(rgba(15, 23, 42, 0.45), rgba(15, 23, 42, 0.55)), url('/image/Featured.webp')",
            }
          : undefined
      }
    >
      <header className="no-print bg-gradient-to-r from-[#4e54c8] to-[#8f94fb] text-white shadow-lg">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col items-center gap-3">
          <div className="flex items-center gap-4">
            <img
              src="/image/DMUlog.png"
              alt="Markos University Logo"
              className="w-24 h-24 object-contain rounded-full bg-white/90 p-1.5 shadow-md transition-transform duration-500 hover:rotate-6 cursor-pointer"
              onClick={() => navigate('/')}
            />
            <div className="text-center sm:text-left">
              <p className="text-xs uppercase tracking-widest text-indigo-100 font-semibold">
                Debre Markos University · Burie Campus
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Online Class Scheduling System
              </h1>
            </div>
          </div>

          <nav aria-label="Primary navigation">
            <ul className="flex flex-wrap justify-center gap-2 sm:gap-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = currentPath === item.path;
                return (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => navigate(item.path)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'bg-white/15 text-white hover:bg-white/30'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  </li>
                );
              })}
              {user && (
                <li>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        user.role === 'admin'
                          ? '/admin'
                          : user.role === 'dept_head'
                          ? '/dept-head'
                          : '/files'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm transition-all cursor-pointer"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    {user.role === 'admin' || user.role === 'dept_head'
                      ? 'Dashboard'
                      : 'File Storage'}
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full">{children}</main>

      <footer className="no-print bg-[#2c3e50] text-slate-200 py-5 px-4 text-center text-sm">
        <p>
          © 2025 Markos University. All rights reserved. Debre Markos University, Burie Campus,
          Burie Town, Ethiopia.
        </p>
      </footer>
    </div>
  );
}
