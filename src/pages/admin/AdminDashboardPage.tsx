import { useEffect, useState } from 'react';
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  Layers,
  MessageSquare,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';

interface AdminDashboardPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

interface AdminStats {
  total_users: number;
  total_depts: number;
  total_schedules: number;
  total_buildings: number;
  total_rooms: number;
  unread_feedbacks: number;
}

export function AdminDashboardPage({ currentPath, navigate }: AdminDashboardPageProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    apiRequest<AdminStats>('/api/admin/stats')
      .then(setStats)
      .catch(() => {});
  }, []);

  const cards = [
    {
      title: 'Manage Departments',
      description: 'Register new departments, assign department heads, and update records.',
      path: '/admin/departments',
      icon: Building2,
      action: 'Open Departments',
    },
    {
      title: 'Manage Buildings & Rooms',
      description: 'Configure campus buildings and categorize rooms as Regular or Lab.',
      path: '/admin/rooms',
      icon: Layers,
      action: 'Open Rooms',
    },
    {
      title: 'Academic Dates',
      description: 'Set academic year and semester start and end dates.',
      path: '/admin/academic-dates',
      icon: CalendarDays,
      action: 'Set Dates',
    },
    {
      title: 'Manage Users',
      description: 'Create, edit, activate, or deactivate Admin and Department Head accounts.',
      path: '/admin/users',
      icon: Users,
      action: 'Open Users',
    },
    {
      title: 'Manage Feedback',
      description: 'Review student and instructor feedback and resolve reported issues.',
      path: '/admin/feedback',
      icon: MessageSquare,
      action: 'View Feedback',
    },
  ];

  return (
    <PortalLayout currentPath={currentPath} navigate={navigate} title="Admin Dashboard">
      <div className="space-y-8">
        <div className="grid sm:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{stats?.total_users ?? '—'}</p>
              <p className="text-sm text-slate-500">Total Users</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{stats?.total_depts ?? '—'}</p>
              <p className="text-sm text-slate-500">Total Departments</p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800">{stats?.total_schedules ?? '—'}</p>
              <p className="text-sm text-slate-500">Total Schedules</p>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.path}
                className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 border-t-4 border-t-slate-700 flex flex-col justify-between gap-4 hover:shadow-md transition"
              >
                <div className="space-y-2">
                  <Icon className="w-8 h-8 text-slate-700" />
                  <h3 className="text-lg font-bold text-slate-800">{card.title}</h3>
                  <p className="text-sm text-slate-600">{card.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(card.path)}
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition cursor-pointer"
                >
                  {card.action}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </PortalLayout>
  );
}
