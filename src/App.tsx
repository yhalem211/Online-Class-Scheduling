/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AdminAcademicDatesPage } from './pages/admin/AdminAcademicDatesPage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import { AdminDepartmentsPage } from './pages/admin/AdminDepartmentsPage.tsx';
import { AdminRoomsPage } from './pages/admin/AdminRoomsPage.tsx';
import { AdminUsersPage } from './pages/admin/AdminUsersPage.tsx';
import { DeptHeadDashboardPage } from './pages/dept/DeptHeadDashboardPage.tsx';
import { ManageSchedulePage } from './pages/dept/ManageSchedulePage.tsx';
import { SubmitCourseInstructorPage } from './pages/dept/SubmitCourseInstructorPage.tsx';
import { SubmitDeptInfoPage } from './pages/dept/SubmitDeptInfoPage.tsx';
import { FeedbackPage } from './pages/FeedbackPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { PublicSchedulePage } from './pages/PublicSchedulePage.tsx';
import { FileStoragePage } from './pages/shared/FileStoragePage.tsx';
import { ManageFeedbackPage } from './pages/shared/ManageFeedbackPage.tsx';
import { SignupPage } from './pages/SignupPage.tsx';

function AppRouter() {
  const { user, loading } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-600 font-medium">
        Loading DMU Online Class Scheduling...
      </div>
    );
  }

  // Protected route guards
  const isAdminRoute = currentPath.startsWith('/admin');
  const isDeptHeadRoute = currentPath.startsWith('/dept-head');

  if (isAdminRoute) {
    if (!user || user.role !== 'admin') {
      return <LoginPage currentPath="/login" navigate={navigate} />;
    }
    switch (currentPath) {
      case '/admin/departments':
        return <AdminDepartmentsPage currentPath={currentPath} navigate={navigate} />;
      case '/admin/rooms':
        return <AdminRoomsPage currentPath={currentPath} navigate={navigate} />;
      case '/admin/academic-dates':
        return <AdminAcademicDatesPage currentPath={currentPath} navigate={navigate} />;
      case '/admin/users':
        return <AdminUsersPage currentPath={currentPath} navigate={navigate} />;
      case '/admin/feedback':
        return <ManageFeedbackPage currentPath={currentPath} navigate={navigate} />;
      default:
        return <AdminDashboardPage currentPath="/admin" navigate={navigate} />;
    }
  }

  if (isDeptHeadRoute) {
    if (!user || user.role !== 'dept_head') {
      return <LoginPage currentPath="/login" navigate={navigate} />;
    }
    switch (currentPath) {
      case '/dept-head/info':
        return <SubmitDeptInfoPage currentPath={currentPath} navigate={navigate} />;
      case '/dept-head/courses-instructors':
        return <SubmitCourseInstructorPage currentPath={currentPath} navigate={navigate} />;
      case '/dept-head/schedule':
        return <ManageSchedulePage currentPath={currentPath} navigate={navigate} />;
      case '/dept-head/feedback':
        return <ManageFeedbackPage currentPath={currentPath} navigate={navigate} />;
      default:
        return <DeptHeadDashboardPage currentPath="/dept-head" navigate={navigate} />;
    }
  }

  if (currentPath === '/files') {
    if (!user) {
      return <LoginPage currentPath="/login" navigate={navigate} />;
    }
    return <FileStoragePage currentPath="/files" navigate={navigate} />;
  }

  // Public routes (also support legacy .php URL aliases if visited directly)
  switch (currentPath) {
    case '/public-schedule':
    case '/public_schedule.php':
      return <PublicSchedulePage currentPath="/public-schedule" navigate={navigate} />;
    case '/login':
    case '/login.php':
      return <LoginPage currentPath="/login" navigate={navigate} />;
    case '/signup':
    case '/signup.php':
      return <SignupPage currentPath="/signup" navigate={navigate} />;
    case '/feedback':
    case '/feedback.php':
      return <FeedbackPage currentPath="/feedback" navigate={navigate} />;
    default:
      return <HomePage currentPath="/" navigate={navigate} />;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
