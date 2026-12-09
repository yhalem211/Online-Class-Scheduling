import { useEffect, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { apiRequest } from '../api.ts';
import { PublicLayout } from '../components/PublicLayout.tsx';
import type { Batch, Department, EnrichedSchedule, Section } from '../types.ts';

interface PublicSchedulePageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

export function PublicSchedulePage({ currentPath, navigate }: PublicSchedulePageProps) {
  const [departments, setDepartments] = useState<Pick<Department, 'dept_id' | 'dept_name' | 'dept_code'>[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [schedules, setSchedules] = useState<EnrichedSchedule[]>([]);

  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [loadingSchedules, setLoadingSchedules] = useState(false);

  useEffect(() => {
    apiRequest<{ departments: Pick<Department, 'dept_id' | 'dept_name' | 'dept_code'>[] }>(
      '/api/public/departments'
    )
      .then((res) => setDepartments(res.departments))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setSelectedBatchId('');
    setSelectedSectionId('');
    setBatches([]);
    setSections([]);
    setSchedules([]);
    if (!selectedDeptId) return;
    apiRequest<{ batches: Batch[] }>(`/api/public/batches?dept_id=${selectedDeptId}`)
      .then((res) => setBatches(res.batches))
      .catch(() => {});
  }, [selectedDeptId]);

  useEffect(() => {
    setSelectedSectionId('');
    setSections([]);
    setSchedules([]);
    if (!selectedBatchId) return;
    apiRequest<{ sections: Section[] }>(`/api/public/sections?batch_id=${selectedBatchId}`)
      .then((res) => setSections(res.sections))
      .catch(() => {});
  }, [selectedBatchId]);

  useEffect(() => {
    setSchedules([]);
    if (!selectedSectionId) return;
    setLoadingSchedules(true);
    apiRequest<{ schedules: EnrichedSchedule[] }>(
      `/api/public/schedules?section_id=${selectedSectionId}`
    )
      .then((res) => setSchedules(res.schedules))
      .catch(() => {})
      .finally(() => setLoadingSchedules(false));
  }, [selectedSectionId]);

  const deptName =
    departments.find((d) => String(d.dept_id) === selectedDeptId)?.dept_name || '';
  const batchName =
    batches.find((b) => String(b.id) === selectedBatchId)?.batch_name || '';
  const sectionName =
    sections.find((s) => String(s.id) === selectedSectionId)?.section_name || '';

  return (
    <PublicLayout currentPath={currentPath} navigate={navigate} backgroundStyle="schedule">
      <div className="max-w-5xl mx-auto my-8 px-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8">
          <div className="no-print text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-800">Class Schedule</h2>
            <p className="text-slate-500 mt-1">
              Select your Department, Batch, and Section to view your timetable.
            </p>
          </div>

          <div className="no-print grid sm:grid-cols-3 gap-4 bg-slate-50 p-5 rounded-xl border border-slate-200 mb-6">
            <div>
              <label
                htmlFor="public-dept"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Department
              </label>
              <select
                id="public-dept"
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Select Department --</option>
                {departments.map((dept) => (
                  <option key={dept.dept_id} value={dept.dept_id}>
                    {dept.dept_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="public-batch"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Batch
              </label>
              <select
                id="public-batch"
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                disabled={!selectedDeptId}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">-- Select Batch --</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.batch_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="public-section"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Section
              </label>
              <select
                id="public-section"
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                disabled={!selectedBatchId}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">-- Select Section --</option>
                {sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.section_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedSectionId && schedules.length > 0 ? (
            <div>
              <div className="text-center mb-4 pb-3 border-b border-slate-200">
                <h3 className="text-lg font-bold text-slate-800">
                  Debre Markos University Burie Campus — Class Schedule
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  <span className="font-semibold">Department:</span> {deptName} |{' '}
                  <span className="font-semibold">Batch:</span> {batchName} |{' '}
                  <span className="font-semibold">Section:</span> {sectionName}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-300 text-sm">
                  <thead>
                    <tr className="bg-slate-800 text-white">
                      <th className="border border-slate-300 px-4 py-3 text-left">Course</th>
                      <th className="border border-slate-300 px-4 py-3 text-left">Instructor</th>
                      <th className="border border-slate-300 px-4 py-3 text-left">Room</th>
                      <th className="border border-slate-300 px-4 py-3 text-left">Day</th>
                      <th className="border border-slate-300 px-4 py-3 text-left">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((s) => (
                      <tr key={s.section_schedule_id} className="even:bg-slate-50 hover:bg-indigo-50/50">
                        <td className="border border-slate-300 px-4 py-3 font-medium text-slate-800">
                          {s.course_title} ({s.schedule_type})
                        </td>
                        <td className="border border-slate-300 px-4 py-3 text-slate-700">
                          {s.instructor_name}
                        </td>
                        <td className="border border-slate-300 px-4 py-3 text-slate-700">
                          {s.room_name} ({s.building_name})
                        </td>
                        <td className="border border-slate-300 px-4 py-3 text-slate-700">
                          {s.day}
                        </td>
                        <td className="border border-slate-300 px-4 py-3 text-slate-700 whitespace-nowrap">
                          {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="no-print mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-lg shadow transition cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Schedule
                </button>
              </div>
            </div>
          ) : selectedSectionId && !loadingSchedules ? (
            <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-600">
              No schedules found for this section yet.
            </div>
          ) : loadingSchedules ? (
            <div className="text-center py-10 text-slate-500">Loading schedule...</div>
          ) : (
            <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-slate-500 flex flex-col items-center gap-2">
              <Search className="w-8 h-8 text-slate-400" />
              <p>Please select a department, batch, and section to view the schedule.</p>
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
