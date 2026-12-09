import { BookOpen, Building2, Clock, MessageSquare } from 'lucide-react';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import { useAuth } from '../../context/AuthContext.tsx';

interface DeptHeadDashboardPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function DeptHeadDashboardPage({ currentPath, navigate }: DeptHeadDashboardPageProps) {
  const { assignedDepartment } = useAuth();

  const modules = [
    {
      title: 'Submit Dept Info',
      description: 'Manage batches and sections for your department.',
      path: '/dept-head/info',
      icon: Building2,
      buttonText: 'Manage Batches & Sections',
    },
    {
      title: 'Manage Courses & Instructors',
      description: 'Create courses, assign courses to batches, and manage instructors.',
      path: '/dept-head/courses-instructors',
      icon: BookOpen,
      buttonText: 'Courses & Instructors',
    },
    {
      title: 'Manage Schedules',
      description:
        'Schedule lectures and labs with live room & instructor availability conflict detection.',
      path: '/dept-head/schedule',
      icon: Clock,
      buttonText: 'Open Scheduler',
    },
    {
      title: 'View Feedback',
      description: 'Inspect feedback submitted by students and instructors.',
      path: '/dept-head/feedback',
      icon: MessageSquare,
      buttonText: 'View Feedback',
    },
  ];

  return (
    <PortalLayout
      currentPath={currentPath}
      navigate={navigate}
      title="Department Head Dashboard"
    >
      {!assignedDepartment ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-6 text-center max-w-2xl mx-auto">
          <h2 className="text-lg font-bold mb-1">No Department Assigned</h2>
          <p className="text-sm">
            No department is currently assigned to this Department Head account. Please contact an
            administrator to assign a department.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
            <h2 className="text-xl font-bold text-slate-800">
              Welcome, Department Head of {assignedDepartment.dept_name}!
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Department Code: <span className="font-semibold">{assignedDepartment.dept_code}</span>
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.path}
                  className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 border-t-4 border-t-indigo-600 flex flex-col justify-between gap-4 hover:shadow-md transition"
                >
                  <div className="space-y-2">
                    <Icon className="w-8 h-8 text-indigo-600" />
                    <h3 className="text-lg font-bold text-slate-800">{mod.title}</h3>
                    <p className="text-sm text-slate-600">{mod.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(mod.path)}
                    className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition cursor-pointer"
                  >
                    {mod.buttonText}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
