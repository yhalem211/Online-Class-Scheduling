import React from 'react';
import {
  Building2,
  Calendar,
  CalendarDays,
  FolderOpen,
  Home,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Users,
  BookOpen,
  Layers,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface PortalLayoutProps {
  currentPath: string;
  navigate: (path: string) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function PortalLayout({
  currentPath,
  navigate,
  title,
  subtitle,
  children,
}: PortalLayoutProps) {
  const { user, assignedDepartment, logout } = useAuth();

  const isAdmin = user?.role === 'admin';
  const isDeptHead = user?.role === 'dept_head';

  const adminLinks = [
    { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/admin/departments', label: 'Manage Departments', icon: Building2 },
    { path: '/admin/rooms', label: 'Buildings & Rooms', icon: Layers },
    { path: '/admin/academic-dates', label: 'Academic Dates', icon: CalendarDays },
    { path: '/admin/users', label: 'Manage Users', icon: Users },
    { path: '/admin/feedback', label: 'Manage Feedback', icon: MessageSquare },
    { path: '/files', label: 'File Storage', icon: FolderOpen },
  ];

  const deptHeadLinks = [
    { path: '/dept-head', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/dept-head/info', label: 'Submit Dept Info', icon: Building2 },
    { path: '/dept-head/courses-instructors', label: 'Courses & Instructors', icon: BookOpen },
    { path: '/dept-head/schedule', label: 'Manage Schedules', icon: Clock },
    { path: '/dept-head/feedback', label: 'View Feedback', icon: MessageSquare },
    { path: '/files', label: 'File Storage', icon: FolderOpen },
  ];

  const userLinks = [{ path: '/files', label: 'File Storage', icon: FolderOpen }];

  const links = isAdmin ? adminLinks : isDeptHead ? deptHeadLinks : userLinks;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <header className="no-print bg-gradient-to-r from-[#2c3e50] to-[#4a6a8a] text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/image/DMUlog.png"
              alt="University Logo"
              className="w-12 h-12 object-contain rounded-full bg-white p-1 shadow cursor-pointer"
              onClick={() => navigate(isAdmin ? '/admin' : isDeptHead ? '/dept-head' : '/files')}
            />
            <div>
              <h1 className="text-lg sm:text-xl font-bold leading-tight">{title}</h1>
              <p className="text-xs text-slate-200">
                {subtitle ||
                  (isAdmin
                    ? `Signed in as ${user?.full_name} (Administrator)`
                    : assignedDepartment
                    ? `Department Head · ${assignedDepartment.dept_name}`
                    : `Signed in as ${user?.full_name}`)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/public-schedule')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              Public Schedule
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Home
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer shadow-sm"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        <nav className="bg-slate-800/70 border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap gap-1.5">
            {links.map((link) => {
              const Icon = link.icon;
              const active = currentPath === link.path;
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => navigate(link.path)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {link.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
