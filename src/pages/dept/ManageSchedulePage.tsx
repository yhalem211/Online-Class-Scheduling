import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, DoorOpen, Pencil, Trash2, UserCheck } from 'lucide-react';
import { apiRequest } from '../../api.ts';
import { PortalLayout } from '../../components/PortalLayout.tsx';
import type {
  Batch,
  Course,
  DayOfWeek,
  Department,
  EnrichedSchedule,
  Instructor,
  InstructorAvailabilityDetail,
  Room,
  RoomAvailabilityDetail,
  ScheduleType,
  Section,
} from '../../types.ts';

interface ManageSchedulePageProps {
  currentPath: string;
  navigate: (path: string) => void;
}

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function ManageSchedulePage({ currentPath, navigate }: ManageSchedulePageProps) {
  const [department, setDepartment] = useState<Department | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');

  const [sections, setSections] = useState<Section[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [schedules, setSchedules] = useState<EnrichedSchedule[]>([]);

  // Form state
  const [editingScheduleId, setEditingScheduleId] = useState<number | null>(null);
  const [sectionId, setSectionId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('Lecture');
  const [instructorId, setInstructorId] = useState('');
  const [day, setDay] = useState<DayOfWeek>('Monday');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [roomId, setRoomId] = useState('');

  // Live availability inspection state
  const [instructorDetail, setInstructorDetail] = useState<InstructorAvailabilityDetail | null>(
    null
  );
  const [roomDetails, setRoomDetails] = useState<RoomAvailabilityDetail[]>([]);

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');

  const loadContext = useCallback(async (batchIdStr: string) => {
    try {
      const url = batchIdStr
        ? `/api/dept/schedule-context?batch_id=${batchIdStr}`
        : '/api/dept/schedule-context';
      const res = await apiRequest<{
        department: Department;
        batches: Batch[];
        sections: Section[];
        courses: Course[];
        instructors: Instructor[];
        rooms: Room[];
        schedules: EnrichedSchedule[];
      }>(url);
      setDepartment(res.department);
      setBatches(res.batches);
      setSections(res.sections);
      setCourses(res.courses);
      setInstructors(res.instructors);
      setRooms(res.rooms);
      setSchedules(res.schedules);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scheduling context.');
    }
  }, []);

  useEffect(() => {
    void loadContext(selectedBatchId);
  }, [loadContext, selectedBatchId]);

  // Update schedule type automatically when course changes
  const selectedCourse = courses.find((c) => String(c.course_id) === courseId);
  useEffect(() => {
    if (!selectedCourse) return;
    if (selectedCourse.course_type === 'Lecture') {
      setScheduleType('Lecture');
    } else if (selectedCourse.course_type === 'Lab') {
      setScheduleType('Lab');
    }
  }, [selectedCourse]);

  // Fetch instructor live availability
  useEffect(() => {
    if (!instructorId) {
      setInstructorDetail(null);
      return;
    }
    const params = new URLSearchParams({ instructor_id: instructorId });
    if (day) params.set('day', day);
    if (startTime) params.set('start_time', startTime);
    if (endTime) params.set('end_time', endTime);
    if (editingScheduleId) params.set('schedule_id', String(editingScheduleId));

    apiRequest<{ instructors: InstructorAvailabilityDetail[] }>(
      `/api/dept/availability/instructors?${params.toString()}`
    )
      .then((res) => setInstructorDetail(res.instructors[0] || null))
      .catch(() => setInstructorDetail(null));
  }, [instructorId, day, startTime, endTime, editingScheduleId]);

  // Fetch room live availability
  useEffect(() => {
    if (!selectedBatchId || !day || !startTime || !endTime) {
      setRoomDetails([]);
      return;
    }
    const params = new URLSearchParams({
      day,
      start_time: startTime,
      end_time: endTime,
      batch_id: selectedBatchId,
    });
    if (editingScheduleId) params.set('schedule_id', String(editingScheduleId));

    apiRequest<{ rooms: RoomAvailabilityDetail[] }>(
      `/api/dept/availability/rooms?${params.toString()}`
    )
      .then((res) => setRoomDetails(res.rooms))
      .catch(() => setRoomDetails([]));
  }, [selectedBatchId, day, startTime, endTime, editingScheduleId]);

  const resetForm = () => {
    setEditingScheduleId(null);
    setSectionId('');
    setCourseId('');
    setScheduleType('Lecture');
    setInstructorId('');
    setDay('Monday');
    setStartTime('');
    setEndTime('');
    setRoomId('');
  };

  const startEdit = (sch: EnrichedSchedule) => {
    setEditingScheduleId(sch.section_schedule_id);
    setSectionId(String(sch.section_id));
    setCourseId(String(sch.course_id));
    setScheduleType(sch.schedule_type);
    setInstructorId(String(sch.instructor_id));
    setDay(sch.day);
    setStartTime(sch.start_time.slice(0, 5));
    setEndTime(sch.end_time.slice(0, 5));
    setRoomId(String(sch.room_id));
    setMessage('');
    setWarning('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchId) return;
    setMessage('');
    setWarning('');
    setError('');
    try {
      const payload = {
        batch_id: Number(selectedBatchId),
        section_id: Number(sectionId),
        course_id: Number(courseId),
        instructor_id: Number(instructorId),
        room_id: Number(roomId),
        day,
        start_time: startTime,
        end_time: endTime,
        schedule_type: scheduleType,
      };
      if (editingScheduleId) {
        const res = await apiRequest<{ message: string; warning?: string | null }>(
          `/api/dept/schedules/${editingScheduleId}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        setMessage(res.message);
        if (res.warning) setWarning(res.warning);
      } else {
        const res = await apiRequest<{ message: string; warning?: string | null }>(
          '/api/dept/schedules',
          { method: 'POST', body: JSON.stringify(payload) }
        );
        setMessage(res.message);
        if (res.warning) setWarning(res.warning);
      }
      resetForm();
      await loadContext(selectedBatchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save schedule.');
    }
  };

  const handleDelete = async (scheduleId: number) => {
    setMessage('');
    setWarning('');
    setError('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/dept/schedules/${scheduleId}`,
        { method: 'DELETE' }
      );
      setMessage(res.message);
      setConfirmDeleteId(null);
      if (editingScheduleId === scheduleId) resetForm();
      await loadContext(selectedBatchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete schedule.');
    }
  };

  return (
    <PortalLayout
      currentPath={currentPath}
      navigate={navigate}
      title="Manage Section Schedules"
      subtitle={department ? `Department: ${department.dept_name}` : undefined}
    >
      <div className="space-y-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Select Batch to Schedule</h2>
            <p className="text-sm text-slate-500">
              Choose a batch to manage section timetables and check live conflicts.
            </p>
          </div>
          <select
            value={selectedBatchId}
            onChange={(e) => {
              setSelectedBatchId(e.target.value);
              resetForm();
              setMessage('');
              setWarning('');
              setError('');
            }}
            className="w-full sm:w-72 px-4 py-2.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-800"
          >
            <option value="">-- Select Batch --</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.batch_name}
              </option>
            ))}
          </select>
        </div>

        {message && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {message}
          </div>
        )}
        {warning && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {warning}
          </div>
        )}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {selectedBatchId && (
          <>
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSubmit}
                className="lg:col-span-5 bg-white rounded-xl p-6 shadow-sm border border-slate-200 space-y-4 h-fit"
              >
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  {editingScheduleId ? 'Update Schedule' : 'Add Schedule'}
                </h3>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Section
                  </label>
                  <select
                    value={sectionId}
                    onChange={(e) => setSectionId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">-- Select Section --</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.section_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Course (Assigned to Batch)
                  </label>
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">-- Select Course --</option>
                    {courses.map((c) => (
                      <option key={c.course_id} value={c.course_id}>
                        {c.course_code} — {c.course_title} ({c.course_type})
                      </option>
                    ))}
                  </select>
                  {courses.length === 0 && (
                    <p className="text-xs text-amber-700 mt-1">
                      No courses assigned to this batch yet. Assign courses in Courses &
                      Instructors first.
                    </p>
                  )}
                </div>

                {selectedCourse && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Schedule Type
                    </label>
                    {selectedCourse.course_type === 'Both' ? (
                      <select
                        value={scheduleType}
                        onChange={(e) => setScheduleType(e.target.value as ScheduleType)}
                        required
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="Lecture">Lecture</option>
                        <option value="Lab">Lab</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={scheduleType}
                        readOnly
                        className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-700 font-medium"
                      />
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Instructor
                  </label>
                  <select
                    value={instructorId}
                    onChange={(e) => setInstructorId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">-- Select Instructor --</option>
                    {instructors.map((inst) => (
                      <option key={inst.instructor_id} value={inst.instructor_id}>
                        {inst.instructor_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Day</label>
                    <select
                      value={day}
                      onChange={(e) => setDay(e.target.value as DayOfWeek)}
                      required
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Start
                    </label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">End</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Room</label>
                  <select
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">-- Select Room --</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.room_name} ({r.building_name}, {r.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm cursor-pointer"
                  >
                    {editingScheduleId ? 'Update Schedule' : 'Add Schedule'}
                  </button>
                  {editingScheduleId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="py-2.5 px-4 rounded-lg bg-slate-200 text-slate-700 font-semibold text-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              {/* Live Availability Panels */}
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200 space-y-3">
                  <h4 className="font-bold text-slate-800 flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-indigo-600" />
                    Instructor Availability Details
                  </h4>
                  {!instructorDetail ? (
                    <p className="text-sm text-slate-500">
                      Select an instructor to view weekly availability and assigned courses.
                    </p>
                  ) : (
                    <div className="space-y-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div>
                          <span className="font-bold text-slate-800">
                            {instructorDetail.name}
                          </span>{' '}
                          <span className="text-slate-500">({instructorDetail.department})</span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                            instructorDetail.availability_status === 'Free'
                              ? 'bg-emerald-100 text-emerald-800'
                              : instructorDetail.availability_status === 'Occupied'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {instructorDetail.availability_status}
                        </span>
                      </div>

                      {instructorDetail.assigned_courses.length > 0 && (
                        <div>
                          <span className="font-semibold text-slate-700">Assigned Courses: </span>
                          <span className="text-slate-600">
                            {instructorDetail.assigned_courses.join(', ')}
                          </span>
                        </div>
                      )}

                      <div className="grid sm:grid-cols-2 gap-2 text-xs">
                        {DAYS.map((d) => {
                          const slots = instructorDetail.availability[d];
                          const isFree = slots === 'Free all day';
                          return (
                            <div
                              key={d}
                              className={`p-2 rounded border ${
                                isFree
                                  ? 'bg-emerald-50/50 border-emerald-200'
                                  : 'bg-amber-50 border-amber-200'
                              }`}
                            >
                              <span className="font-semibold text-slate-800">{d}: </span>
                              <span className={isFree ? 'text-emerald-700' : 'text-amber-900'}>
                                {Array.isArray(slots) ? slots.join(', ') : slots}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200 space-y-3">
                  <h4 className="font-bold text-slate-800 flex items-center gap-2">
                    <DoorOpen className="w-5 h-5 text-indigo-600" />
                    Room Availability Details
                  </h4>
                  {roomDetails.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Select Day, Start Time, and End Time to inspect live room availability.
                    </p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                      {roomDetails.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRoomId(String(r.id))}
                          className={`text-left p-3 rounded-lg border transition cursor-pointer ${
                            String(r.id) === roomId
                              ? 'ring-2 ring-indigo-500 border-indigo-400 bg-indigo-50/40'
                              : r.is_available
                              ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50'
                              : 'border-rose-200 bg-rose-50/50 hover:bg-rose-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-slate-800">
                              {r.room_name} ({r.building_name})
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-bold ${
                                r.is_available
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {r.availability_status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">Type: {r.type}</p>
                          {r.conflicting_sessions.length > 0 && (
                            <p className="text-xs text-rose-700 mt-1 font-medium">
                              Conflict: {r.conflicting_sessions[0].course_title} (
                              {r.conflicting_sessions[0].start_time.slice(0, 5)}-
                              {r.conflicting_sessions[0].end_time.slice(0, 5)})
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Existing Schedules Table */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold text-slate-800 mb-4">
                Schedules for Selected Batch
              </h3>
              {schedules.length === 0 ? (
                <p className="text-slate-500 text-sm">No schedules set for this batch yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-800 text-white">
                        <th className="px-3 py-3 text-left">Section</th>
                        <th className="px-3 py-3 text-left">Course</th>
                        <th className="px-3 py-3 text-left">Instructor</th>
                        <th className="px-3 py-3 text-left">Room</th>
                        <th className="px-3 py-3 text-left">Day</th>
                        <th className="px-3 py-3 text-left">Time</th>
                        <th className="px-3 py-3 text-left">Type</th>
                        <th className="px-3 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedules.map((sch) => (
                        <tr
                          key={sch.section_schedule_id}
                          className="border-b border-slate-200 hover:bg-slate-50"
                        >
                          <td className="px-3 py-3 font-medium text-slate-800">
                            {sch.section_name}
                          </td>
                          <td className="px-3 py-3 text-slate-700">
                            {sch.course_title} ({sch.schedule_type})
                          </td>
                          <td className="px-3 py-3 text-slate-700">{sch.instructor_name}</td>
                          <td className="px-3 py-3 text-slate-700">
                            {sch.room_name} ({sch.building_name})
                          </td>
                          <td className="px-3 py-3 text-slate-700">{sch.day}</td>
                          <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                            {sch.start_time.slice(0, 5)} - {sch.end_time.slice(0, 5)}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-semibold ${
                                sch.schedule_type === 'Lab'
                                  ? 'bg-purple-100 text-purple-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {sch.schedule_type}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => startEdit(sch)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            {confirmDeleteId === sch.section_schedule_id ? (
                              <span className="inline-flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(sch.section_schedule_id)}
                                  className="px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1.5 rounded bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(sch.section_schedule_id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </PortalLayout>
  );
}
