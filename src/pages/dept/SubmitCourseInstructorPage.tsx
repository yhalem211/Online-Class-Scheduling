import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Link2, Pencil, Trash2, Users } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import type { Batch, Course, CourseType, Department, Instructor } from '../../types.ts';

interface SubmitCourseInstructorPageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function SubmitCourseInstructorPage({
  currentPath,
  navigate,
}: SubmitCourseInstructorPageProps) {
  const [department, setDepartment] = useState<Department | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [assignedCourses, setAssignedCourses] = useState<Record<number, Course[]>>({});

  // Course form
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [creditHours, setCreditHours] = useState('3');
  const [lectureHours, setLectureHours] = useState('3');
  const [courseType, setCourseType] = useState<CourseType>('Lecture');

  // Batch assignment form
  const [assignBatchId, setAssignBatchId] = useState('');
  const [assignCourseId, setAssignCourseId] = useState('');

  // Instructor form
  const [editingInstructorId, setEditingInstructorId] = useState<number | null>(null);
  const [instructorName, setInstructorName] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await apiRequest<{
        department: Department;
        batches: Batch[];
        courses: Course[];
        instructors: Instructor[];
        assigned_courses: Record<number, Course[]>;
      }>('/api/dept/courses-instructors');
      setDepartment(res.department);
      setBatches(res.batches);
      setCourses(res.courses);
      setInstructors(res.instructors);
      setAssignedCourses(res.assigned_courses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load courses and instructors.');
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const payload = {
        course_code: courseCode,
        course_title: courseTitle,
        credit_hours: Number(creditHours),
        lecture_hours: Number(lectureHours),
        course_type: courseType,
      };
      if (editingCourseId) {
        const res = await apiRequest<{ message: string }>(
          `/api/dept/courses/${editingCourseId}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/dept/courses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMessage(res.message);
      }
      setEditingCourseId(null);
      setCourseCode('');
      setCourseTitle('');
      setCreditHours('3');
      setLectureHours('3');
      setCourseType('Lecture');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save course.');
    }
  };

  const handleDeleteCourse = async (courseId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/dept/courses/${courseId}`, {
        method: 'DELETE',
      });
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete course.');
    }
  };

  const handleAssignCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignBatchId || !assignCourseId) return;
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/dept/batches/${assignBatchId}/courses`,
        {
          method: 'POST',
          body: JSON.stringify({ course_id: Number(assignCourseId) }),
        }
      );
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign course.');
    }
  };

  const handleUnassignCourse = async (batchId: number, courseId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/dept/batches/${batchId}/courses/${courseId}`,
        { method: 'DELETE' }
      );
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unassign course.');
    }
  };

  const handleInstructorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      if (editingInstructorId) {
        const res = await apiRequest<{ message: string }>(
          `/api/dept/instructors/${editingInstructorId}`,
          {
            method: 'PUT',
            body: JSON.stringify({ instructor_name: instructorName }),
          }
        );
        setMessage(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/dept/instructors', {
          method: 'POST',
          body: JSON.stringify({ instructor_name: instructorName }),
        });
        setMessage(res.message);
      }
      setEditingInstructorId(null);
      setInstructorName('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save instructor.');
    }
  };

  const handleDeleteInstructor = async (instructorId: number) => {
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/dept/instructors/${instructorId}`,
        { method: 'DELETE' }
      );
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete instructor.');
    }
  };

  return (
    <PortalLayout
      currentPath={currentPath}
      navigate={navigate}
      title="Manage Courses & Instructors"
      subtitle={department ? `Department: ${department.dept_name}` : undefined}
    >
      <div className="space-y-8">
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

        {/* Section 1: Courses */}
        <section className="grid lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCourseSubmit}
            className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4 h-fit"
          >
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              {editingCourseId ? 'Edit Course' : 'Add Course'}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Course Code
              </label>
              <input
                type="text"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                required
                placeholder="e.g. cs201"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Course Title
              </label>
              <input
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Credit Hours
                </label>
                <input
                  type="number"
                  min={1}
                  value={creditHours}
                  onChange={(e) => setCreditHours(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Lecture Hours
                </label>
                <input
                  type="number"
                  min={1}
                  value={lectureHours}
                  onChange={(e) => setLectureHours(e.target.value)}
                  required
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Course Type
              </label>
              <select
                value={courseType}
                onChange={(e) => setCourseType(e.target.value as CourseType)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="Lecture">Lecture</option>
                <option value="Lab">Lab</option>
                <option value="Both">Both</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm cursor-pointer"
              >
                {editingCourseId ? 'Update Course' : 'Add Course'}
              </button>
              {editingCourseId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCourseId(null);
                    setCourseCode('');
                    setCourseTitle('');
                    setCreditHours('3');
                    setLectureHours('3');
                    setCourseType('Lecture');
                  }}
                  className="py-2.5 px-4 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-200 overflow-x-auto">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Courses Catalog</h2>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="px-3 py-2.5 text-left">Code</th>
                  <th className="px-3 py-2.5 text-left">Title</th>
                  <th className="px-3 py-2.5 text-center">Cr / Lec</th>
                  <th className="px-3 py-2.5 text-center">Type</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.course_id} className="border-b border-slate-200 hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-semibold text-slate-800">{c.course_code}</td>
                    <td className="px-3 py-2.5 text-slate-700">{c.course_title}</td>
                    <td className="px-3 py-2.5 text-center text-slate-600">
                      {c.credit_hours} / {c.lecture_hours}
                    </td>
                    <td className="px-3 py-2.5 text-center">{c.course_type}</td>
                    <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCourseId(c.course_id);
                          setCourseCode(c.course_code);
                          setCourseTitle(c.course_title);
                          setCreditHours(String(c.credit_hours));
                          setLectureHours(String(c.lecture_hours));
                          setCourseType(c.course_type);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCourse(c.course_id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 2: Assign Courses to Batches */}
        <section className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-5">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Link2 className="w-5 h-5 text-indigo-600" />
            Assign Courses to Department Batches
          </h2>

          <form onSubmit={handleAssignCourse} className="grid sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Batch</label>
              <select
                value={assignBatchId}
                onChange={(e) => setAssignBatchId(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="">-- Select Batch --</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batch_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Course</label>
              <select
                value={assignCourseId}
                onChange={(e) => setAssignCourseId(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="">-- Select Course --</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_code} — {c.course_title}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
            >
              Assign Course to Batch
            </button>
          </form>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {batches.map((b) => {
              const list = assignedCourses[b.id] || [];
              return (
                <div key={b.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                  <h3 className="font-bold text-slate-800 mb-2">{b.batch_name}</h3>
                  {list.length === 0 ? (
                    <p className="text-xs text-slate-500">No courses assigned yet.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {list.map((c) => (
                        <li
                          key={c.course_id}
                          className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                        >
                          <span className="font-medium text-slate-700">
                            {c.course_code}: {c.course_title}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUnassignCourse(b.id, c.course_id)}
                            className="text-rose-600 hover:underline font-semibold cursor-pointer shrink-0"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Instructors */}
        <section className="grid lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleInstructorSubmit}
            className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4 h-fit"
          >
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              {editingInstructorId ? 'Edit Instructor' : 'Add Instructor'}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Instructor Name
              </label>
              <input
                type="text"
                value={instructorName}
                onChange={(e) => setInstructorName(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm cursor-pointer"
              >
                {editingInstructorId ? 'Update Instructor' : 'Add Instructor'}
              </button>
              {editingInstructorId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingInstructorId(null);
                    setInstructorName('');
                  }}
                  className="py-2.5 px-4 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-200 overflow-x-auto">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Instructors</h2>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="px-4 py-2.5 text-left">ID</th>
                  <th className="px-4 py-2.5 text-left">Instructor Name</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {instructors.map((inst) => (
                  <tr key={inst.instructor_id} className="border-b border-slate-200 hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-500">{inst.instructor_id}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {inst.instructor_name}
                    </td>
                    <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInstructorId(inst.instructor_id);
                          setInstructorName(inst.instructor_name);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteInstructor(inst.instructor_id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PortalLayout>
  );
}
