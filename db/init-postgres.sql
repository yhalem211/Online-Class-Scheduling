-- DMU Online Class Scheduling & File Storage - PostgreSQL Initialization Script
-- Run this once in the Neon SQL Editor or Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  uid TEXT UNIQUE,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'dept_head',
  department_id INTEGER,
  department TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  is_active INTEGER NOT NULL DEFAULT 1,
  employee_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS departments (
  dept_id SERIAL PRIMARY KEY,
  dept_name TEXT NOT NULL,
  dept_code TEXT NOT NULL UNIQUE,
  head_id INTEGER REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS academic_dates (
  date_id SERIAL PRIMARY KEY,
  academic_year TEXT NOT NULL,
  semester TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS batches (
  id SERIAL PRIMARY KEY,
  dept_id INTEGER NOT NULL REFERENCES departments(dept_id) ON DELETE CASCADE,
  batch_name TEXT NOT NULL,
  num_sections INTEGER NOT NULL,
  academic_date_id INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sections (
  id SERIAL PRIMARY KEY,
  batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  section_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS buildings (
  id SERIAL PRIMARY KEY,
  building_name TEXT NOT NULL,
  location TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  room_name TEXT NOT NULL,
  building_id INTEGER NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'Regular'
);

CREATE TABLE IF NOT EXISTS courses (
  course_id SERIAL PRIMARY KEY,
  course_code TEXT NOT NULL UNIQUE,
  course_title TEXT NOT NULL,
  credit_hours INTEGER NOT NULL,
  lecture_hours INTEGER NOT NULL,
  course_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS batch_course_assignments (
  id SERIAL PRIMARY KEY,
  batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS instructors (
  instructor_id SERIAL PRIMARY KEY,
  instructor_name TEXT NOT NULL,
  dept_id INTEGER REFERENCES departments(dept_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS section_schedules (
  section_schedule_id SERIAL PRIMARY KEY,
  dept_id INTEGER NOT NULL REFERENCES departments(dept_id) ON DELETE CASCADE,
  batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
  instructor_id INTEGER NOT NULL REFERENCES instructors(instructor_id) ON DELETE CASCADE,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  academic_date_id INTEGER NOT NULL DEFAULT 0,
  schedule_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  feedback_id SERIAL PRIMARY KEY,
  user_id TEXT,
  role TEXT NOT NULL,
  name TEXT NOT NULL,
  feedback_message TEXT NOT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT NOW(),
  is_read INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_deletion_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  username TEXT NOT NULL,
  deleted_by INTEGER NOT NULL,
  deleted_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stored_files (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE,
  user_uid TEXT,
  owner_name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  content_base64 TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Seed initial DMU data
INSERT INTO users (user_id, username, password_hash, email, full_name, role, department_id, department, is_active, employee_id) VALUES
(5, 'dessie', '$2y$10$S03gB8PsJy7nHEMmSN2tMOyuR5sX3IJLZw5EdYCP4dfoLOS0JChsC', 'awekedessie250@gmail.com', 'dessie aweke', 'admin', NULL, '', 1, 'dmu1405913'),
(6, 'yhalem', '$2y$10$tWoz1kYOsVKpinjSTCOxaOH8VqxJXcLUPfd2NgESYDcfqT7QgEFuK', 'yhalemayalu@gmail.com', 'yhalem ayalu', 'dept_head', 7, 'Computer Science', 1, 'dmu1405314'),
(7, 'shibeshi', '$2y$10$1Xla6npid.z9PJsU.GppaO1/yuKZIRK4/7tkOrDaZaYzD54LlU7hC', 'bosstikva27@gmail.com', 'shibeshi tadele', 'dept_head', 10, 'Management', 1, 'dmu140567'),
(25, 'kidu', '$2y$10$0U1pKqsrgvWu9oAR3dEqvuxP0Qnopr6H4Vkp2P6hAmgQMtW49c7me', 'bosstikva2756@gmail.com', 'kidanemariam', 'dept_head', 25, 'Economics', 1, 'kdmu901')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO departments (dept_id, dept_name, dept_code, head_id) VALUES
(7, 'Computer Science', 'cs1', 6),
(10, 'Management', 'mg1', 7),
(25, 'Economics', 'hj12', 25)
ON CONFLICT (dept_id) DO NOTHING;

INSERT INTO academic_dates (date_id, academic_year, semester, start_date, end_date) VALUES
(1, '2025-2026', '1st semester', '2025-03-03', '2025-03-06'),
(2, '2025-2026', '2nd semester', '2025-06-15', '2025-09-15')
ON CONFLICT (date_id) DO NOTHING;

INSERT INTO batches (id, dept_id, batch_name, num_sections, academic_date_id) VALUES
(5, 7, '2nd year', 1, 0),
(7, 7, '4th year', 2, 0),
(8, 10, '2nd year', 3, 0),
(25, 7, '3rd years', 3, 0),
(26, 10, '3rd years', 2, 0),
(27, 10, '6 th year', 3, 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sections (id, batch_id, section_name) VALUES
(3, 5, 'Section 1'),
(5, 7, 'Section 1'),
(6, 7, 'Section 2'),
(10, 8, 'Section A'),
(11, 8, 'Section B'),
(12, 8, 'Section C'),
(73, 25, 'Section A'),
(74, 25, 'Section B'),
(75, 25, 'Section C'),
(76, 26, 'Section A'),
(77, 26, 'Section B'),
(78, 27, 'Section A'),
(79, 27, 'Section B'),
(80, 27, 'Section C')
ON CONFLICT (id) DO NOTHING;

INSERT INTO buildings (id, building_name, location) VALUES
(1, 'B1', 'new building'),
(2, 'B2', 'new building'),
(3, 'b3', 'new building'),
(4, 'w1', 'Block 11'),
(6, 'B3', 'Block 22')
ON CONFLICT (id) DO NOTHING;

INSERT INTO rooms (id, room_name, building_id, type) VALUES
(1, '001', 1, 'Regular'),
(2, '002', 1, 'Regular'),
(3, '003', 1, 'Regular'),
(4, '004', 1, 'Regular'),
(5, '005', 1, 'Regular'),
(7, '101', 1, 'Regular'),
(8, '102', 1, 'Regular'),
(9, '103', 1, 'Regular'),
(13, '001', 2, 'Regular'),
(17, '201', 1, 'Lab'),
(18, '108', 4, 'Regular'),
(20, '432', 6, 'Regular')
ON CONFLICT (id) DO NOTHING;

INSERT INTO courses (course_id, course_code, course_title, credit_hours, lecture_hours, course_type) VALUES
(7, 'cs101', 'Introduction of Distributed System', 3, 6, 'Both'),
(8, 'cs103', 'Network and System Administration', 3, 6, 'Both'),
(9, 'cs104', 'Selected Topic in Computer Science', 3, 3, 'Lecture'),
(10, 'cs105', 'Entrepreneurship and Business Development', 2, 2, 'Lecture'),
(11, 'cs106', 'Elective 2', 3, 6, 'Both'),
(12, 'mg1', 'Accounting Finance', 3, 3, 'Lecture'),
(18, '101', 'Telecommunications', 3, 3, 'Both'),
(20, 'En543', 'Entrepreneurship', 3, 3, 'Lecture'),
(21, 't54', 'Finance', 3, 3, 'Lecture'),
(24, 'fd32', 'Psychology', 3, 3, 'Lecture')
ON CONFLICT (course_id) DO NOTHING;

INSERT INTO batch_course_assignments (id, batch_id, course_id) VALUES
(1, 7, 7),
(2, 7, 8),
(3, 7, 9),
(4, 7, 10),
(5, 7, 11),
(15, 25, 18),
(17, 8, 20),
(19, 27, 21)
ON CONFLICT (id) DO NOTHING;

INSERT INTO instructors (instructor_id, instructor_name, dept_id) VALUES
(2, 'Robel M', 7),
(3, 'Kassahun A', 10),
(4, 'Debalkew G', 7),
(5, 'TBA', NULL),
(6, 'Mewuded Y', 7),
(7, 'Yhalem A', 7),
(9, 'Tadesse H', NULL),
(11, 'Abebe K', NULL),
(13, 'Anteneh B', 10),
(15, 'Endeshew M', NULL)
ON CONFLICT (instructor_id) DO NOTHING;

INSERT INTO section_schedules (section_schedule_id, dept_id, batch_id, section_id, course_id, instructor_id, room_id, day, start_time, end_time, academic_date_id, schedule_type) VALUES
(16, 7, 7, 5, 7, 2, 1, 'Monday', '08:12:00', '10:12:00', 0, 'Lecture'),
(20, 7, 25, 73, 18, 2, 13, 'Monday', '02:00:00', '05:00:00', 0, 'Lecture'),
(22, 7, 25, 73, 18, 2, 17, 'Tuesday', '02:00:00', '05:00:00', 0, 'Lab'),
(24, 10, 27, 78, 21, 13, 18, 'Monday', '02:42:00', '05:42:00', 0, 'Lecture'),
(27, 10, 8, 10, 18, 3, 9, 'Tuesday', '02:00:00', '05:00:00', 0, 'Lecture')
ON CONFLICT (section_schedule_id) DO NOTHING;

INSERT INTO feedback (feedback_id, user_id, role, name, feedback_message, is_read) VALUES
(3, 'STU-00003', 'Student', 'kidu', 'Please review the morning lab room assignment.', 0),
(4, 'STU-00004', 'Student', 'yownas', 'thank you for your schedule', 0),
(5, 'STU-00005', 'Student', 'yhalem', 'Please check room B1-001 overlap for Tuesday.', 0)
ON CONFLICT (feedback_id) DO NOTHING;

-- Sync PostgreSQL sequences to max IDs
SELECT setval(pg_get_serial_sequence('users', 'user_id'), COALESCE((SELECT MAX(user_id) FROM users), 1));
SELECT setval(pg_get_serial_sequence('departments', 'dept_id'), COALESCE((SELECT MAX(dept_id) FROM departments), 1));
SELECT setval(pg_get_serial_sequence('academic_dates', 'date_id'), COALESCE((SELECT MAX(date_id) FROM academic_dates), 1));
SELECT setval(pg_get_serial_sequence('batches', 'id'), COALESCE((SELECT MAX(id) FROM batches), 1));
SELECT setval(pg_get_serial_sequence('sections', 'id'), COALESCE((SELECT MAX(id) FROM sections), 1));
SELECT setval(pg_get_serial_sequence('buildings', 'id'), COALESCE((SELECT MAX(id) FROM buildings), 1));
SELECT setval(pg_get_serial_sequence('rooms', 'id'), COALESCE((SELECT MAX(id) FROM rooms), 1));
SELECT setval(pg_get_serial_sequence('courses', 'course_id'), COALESCE((SELECT MAX(course_id) FROM courses), 1));
SELECT setval(pg_get_serial_sequence('batch_course_assignments', 'id'), COALESCE((SELECT MAX(id) FROM batch_course_assignments), 1));
SELECT setval(pg_get_serial_sequence('instructors', 'instructor_id'), COALESCE((SELECT MAX(instructor_id) FROM instructors), 1));
SELECT setval(pg_get_serial_sequence('section_schedules', 'section_schedule_id'), COALESCE((SELECT MAX(section_schedule_id) FROM section_schedules), 1));
SELECT setval(pg_get_serial_sequence('feedback', 'feedback_id'), COALESCE((SELECT MAX(feedback_id) FROM feedback), 1));
