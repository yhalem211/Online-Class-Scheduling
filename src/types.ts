export type UserRole = 'admin' | 'dept_head' | 'instructor' | 'student' | 'user';

export interface User {
  user_id: number;
  uid?: string | null;
  username: string;
  password_hash: string;
  email: string;
  full_name: string;
  role: UserRole;
  department_id: number | null;
  department: string | null;
  created_at: string;
  is_active: number;
  employee_id: string;
}

export type PublicUser = Omit<User, 'password_hash'>;

export interface Department {
  dept_id: number;
  dept_name: string;
  dept_code: string;
  head_id: number | null;
  head_name?: string | null;
}

export interface Batch {
  id: number;
  dept_id: number;
  batch_name: string;
  num_sections: number;
  academic_date_id: number;
}

export interface Section {
  id: number;
  batch_id: number;
  section_name: string;
}

export interface Building {
  id: number;
  building_name: string;
  location: string;
}

export type RoomType = 'Lab' | 'Regular';

export interface Room {
  id: number;
  room_name: string;
  building_id: number;
  type: RoomType;
  building_name?: string;
}

export type CourseType = 'Lecture' | 'Lab' | 'Both';

export interface Course {
  course_id: number;
  course_code: string;
  course_title: string;
  credit_hours: number;
  lecture_hours: number;
  course_type: CourseType;
}

export interface BatchCourseAssignment {
  id: number;
  batch_id: number;
  course_id: number;
}

export interface Instructor {
  instructor_id: number;
  instructor_name: string;
  dept_id: number | null;
}

export interface AcademicDate {
  date_id: number;
  academic_year: string;
  semester: string;
  start_date: string;
  end_date: string;
  created_at: string;
}

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type ScheduleType = 'Lecture' | 'Lab';

export interface SectionSchedule {
  section_schedule_id: number;
  dept_id: number;
  batch_id: number;
  section_id: number;
  course_id: number;
  instructor_id: number;
  room_id: number;
  day: DayOfWeek;
  start_time: string;
  end_time: string;
  academic_date_id: number;
  schedule_type: ScheduleType;
}

export interface EnrichedSchedule extends SectionSchedule {
  section_name: string;
  course_code: string;
  course_title: string;
  course_type: CourseType;
  instructor_name: string;
  room_name: string;
  building_name: string;
  room_type: RoomType;
}

export interface Feedback {
  feedback_id: number;
  user_id: string | number | null;
  role: string;
  name: string;
  feedback_message: string;
  submitted_at: string;
  is_read: number;
}

export interface StoredFileMeta {
  id: number;
  user_id: number | null;
  user_uid: string | null;
  owner_name: string;
  file_name: string;
  category: string;
  mime_type: string;
  size_bytes: number;
  description: string;
  created_at: string;
}

export interface RoomSessionSummary {
  course_title: string;
  section_name: string;
  start_time: string;
  end_time: string;
  schedule_type: ScheduleType;
}

export interface RoomAvailabilityDetail {
  id: number;
  room_name: string;
  building_name: string;
  type: RoomType;
  is_available: boolean;
  availability_status: 'Free' | 'Occupied';
  conflicting_sessions: RoomSessionSummary[];
  all_sessions: RoomSessionSummary[];
}

export interface InstructorAvailabilityDetail {
  id: number;
  name: string;
  department: string;
  is_available: boolean;
  availability_status: string;
  conflicting_sessions: Array<{
    start_time: string;
    end_time: string;
    day: DayOfWeek;
    schedule_type: ScheduleType;
  }>;
  availability: Record<string, string[] | 'Free all day'>;
  assigned_courses: string[];
}
