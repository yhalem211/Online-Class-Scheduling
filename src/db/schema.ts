import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  user_id: serial('user_id').primaryKey(),
  uid: text('uid').unique(),
  username: text('username').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  email: text('email').notNull().unique(),
  full_name: text('full_name').notNull(),
  role: text('role').notNull().default('dept_head'),
  department_id: integer('department_id'),
  department: text('department'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  is_active: integer('is_active').notNull().default(1),
  employee_id: text('employee_id').notNull(),
});

export const departments = pgTable('departments', {
  dept_id: serial('dept_id').primaryKey(),
  dept_name: text('dept_name').notNull(),
  dept_code: text('dept_code').notNull().unique(),
  head_id: integer('head_id').references(() => users.user_id, { onDelete: 'set null' }),
});

export const academicDates = pgTable('academic_dates', {
  date_id: serial('date_id').primaryKey(),
  academic_year: text('academic_year').notNull(),
  semester: text('semester').notNull(),
  start_date: text('start_date').notNull(),
  end_date: text('end_date').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
});

export const batches = pgTable('batches', {
  id: serial('id').primaryKey(),
  dept_id: integer('dept_id')
    .notNull()
    .references(() => departments.dept_id, { onDelete: 'cascade' }),
  batch_name: text('batch_name').notNull(),
  num_sections: integer('num_sections').notNull(),
  academic_date_id: integer('academic_date_id').notNull().default(0),
});

export const sections = pgTable('sections', {
  id: serial('id').primaryKey(),
  batch_id: integer('batch_id')
    .notNull()
    .references(() => batches.id, { onDelete: 'cascade' }),
  section_name: text('section_name').notNull(),
});

export const buildings = pgTable('buildings', {
  id: serial('id').primaryKey(),
  building_name: text('building_name').notNull(),
  location: text('location').notNull(),
});

export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  room_name: text('room_name').notNull(),
  building_id: integer('building_id')
    .notNull()
    .references(() => buildings.id, { onDelete: 'cascade' }),
  type: text('type').notNull().default('Regular'),
});

export const courses = pgTable('courses', {
  course_id: serial('course_id').primaryKey(),
  course_code: text('course_code').notNull().unique(),
  course_title: text('course_title').notNull(),
  credit_hours: integer('credit_hours').notNull(),
  lecture_hours: integer('lecture_hours').notNull(),
  course_type: text('course_type').notNull(),
});

export const batchCourseAssignments = pgTable('batch_course_assignments', {
  id: serial('id').primaryKey(),
  batch_id: integer('batch_id')
    .notNull()
    .references(() => batches.id, { onDelete: 'cascade' }),
  course_id: integer('course_id')
    .notNull()
    .references(() => courses.course_id, { onDelete: 'cascade' }),
});

export const instructors = pgTable('instructors', {
  instructor_id: serial('instructor_id').primaryKey(),
  instructor_name: text('instructor_name').notNull(),
  dept_id: integer('dept_id').references(() => departments.dept_id, { onDelete: 'set null' }),
});

export const sectionSchedules = pgTable('section_schedules', {
  section_schedule_id: serial('section_schedule_id').primaryKey(),
  dept_id: integer('dept_id')
    .notNull()
    .references(() => departments.dept_id, { onDelete: 'cascade' }),
  batch_id: integer('batch_id')
    .notNull()
    .references(() => batches.id, { onDelete: 'cascade' }),
  section_id: integer('section_id')
    .notNull()
    .references(() => sections.id, { onDelete: 'cascade' }),
  course_id: integer('course_id')
    .notNull()
    .references(() => courses.course_id, { onDelete: 'cascade' }),
  instructor_id: integer('instructor_id')
    .notNull()
    .references(() => instructors.instructor_id, { onDelete: 'cascade' }),
  room_id: integer('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  day: text('day').notNull(),
  start_time: text('start_time').notNull(),
  end_time: text('end_time').notNull(),
  academic_date_id: integer('academic_date_id').notNull().default(0),
  schedule_type: text('schedule_type').notNull(),
});

export const feedback = pgTable('feedback', {
  feedback_id: serial('feedback_id').primaryKey(),
  user_id: text('user_id'),
  role: text('role').notNull(),
  name: text('name').notNull(),
  feedback_message: text('feedback_message').notNull(),
  submitted_at: timestamp('submitted_at').defaultNow().notNull(),
  is_read: integer('is_read').notNull().default(0),
});

export const userDeletionLogs = pgTable('user_deletion_logs', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  username: text('username').notNull(),
  deleted_by: integer('deleted_by').notNull(),
  deleted_at: timestamp('deleted_at').defaultNow().notNull(),
});

export const storedFiles = pgTable('stored_files', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').references(() => users.user_id, { onDelete: 'cascade' }),
  user_uid: text('user_uid'),
  owner_name: text('owner_name').notNull(),
  file_name: text('file_name').notNull(),
  category: text('category').notNull().default('General'),
  mime_type: text('mime_type').notNull(),
  size_bytes: integer('size_bytes').notNull(),
  content_base64: text('content_base64').notNull(),
  description: text('description').notNull().default(''),
  created_at: timestamp('created_at').defaultNow().notNull(),
});
