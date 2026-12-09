import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { and, asc, desc, eq, inArray, ne, or } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  academicDates,
  batchCourseAssignments,
  batches,
  buildings,
  courses,
  departments,
  feedback,
  instructors,
  rooms,
  sectionSchedules,
  sections,
  storedFiles,
  userDeletionLogs,
  users,
} from './src/db/schema.ts';
import {
  type AuthRequest,
  requireAuth,
  requireRoles,
  signSessionToken,
} from './src/middleware/auth.ts';
import type {
  CourseType,
  DayOfWeek,
  Department,
  EnrichedSchedule,
  PublicUser,
  RoomAvailabilityDetail,
  RoomType,
  ScheduleType,
  User,
  UserRole,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB limit per stored file
const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function sanitizeUser(user: User): PublicUser {
  const { password_hash: _ignored, ...rest } = user;
  return rest;
}

function formatTs(val: Date | string): string {
  return val instanceof Date ? val.toISOString().slice(0, 19).replace('T', ' ') : String(val);
}

function mapUserRow(row: typeof users.$inferSelect): User {
  return {
    user_id: row.user_id,
    uid: row.uid,
    username: row.username,
    password_hash: row.password_hash,
    email: row.email,
    full_name: row.full_name,
    role: row.role as UserRole,
    department_id: row.department_id,
    department: row.department,
    created_at: formatTs(row.created_at),
    is_active: row.is_active,
    employee_id: row.employee_id,
  };
}

function normalizeTime(timeStr: string): string {
  const trimmed = timeStr.trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

function toMinutes(timeStr: string): number {
  const parts = timeStr.split(':');
  const h = Number(parts[0] || 0);
  const m = Number(parts[1] || 0);
  return h * 60 + m;
}

function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const s1 = toMinutes(startA);
  const e1 = toMinutes(endA);
  const s2 = toMinutes(startB);
  const e2 = toMinutes(endB);
  return s1 < e2 && e1 > s2;
}

function verifyPassword(plain: string, hash: string): boolean {
  if (!hash || hash === '__firebase_oauth__') return false;
  const normalizedHash = hash.startsWith('$2y$') ? `$2a$${hash.slice(4)}` : hash;
  return bcrypt.compareSync(plain, normalizedHash);
}

async function resolveUserDepartment(user: User): Promise<Department | null> {
  const byHead = await db
    .select()
    .from(departments)
    .where(eq(departments.head_id, user.user_id))
    .limit(1);
  if (byHead.length > 0) {
    return byHead[0];
  }
  if (user.department_id) {
    const byId = await db
      .select()
      .from(departments)
      .where(eq(departments.dept_id, user.department_id))
      .limit(1);
    if (byId.length > 0) {
      return byId[0];
    }
  }
  return null;
}

async function enrichSchedules(
  rows: Array<typeof sectionSchedules.$inferSelect>
): Promise<EnrichedSchedule[]> {
  if (rows.length === 0) return [];
  const [secRows, courseRows, instRows, roomRows, bldRows] = await Promise.all([
    db.select().from(sections),
    db.select().from(courses),
    db.select().from(instructors),
    db.select().from(rooms),
    db.select().from(buildings),
  ]);

  const secMap = new Map(secRows.map((s) => [s.id, s]));
  const courseMap = new Map(courseRows.map((c) => [c.course_id, c]));
  const instMap = new Map(instRows.map((i) => [i.instructor_id, i]));
  const roomMap = new Map(roomRows.map((r) => [r.id, r]));
  const bldMap = new Map(bldRows.map((b) => [b.id, b]));

  return rows.map((ss) => {
    const sec = secMap.get(ss.section_id);
    const course = courseMap.get(ss.course_id);
    const inst = instMap.get(ss.instructor_id);
    const room = roomMap.get(ss.room_id);
    const bld = room ? bldMap.get(room.building_id) : undefined;
    return {
      section_schedule_id: ss.section_schedule_id,
      dept_id: ss.dept_id,
      batch_id: ss.batch_id,
      section_id: ss.section_id,
      course_id: ss.course_id,
      instructor_id: ss.instructor_id,
      room_id: ss.room_id,
      day: ss.day as DayOfWeek,
      start_time: ss.start_time,
      end_time: ss.end_time,
      academic_date_id: ss.academic_date_id,
      schedule_type: ss.schedule_type as ScheduleType,
      section_name: sec?.section_name || 'Unknown Section',
      course_code: course?.course_code || '',
      course_title: course?.course_title || 'Unknown Course',
      course_type: (course?.course_type as CourseType) || 'Lecture',
      instructor_name: inst?.instructor_name || 'Unknown Instructor',
      room_name: room?.room_name || 'Unknown Room',
      building_name: bld?.building_name || 'Unknown Building',
      room_type: (room?.type as RoomType) || 'Regular',
    };
  });
}

async function validateScheduleMutation(params: {
  scheduleId?: number;
  batchId: number;
  sectionId: number;
  courseId: number;
  instructorId: number;
  roomId: number;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  scheduleType: ScheduleType;
}): Promise<{ error?: string; warning?: string }> {
  const {
    scheduleId,
    batchId,
    sectionId,
    courseId,
    instructorId,
    roomId,
    day,
    startTime,
    endTime,
    scheduleType,
  } = params;

  if (toMinutes(startTime) >= toMinutes(endTime)) {
    return { error: 'Start time must be earlier than end time.' };
  }

  const assigned = await db
    .select()
    .from(batchCourseAssignments)
    .where(
      and(
        eq(batchCourseAssignments.batch_id, batchId),
        eq(batchCourseAssignments.course_id, courseId)
      )
    )
    .limit(1);

  if (assigned.length === 0) {
    return { error: 'The selected course is not assigned to this batch.' };
  }

  const daySchedules = await db
    .select()
    .from(sectionSchedules)
    .where(eq(sectionSchedules.day, day));

  const otherDaySchedules = scheduleId
    ? daySchedules.filter((s) => s.section_schedule_id !== scheduleId)
    : daySchedules;

  if (
    otherDaySchedules.some(
      (ss) =>
        ss.instructor_id === instructorId &&
        timesOverlap(ss.start_time, ss.end_time, startTime, endTime)
    )
  ) {
    return {
      error: `This instructor is already scheduled for another class during this time on ${day}.`,
    };
  }

  if (
    otherDaySchedules.some(
      (ss) =>
        ss.room_id === roomId && timesOverlap(ss.start_time, ss.end_time, startTime, endTime)
    )
  ) {
    return { error: `This room is already booked during this time on ${day}.` };
  }

  if (
    otherDaySchedules.some(
      (ss) =>
        ss.section_id === sectionId &&
        timesOverlap(ss.start_time, ss.end_time, startTime, endTime)
    )
  ) {
    return {
      error: `This section already has another class scheduled during this time on ${day}.`,
    };
  }

  let warning: string | undefined;
  const roomRows = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
  if (roomRows.length > 0) {
    const room = roomRows[0];
    if (scheduleType === 'Lab' && room.type !== 'Lab') {
      return { error: 'A Lab schedule must be assigned to a Lab room.' };
    }
    if (scheduleType === 'Lecture' && room.type === 'Lab') {
      warning =
        'A Lecture schedule is being assigned to a Lab room. This is allowed but may not be optimal.';
    }
  }

  const sectionCourseRows = await db
    .select()
    .from(sectionSchedules)
    .where(
      and(
        eq(sectionSchedules.section_id, sectionId),
        eq(sectionSchedules.course_id, courseId)
      )
    );

  const otherSectionCourse = scheduleId
    ? sectionCourseRows.filter((s) => s.section_schedule_id !== scheduleId)
    : sectionCourseRows;

  const existingLectures = otherSectionCourse.filter((s) => s.schedule_type === 'Lecture');
  const existingLabs = otherSectionCourse.filter((s) => s.schedule_type === 'Lab');

  if (scheduleType === 'Lecture' && existingLectures.length > 0) {
    return { error: 'This section already has a lecture scheduled for this course this week.' };
  }
  if (scheduleType === 'Lab' && existingLabs.length > 0) {
    return { error: 'This section already has a lab scheduled for this course this week.' };
  }

  if (scheduleType === 'Lecture') {
    for (const lab of existingLabs) {
      if (lab.day === day && timesOverlap(lab.start_time, lab.end_time, startTime, endTime)) {
        return { error: `The lecture time slot overlaps with the lab time slot on ${day}.` };
      }
    }
  } else if (scheduleType === 'Lab') {
    for (const lec of existingLectures) {
      if (lec.day === day && timesOverlap(lec.start_time, lec.end_time, startTime, endTime)) {
        return { error: `The lab time slot overlaps with the lecture time slot on ${day}.` };
      }
    }
  }

  return { warning };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // ==================== AUTH ROUTES ====================
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body as { username?: string; password?: string };
      if (!username || !password) {
        res.status(400).json({ error: 'Username and password are required.' });
        return;
      }
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.username, username.trim()))
        .limit(1);

      if (rows.length === 0) {
        res.status(401).json({ error: 'Invalid username!' });
        return;
      }
      const user = mapUserRow(rows[0]);
      if (user.is_active !== 1) {
        res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
        return;
      }
      if (!verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Invalid password!' });
        return;
      }
      if (user.role !== 'admin' && user.role !== 'dept_head' && user.role !== 'user') {
        res.status(403).json({ error: 'Unknown or unsupported role for portal login.' });
        return;
      }

      const token = signSessionToken(user.user_id, user.role);
      res.setHeader(
        'Set-Cookie',
        `dmu_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
      );
      const assignedDept = await resolveUserDepartment(user);
      res.json({
        user: sanitizeUser(user),
        assignedDepartment: assignedDept,
        token,
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  app.post('/api/auth/google', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const assignedDept =
        user.role === 'dept_head' ? await resolveUserDepartment(user) : null;
      res.json({
        user: sanitizeUser(user),
        assignedDepartment: assignedDept,
      });
    } catch (error) {
      console.error('Google auth sync error:', error);
      res.status(500).json({ error: 'Failed to sync user account.' });
    }
  });

  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      const { employee_id, username, email, full_name, password, role, department } = req.body as {
        employee_id?: string;
        username?: string;
        email?: string;
        full_name?: string;
        password?: string;
        role?: UserRole;
        department?: string;
      };

      if (!employee_id || !username || !email || !full_name || !password || !role) {
        res.status(400).json({ error: 'All required fields must be filled.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long!' });
        return;
      }
      if (role !== 'admin' && role !== 'dept_head') {
        res.status(400).json({ error: 'Role must be admin or dept_head.' });
        return;
      }

      const trimmedUsername = username.trim();
      const trimmedEmail = email.trim().toLowerCase();

      const existing = await db
        .select()
        .from(users)
        .where(or(eq(users.username, trimmedUsername), eq(users.email, trimmedEmail)));
      if (existing.some((u) => u.username.toLowerCase() === trimmedUsername.toLowerCase())) {
        res.status(409).json({ error: 'Username already exists.' });
        return;
      }
      if (existing.some((u) => u.email.toLowerCase() === trimmedEmail)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      let departmentId: number | null = null;
      let deptName: string | null = department ? department.trim() : null;

      if (role === 'dept_head' && deptName) {
        const allDepts = await db.select().from(departments);
        const match = allDepts.find(
          (d) => d.dept_name.toLowerCase() === deptName!.toLowerCase()
        );
        if (match) {
          departmentId = match.dept_id;
          deptName = match.dept_name;
        }
      }

      const inserted = await db
        .insert(users)
        .values({
          employee_id: employee_id.trim(),
          username: trimmedUsername,
          email: trimmedEmail,
          full_name: full_name.trim(),
          password_hash: bcrypt.hashSync(password, 10),
          role,
          department_id: departmentId,
          department: deptName,
          is_active: 1,
        })
        .returning();

      res.status(201).json({
        message: 'Account created successfully! You can now log in.',
        user: sanitizeUser(mapUserRow(inserted[0])),
      });
    } catch (error) {
      console.error('Signup error:', error);
      res.status(500).json({ error: 'Failed to create account. Please try again.' });
    }
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.setHeader('Set-Cookie', 'dmu_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    res.json({ message: 'Logged out successfully.' });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const assignedDept =
        user.role === 'dept_head' ? await resolveUserDepartment(user) : null;
      res.json({
        user: sanitizeUser(user),
        assignedDepartment: assignedDept,
      });
    } catch (error) {
      console.error('Auth me error:', error);
      res.status(500).json({ error: 'Failed to load profile.' });
    }
  });

  // ==================== FILE STORAGE ROUTES (Cloud SQL PostgreSQL) ====================
  app.get('/api/files', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const rows =
        user.role === 'admin'
          ? await db
              .select({
                id: storedFiles.id,
                user_id: storedFiles.user_id,
                user_uid: storedFiles.user_uid,
                owner_name: storedFiles.owner_name,
                file_name: storedFiles.file_name,
                category: storedFiles.category,
                mime_type: storedFiles.mime_type,
                size_bytes: storedFiles.size_bytes,
                description: storedFiles.description,
                created_at: storedFiles.created_at,
              })
              .from(storedFiles)
              .orderBy(desc(storedFiles.created_at))
          : await db
              .select({
                id: storedFiles.id,
                user_id: storedFiles.user_id,
                user_uid: storedFiles.user_uid,
                owner_name: storedFiles.owner_name,
                file_name: storedFiles.file_name,
                category: storedFiles.category,
                mime_type: storedFiles.mime_type,
                size_bytes: storedFiles.size_bytes,
                description: storedFiles.description,
                created_at: storedFiles.created_at,
              })
              .from(storedFiles)
              .where(eq(storedFiles.user_id, user.user_id))
              .orderBy(desc(storedFiles.created_at));

      const files = rows.map((r) => ({
        ...r,
        created_at: formatTs(r.created_at),
      }));
      res.json({ files });
    } catch (error) {
      console.error('List files error:', error);
      res.status(500).json({ error: 'Failed to fetch stored files.' });
    }
  });

  app.post('/api/files', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const { file_name, category, mime_type, size_bytes, content_base64, description } =
        req.body as {
          file_name?: string;
          category?: string;
          mime_type?: string;
          size_bytes?: number;
          content_base64?: string;
          description?: string;
        };

      if (!file_name || !content_base64) {
        res.status(400).json({ error: 'File name and content are required.' });
        return;
      }
      const byteSize = Number(size_bytes || Buffer.byteLength(content_base64, 'base64'));
      if (byteSize > MAX_FILE_BYTES) {
        res.status(413).json({ error: 'File exceeds the 5 MB maximum upload size.' });
        return;
      }

      const inserted = await db
        .insert(storedFiles)
        .values({
          user_id: user.user_id,
          user_uid: user.uid || null,
          owner_name: user.full_name,
          file_name: file_name.trim(),
          category: (category || 'General').trim(),
          mime_type: (mime_type || 'application/octet-stream').trim(),
          size_bytes: byteSize,
          content_base64,
          description: (description || '').trim(),
        })
        .returning({
          id: storedFiles.id,
          user_id: storedFiles.user_id,
          user_uid: storedFiles.user_uid,
          owner_name: storedFiles.owner_name,
          file_name: storedFiles.file_name,
          category: storedFiles.category,
          mime_type: storedFiles.mime_type,
          size_bytes: storedFiles.size_bytes,
          description: storedFiles.description,
          created_at: storedFiles.created_at,
        });

      res.status(201).json({
        message: 'File stored successfully!',
        file: { ...inserted[0], created_at: formatTs(inserted[0].created_at) },
      });
    } catch (error) {
      console.error('Upload file error:', error);
      res.status(500).json({ error: 'Failed to store file.' });
    }
  });

  app.get('/api/files/:id/download', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const fileId = Number(req.params.id);
      const rows = await db
        .select()
        .from(storedFiles)
        .where(eq(storedFiles.id, fileId))
        .limit(1);

      if (rows.length === 0) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }
      const file = rows[0];
      if (user.role !== 'admin' && file.user_id !== user.user_id) {
        res.status(403).json({ error: 'Forbidden: You do not have access to this file.' });
        return;
      }

      const buffer = Buffer.from(file.content_base64, 'base64');
      res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${file.file_name.replace(/"/g, '')}"`
      );
      res.send(buffer);
    } catch (error) {
      console.error('Download file error:', error);
      res.status(500).json({ error: 'Failed to download file.' });
    }
  });

  app.delete('/api/files/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const fileId = Number(req.params.id);
      const rows = await db
        .select({ id: storedFiles.id, user_id: storedFiles.user_id })
        .from(storedFiles)
        .where(eq(storedFiles.id, fileId))
        .limit(1);

      if (rows.length === 0) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }
      if (user.role !== 'admin' && rows[0].user_id !== user.user_id) {
        res.status(403).json({ error: 'Forbidden: You cannot delete this file.' });
        return;
      }
      await db.delete(storedFiles).where(eq(storedFiles.id, fileId));
      res.json({ message: 'File deleted successfully!' });
    } catch (error) {
      console.error('Delete file error:', error);
      res.status(500).json({ error: 'Failed to delete file.' });
    }
  });

  // ==================== PUBLIC ROUTES ====================
  app.get('/api/public/departments', async (_req: Request, res: Response) => {
    try {
      const rows = await db
        .select({
          dept_id: departments.dept_id,
          dept_name: departments.dept_name,
          dept_code: departments.dept_code,
        })
        .from(departments)
        .orderBy(asc(departments.dept_name));
      res.json({ departments: rows });
    } catch (error) {
      console.error('Public departments error:', error);
      res.status(500).json({ error: 'Failed to load departments.' });
    }
  });

  app.get('/api/public/batches', async (req: Request, res: Response) => {
    try {
      const deptId = Number(req.query.dept_id);
      if (!deptId) {
        res.json({ batches: [] });
        return;
      }
      const rows = await db.select().from(batches).where(eq(batches.dept_id, deptId));
      res.json({ batches: rows });
    } catch (error) {
      console.error('Public batches error:', error);
      res.status(500).json({ error: 'Failed to load batches.' });
    }
  });

  app.get('/api/public/sections', async (req: Request, res: Response) => {
    try {
      const batchId = Number(req.query.batch_id);
      if (!batchId) {
        res.json({ sections: [] });
        return;
      }
      const rows = await db.select().from(sections).where(eq(sections.batch_id, batchId));
      res.json({ sections: rows });
    } catch (error) {
      console.error('Public sections error:', error);
      res.status(500).json({ error: 'Failed to load sections.' });
    }
  });

  app.get('/api/public/schedules', async (req: Request, res: Response) => {
    try {
      const sectionId = Number(req.query.section_id);
      if (!sectionId) {
        res.json({ schedules: [] });
        return;
      }
      const matched = await db
        .select()
        .from(sectionSchedules)
        .where(eq(sectionSchedules.section_id, sectionId));
      const enriched = (await enrichSchedules(matched)).sort((a, b) => {
        const dayDiff = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
        return dayDiff !== 0 ? dayDiff : toMinutes(a.start_time) - toMinutes(b.start_time);
      });
      res.json({ schedules: enriched });
    } catch (error) {
      console.error('Public schedules error:', error);
      res.status(500).json({ error: 'Failed to load schedules.' });
    }
  });

  app.get('/api/public/academic-dates', async (_req: Request, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(academicDates)
        .orderBy(asc(academicDates.date_id));
      res.json({
        academic_dates: rows.map((r) => ({
          ...r,
          created_at: formatTs(r.created_at),
        })),
      });
    } catch (error) {
      console.error('Public academic dates error:', error);
      res.status(500).json({ error: 'Failed to load academic dates.' });
    }
  });

  app.post('/api/feedback', async (req: Request, res: Response) => {
    try {
      const { role, name, id, feedback_message } = req.body as {
        role?: string;
        name?: string;
        id?: string;
        feedback_message?: string;
      };

      if (!role || !name || !id || !feedback_message) {
        res.status(400).json({ error: 'All fields are required.' });
        return;
      }
      if (role !== 'Student' && role !== 'Instructor') {
        res.status(400).json({ error: 'Invalid role selected.' });
        return;
      }
      const trimmedId = id.trim();
      if (role === 'Student' && !/^STU-\d{5}$/.test(trimmedId)) {
        res.status(400).json({ error: 'Student ID must be in the format STU-12345.' });
        return;
      }
      if (role === 'Instructor' && !/^EMP-\d{5}$/.test(trimmedId)) {
        res.status(400).json({ error: 'Employee ID must be in the format EMP-12345.' });
        return;
      }

      const inserted = await db
        .insert(feedback)
        .values({
          user_id: trimmedId,
          role,
          name: name.trim(),
          feedback_message: feedback_message.trim(),
          is_read: 0,
        })
        .returning();

      res.status(201).json({
        message: 'Feedback submitted successfully!',
        feedback: {
          ...inserted[0],
          submitted_at: formatTs(inserted[0].submitted_at),
        },
      });
    } catch (error) {
      console.error('Submit feedback error:', error);
      res.status(500).json({ error: 'Failed to submit feedback.' });
    }
  });

  // ==================== ADMIN ROUTES ====================
  app.get(
    '/api/admin/stats',
    requireAuth,
    requireRoles('admin'),
    async (_req: AuthRequest, res: Response) => {
      try {
        const [u, d, s, b, r, f] = await Promise.all([
          db.select().from(users),
          db.select().from(departments),
          db.select().from(sectionSchedules),
          db.select().from(buildings),
          db.select().from(rooms),
          db.select().from(feedback),
        ]);
        res.json({
          total_users: u.length,
          total_depts: d.length,
          total_schedules: s.length,
          total_buildings: b.length,
          total_rooms: r.length,
          unread_feedbacks: f.filter((item) => item.is_read === 0).length,
        });
      } catch (error) {
        console.error('Admin stats error:', error);
        res.status(500).json({ error: 'Failed to load dashboard statistics.' });
      }
    }
  );

  // Departments
  app.get(
    '/api/admin/departments',
    requireAuth,
    requireRoles('admin'),
    async (_req: AuthRequest, res: Response) => {
      try {
        const [deptRows, userRows] = await Promise.all([
          db.select().from(departments).orderBy(asc(departments.dept_id)),
          db.select().from(users),
        ]);
        const userMap = new Map(userRows.map((u) => [u.user_id, u]));
        const enrichedDepts = deptRows.map((d) => ({
          ...d,
          head_name: d.head_id ? userMap.get(d.head_id)?.full_name || null : null,
        }));
        const allHeads = userRows
          .filter((u) => u.role === 'dept_head')
          .map((u) => ({
            user_id: u.user_id,
            full_name: u.full_name,
            username: u.username,
          }));
        const assignedDeptIds = new Set(
          deptRows.filter((d) => d.head_id !== null).map((d) => d.dept_id)
        );
        const unassignedHeads = userRows
          .filter(
            (u) =>
              u.role === 'dept_head' &&
              (u.department_id === null || !assignedDeptIds.has(u.department_id))
          )
          .map((u) => ({
            user_id: u.user_id,
            full_name: u.full_name,
            username: u.username,
          }));

        res.json({
          departments: enrichedDepts,
          department_heads: unassignedHeads,
          all_dept_heads: allHeads,
        });
      } catch (error) {
        console.error('Admin departments error:', error);
        res.status(500).json({ error: 'Failed to load departments.' });
      }
    }
  );

  app.post(
    '/api/admin/departments',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const { dept_name, dept_code, head_id } = req.body as {
          dept_name?: string;
          dept_code?: string;
          head_id?: number | null;
        };
        if (!dept_name || !dept_code) {
          res.status(400).json({ error: 'Department name and code are required.' });
          return;
        }
        const existing = await db.select().from(departments);
        if (
          existing.some(
            (d) => d.dept_code.toLowerCase() === dept_code.trim().toLowerCase()
          )
        ) {
          res.status(409).json({ error: 'Department code already exists.' });
          return;
        }
        const parsedHeadId = head_id ? Number(head_id) : null;
        const inserted = await db
          .insert(departments)
          .values({
            dept_name: dept_name.trim(),
            dept_code: dept_code.trim(),
            head_id: parsedHeadId,
          })
          .returning();
        const created = inserted[0];
        if (parsedHeadId) {
          await db
            .update(users)
            .set({ department: created.dept_name, department_id: created.dept_id })
            .where(eq(users.user_id, parsedHeadId));
        }
        res.status(201).json({ message: 'Department created successfully!', department: created });
      } catch (error) {
        console.error('Create department error:', error);
        res.status(500).json({ error: 'Failed to create department.' });
      }
    }
  );

  app.put(
    '/api/admin/departments/:dept_id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const deptId = Number(req.params.dept_id);
        const { dept_name, dept_code, head_id } = req.body as {
          dept_name?: string;
          dept_code?: string;
          head_id?: number | string | null;
        };
        const existingRows = await db
          .select()
          .from(departments)
          .where(eq(departments.dept_id, deptId))
          .limit(1);
        if (existingRows.length === 0) {
          res.status(404).json({ error: 'Department not found.' });
          return;
        }
        if (!dept_name || !dept_code) {
          res.status(400).json({ error: 'Department name and code are required.' });
          return;
        }
        const allDepts = await db.select().from(departments);
        if (
          allDepts.some(
            (d) =>
              d.dept_id !== deptId &&
              d.dept_code.toLowerCase() === dept_code.trim().toLowerCase()
          )
        ) {
          res.status(409).json({ error: 'Department code already exists.' });
          return;
        }

        const previousHeadId = existingRows[0].head_id;
        const nextHeadId = head_id ? Number(head_id) : null;

        const updated = await db
          .update(departments)
          .set({
            dept_name: dept_name.trim(),
            dept_code: dept_code.trim(),
            head_id: nextHeadId,
          })
          .where(eq(departments.dept_id, deptId))
          .returning();

        if (previousHeadId && previousHeadId !== nextHeadId) {
          await db
            .update(users)
            .set({ department_id: null, department: null })
            .where(eq(users.user_id, previousHeadId));
        }
        if (nextHeadId) {
          await db
            .update(users)
            .set({ department: dept_name.trim(), department_id: deptId })
            .where(eq(users.user_id, nextHeadId));
        }

        res.json({
          message: 'Department updated successfully!',
          department: updated[0],
        });
      } catch (error) {
        console.error('Update department error:', error);
        res.status(500).json({ error: 'Failed to update department.' });
      }
    }
  );

  app.delete(
    '/api/admin/departments/:dept_id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const deptId = Number(req.params.dept_id);
        await db
          .update(users)
          .set({ department_id: null, department: null })
          .where(eq(users.department_id, deptId));
        const deleted = await db
          .delete(departments)
          .where(eq(departments.dept_id, deptId))
          .returning();
        if (deleted.length === 0) {
          res.status(404).json({ error: 'Department not found.' });
          return;
        }
        res.json({ message: 'Department deleted successfully!' });
      } catch (error) {
        console.error('Delete department error:', error);
        res.status(500).json({ error: 'Failed to delete department.' });
      }
    }
  );

  // Buildings & Rooms
  app.get(
    '/api/admin/buildings',
    requireAuth,
    requireRoles('admin'),
    async (_req: AuthRequest, res: Response) => {
      try {
        const rows = await db.select().from(buildings).orderBy(asc(buildings.id));
        res.json({ buildings: rows });
      } catch (error) {
        console.error('List buildings error:', error);
        res.status(500).json({ error: 'Failed to load buildings.' });
      }
    }
  );

  app.post(
    '/api/admin/buildings',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const { building_name, location } = req.body as {
          building_name?: string;
          location?: string;
        };
        if (!building_name || !location) {
          res.status(400).json({ error: 'Building name and location are required.' });
          return;
        }
        const inserted = await db
          .insert(buildings)
          .values({
            building_name: building_name.trim(),
            location: location.trim(),
          })
          .returning();
        res.status(201).json({ message: 'Building added successfully!', building: inserted[0] });
      } catch (error) {
        console.error('Add building error:', error);
        res.status(500).json({ error: 'Failed to add building.' });
      }
    }
  );

  app.put(
    '/api/admin/buildings/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const { building_name, location } = req.body as {
          building_name?: string;
          location?: string;
        };
        if (!building_name || !location) {
          res.status(400).json({ error: 'Building name and location are required.' });
          return;
        }
        const updated = await db
          .update(buildings)
          .set({ building_name: building_name.trim(), location: location.trim() })
          .where(eq(buildings.id, id))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Building not found.' });
          return;
        }
        res.json({ message: 'Building updated successfully!', building: updated[0] });
      } catch (error) {
        console.error('Update building error:', error);
        res.status(500).json({ error: 'Failed to update building.' });
      }
    }
  );

  app.delete(
    '/api/admin/buildings/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const bldRooms = await db.select().from(rooms).where(eq(rooms.building_id, id));
        const roomIds = bldRooms.map((r) => r.id);
        if (roomIds.length > 0) {
          const scheduled = await db
            .select()
            .from(sectionSchedules)
            .where(inArray(sectionSchedules.room_id, roomIds))
            .limit(1);
          if (scheduled.length > 0) {
            res.status(409).json({
              error:
                'Cannot delete this building because one or more of its rooms are used in active class schedules.',
            });
            return;
          }
        }
        await db.delete(buildings).where(eq(buildings.id, id));
        res.json({ message: 'Building deleted successfully!' });
      } catch (error) {
        console.error('Delete building error:', error);
        res.status(500).json({ error: 'Failed to delete building.' });
      }
    }
  );

  app.get(
    '/api/admin/rooms',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const typeFilter = (req.query.type as string) || 'all';
        const [roomRows, bldRows] = await Promise.all([
          typeFilter === 'Lab' || typeFilter === 'Regular'
            ? db.select().from(rooms).where(eq(rooms.type, typeFilter)).orderBy(asc(rooms.id))
            : db.select().from(rooms).orderBy(asc(rooms.id)),
          db.select().from(buildings),
        ]);
        const bldMap = new Map(bldRows.map((b) => [b.id, b]));
        res.json({
          rooms: roomRows.map((r) => ({
            ...r,
            building_name: bldMap.get(r.building_id)?.building_name || 'Unknown',
          })),
        });
      } catch (error) {
        console.error('List rooms error:', error);
        res.status(500).json({ error: 'Failed to load rooms.' });
      }
    }
  );

  app.post(
    '/api/admin/rooms',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const { building_id, room_name, type } = req.body as {
          building_id?: number | string;
          room_name?: string;
          type?: RoomType;
        };
        if (!building_id || !room_name || (type !== 'Lab' && type !== 'Regular')) {
          res.status(400).json({ error: 'Building, room name, and room type are required.' });
          return;
        }
        const bId = Number(building_id);
        const bld = await db.select().from(buildings).where(eq(buildings.id, bId)).limit(1);
        if (bld.length === 0) {
          res.status(400).json({ error: 'Selected building does not exist.' });
          return;
        }
        const inserted = await db
          .insert(rooms)
          .values({
            building_id: bId,
            room_name: room_name.trim(),
            type,
          })
          .returning();
        res.status(201).json({ message: 'Room added successfully!', room: inserted[0] });
      } catch (error) {
        console.error('Add room error:', error);
        res.status(500).json({ error: 'Failed to add room.' });
      }
    }
  );

  app.put(
    '/api/admin/rooms/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const { building_id, room_name, type } = req.body as {
          building_id?: number | string;
          room_name?: string;
          type?: RoomType;
        };
        if (!building_id || !room_name || (type !== 'Lab' && type !== 'Regular')) {
          res.status(400).json({ error: 'Building, room name, and room type are required.' });
          return;
        }
        const updated = await db
          .update(rooms)
          .set({
            building_id: Number(building_id),
            room_name: room_name.trim(),
            type,
          })
          .where(eq(rooms.id, id))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Room not found.' });
          return;
        }
        res.json({ message: 'Room updated successfully!', room: updated[0] });
      } catch (error) {
        console.error('Update room error:', error);
        res.status(500).json({ error: 'Failed to update room.' });
      }
    }
  );

  app.delete(
    '/api/admin/rooms/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const scheduled = await db
          .select()
          .from(sectionSchedules)
          .where(eq(sectionSchedules.room_id, id))
          .limit(1);
        if (scheduled.length > 0) {
          res.status(409).json({
            error: 'Cannot delete this room because it is assigned to an existing schedule.',
          });
          return;
        }
        await db.delete(rooms).where(eq(rooms.id, id));
        res.json({ message: 'Room deleted successfully!' });
      } catch (error) {
        console.error('Delete room error:', error);
        res.status(500).json({ error: 'Failed to delete room.' });
      }
    }
  );

  // Academic Dates
  app.get(
    '/api/admin/academic-dates',
    requireAuth,
    requireRoles('admin'),
    async (_req: AuthRequest, res: Response) => {
      try {
        const rows = await db
          .select()
          .from(academicDates)
          .orderBy(asc(academicDates.date_id));
        res.json({
          academic_dates: rows.map((r) => ({ ...r, created_at: formatTs(r.created_at) })),
        });
      } catch (error) {
        console.error('Academic dates error:', error);
        res.status(500).json({ error: 'Failed to load academic dates.' });
      }
    }
  );

  app.post(
    '/api/admin/academic-dates',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const { academic_year, semester, start_date, end_date } = req.body as {
          academic_year?: string;
          semester?: string;
          start_date?: string;
          end_date?: string;
        };
        if (!academic_year || !semester || !start_date || !end_date) {
          res.status(400).json({ error: 'All academic date fields are required.' });
          return;
        }
        if (new Date(start_date) >= new Date(end_date)) {
          res.status(400).json({ error: 'Start date must be before end date!' });
          return;
        }
        const inserted = await db
          .insert(academicDates)
          .values({
            academic_year: academic_year.trim(),
            semester: semester.trim(),
            start_date,
            end_date,
          })
          .returning();
        res.status(201).json({
          message: 'Academic dates set successfully!',
          academic_date: {
            ...inserted[0],
            created_at: formatTs(inserted[0].created_at),
          },
        });
      } catch (error) {
        console.error('Create academic date error:', error);
        res.status(500).json({ error: 'Failed to create academic date.' });
      }
    }
  );

  app.put(
    '/api/admin/academic-dates/:date_id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dateId = Number(req.params.date_id);
        const { academic_year, semester, start_date, end_date } = req.body as {
          academic_year?: string;
          semester?: string;
          start_date?: string;
          end_date?: string;
        };
        if (!academic_year || !semester || !start_date || !end_date) {
          res.status(400).json({ error: 'All academic date fields are required.' });
          return;
        }
        if (new Date(start_date) >= new Date(end_date)) {
          res.status(400).json({ error: 'Start date must be before end date!' });
          return;
        }
        const updated = await db
          .update(academicDates)
          .set({
            academic_year: academic_year.trim(),
            semester: semester.trim(),
            start_date,
            end_date,
          })
          .where(eq(academicDates.date_id, dateId))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Academic date record not found.' });
          return;
        }
        res.json({
          message: 'Academic dates updated successfully!',
          academic_date: {
            ...updated[0],
            created_at: formatTs(updated[0].created_at),
          },
        });
      } catch (error) {
        console.error('Update academic date error:', error);
        res.status(500).json({ error: 'Failed to update academic date.' });
      }
    }
  );

  app.delete(
    '/api/admin/academic-dates/:date_id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dateId = Number(req.params.date_id);
        await db.delete(academicDates).where(eq(academicDates.date_id, dateId));
        res.json({ message: 'Academic date deleted successfully!' });
      } catch (error) {
        console.error('Delete academic date error:', error);
        res.status(500).json({ error: 'Failed to delete academic date.' });
      }
    }
  );

  // Users
  app.get(
    '/api/admin/users',
    requireAuth,
    requireRoles('admin'),
    async (_req: AuthRequest, res: Response) => {
      try {
        const [userRows, deptRows] = await Promise.all([
          db
            .select()
            .from(users)
            .where(inArray(users.role, ['admin', 'dept_head']))
            .orderBy(asc(users.user_id)),
          db.select().from(departments),
        ]);
        const deptMap = new Map(deptRows.map((d) => [d.dept_id, d]));
        const mapped = userRows.map((u) => {
          const sanitized = sanitizeUser(mapUserRow(u));
          const dept = u.department_id ? deptMap.get(u.department_id) : undefined;
          return {
            ...sanitized,
            dept_name: dept?.dept_name || u.department || null,
          };
        });
        res.json({ users: mapped, departments: deptRows });
      } catch (error) {
        console.error('Admin users error:', error);
        res.status(500).json({ error: 'Failed to load users.' });
      }
    }
  );

  app.post(
    '/api/admin/users',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const {
          employee_id,
          username,
          email,
          full_name,
          password,
          role,
          department_selection_type,
          department_id,
          new_department_name,
        } = req.body as {
          employee_id?: string;
          username?: string;
          email?: string;
          full_name?: string;
          password?: string;
          role?: UserRole;
          department_selection_type?: 'existing' | 'new';
          department_id?: number | string;
          new_department_name?: string;
        };

        if (!employee_id || !username || !email || !full_name || !password || !role) {
          res.status(400).json({ error: 'All required fields must be provided.' });
          return;
        }
        if (role !== 'dept_head' && role !== 'admin' && role !== 'user') {
          res.status(400).json({ error: 'Invalid role selected.' });
          return;
        }

        let resolvedDeptId: number | null = null;
        let resolvedDeptName: string | null = null;

        if (role === 'dept_head') {
          if (department_selection_type === 'new') {
            const nameTrimmed = (new_department_name || '').trim();
            if (!nameTrimmed) {
              res.status(400).json({ error: 'Please provide a valid department name.' });
              return;
            }
            const allDepts = await db.select().from(departments);
            const existing = allDepts.find(
              (d) => d.dept_name.toLowerCase() === nameTrimmed.toLowerCase()
            );
            if (existing) {
              resolvedDeptId = existing.dept_id;
              resolvedDeptName = existing.dept_name;
            } else {
              const generatedCode = `${nameTrimmed.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toLowerCase() || 'dept'}${Date.now().toString().slice(-3)}`;
              const createdDept = await db
                .insert(departments)
                .values({
                  dept_name: nameTrimmed,
                  dept_code: generatedCode,
                  head_id: null,
                })
                .returning();
              resolvedDeptId = createdDept[0].dept_id;
              resolvedDeptName = createdDept[0].dept_name;
            }
          } else {
            const dId = Number(department_id);
            const deptRows = await db
              .select()
              .from(departments)
              .where(eq(departments.dept_id, dId))
              .limit(1);
            if (deptRows.length === 0) {
              res.status(400).json({
                error: 'Invalid department selected. Please choose a valid department.',
              });
              return;
            }
            resolvedDeptId = deptRows[0].dept_id;
            resolvedDeptName = deptRows[0].dept_name;
          }
        }

        const trimmedEmail = email.trim().toLowerCase();
        const trimmedUsername = username.trim();
        const dupes = await db
          .select()
          .from(users)
          .where(or(eq(users.email, trimmedEmail), eq(users.username, trimmedUsername)));
        if (dupes.some((u) => u.email.toLowerCase() === trimmedEmail)) {
          res.status(409).json({
            error: 'An account with this email already exists. Please use a different email.',
          });
          return;
        }
        if (dupes.some((u) => u.username.toLowerCase() === trimmedUsername.toLowerCase())) {
          res.status(409).json({ error: 'An account with this username already exists.' });
          return;
        }

        const inserted = await db
          .insert(users)
          .values({
            employee_id: employee_id.trim(),
            username: trimmedUsername,
            email: trimmedEmail,
            full_name: full_name.trim(),
            password_hash: bcrypt.hashSync(password, 10),
            role,
            department_id: resolvedDeptId,
            department: resolvedDeptName,
            is_active: 1,
          })
          .returning();

        const createdUser = mapUserRow(inserted[0]);
        if (role === 'dept_head' && resolvedDeptId) {
          const dRows = await db
            .select()
            .from(departments)
            .where(eq(departments.dept_id, resolvedDeptId))
            .limit(1);
          if (dRows.length > 0 && !dRows[0].head_id) {
            await db
              .update(departments)
              .set({ head_id: createdUser.user_id })
              .where(eq(departments.dept_id, resolvedDeptId));
          }
        }

        res.status(201).json({
          message: `${role} account created successfully!`,
          user: sanitizeUser(createdUser),
        });
      } catch (error) {
        console.error('Create user error:', error);
        res.status(500).json({ error: 'Failed to create user account.' });
      }
    }
  );

  app.put(
    '/api/admin/users/:user_id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = Number(req.params.user_id);
        const existingRows = await db
          .select()
          .from(users)
          .where(eq(users.user_id, userId))
          .limit(1);
        if (existingRows.length === 0) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }

        const {
          employee_id,
          username,
          email,
          full_name,
          password,
          role,
          department_selection_type,
          department_id,
          new_department_name,
        } = req.body as {
          employee_id?: string;
          username?: string;
          email?: string;
          full_name?: string;
          password?: string;
          role?: UserRole;
          department_selection_type?: 'existing' | 'new';
          department_id?: number | string;
          new_department_name?: string;
        };

        if (!employee_id || !username || !email || !full_name || !role) {
          res.status(400).json({ error: 'All required fields must be filled.' });
          return;
        }
        if (role !== 'dept_head' && role !== 'admin' && role !== 'user') {
          res.status(400).json({ error: 'Invalid role selected.' });
          return;
        }

        let resolvedDeptId: number | null = null;
        let resolvedDeptName: string | null = null;

        if (role === 'dept_head') {
          if (department_selection_type === 'new') {
            const nameTrimmed = (new_department_name || '').trim();
            if (!nameTrimmed) {
              res.status(400).json({ error: 'Please provide a valid department name.' });
              return;
            }
            const allDepts = await db.select().from(departments);
            const existing = allDepts.find(
              (d) => d.dept_name.toLowerCase() === nameTrimmed.toLowerCase()
            );
            if (existing) {
              resolvedDeptId = existing.dept_id;
              resolvedDeptName = existing.dept_name;
            } else {
              const generatedCode = `${nameTrimmed.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toLowerCase() || 'dept'}${Date.now().toString().slice(-3)}`;
              const createdDept = await db
                .insert(departments)
                .values({
                  dept_name: nameTrimmed,
                  dept_code: generatedCode,
                  head_id: null,
                })
                .returning();
              resolvedDeptId = createdDept[0].dept_id;
              resolvedDeptName = createdDept[0].dept_name;
            }
          } else {
            const dId = Number(department_id);
            const deptRows = await db
              .select()
              .from(departments)
              .where(eq(departments.dept_id, dId))
              .limit(1);
            if (deptRows.length === 0) {
              res.status(400).json({ error: 'Invalid department selected.' });
              return;
            }
            resolvedDeptId = deptRows[0].dept_id;
            resolvedDeptName = deptRows[0].dept_name;
          }
        }

        const trimmedEmail = email.trim().toLowerCase();
        const emailConflict = await db
          .select()
          .from(users)
          .where(and(eq(users.email, trimmedEmail), ne(users.user_id, userId)))
          .limit(1);
        if (emailConflict.length > 0) {
          res.status(409).json({
            error: 'An account with this email already exists. Please use a different email.',
          });
          return;
        }

        const updatePayload: Partial<typeof users.$inferInsert> = {
          employee_id: employee_id.trim(),
          username: username.trim(),
          email: trimmedEmail,
          full_name: full_name.trim(),
          role,
          department_id: resolvedDeptId,
          department: resolvedDeptName,
        };
        if (password && password.trim().length > 0) {
          updatePayload.password_hash = bcrypt.hashSync(password, 10);
        }

        const updated = await db
          .update(users)
          .set(updatePayload)
          .where(eq(users.user_id, userId))
          .returning();

        res.json({
          message: 'User account updated successfully!',
          user: sanitizeUser(mapUserRow(updated[0])),
        });
      } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({ error: 'Failed to update user.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:user_id/toggle-active',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = Number(req.params.user_id);
        const existing = await db
          .select()
          .from(users)
          .where(eq(users.user_id, userId))
          .limit(1);
        if (existing.length === 0) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }
        const nextStatus = existing[0].is_active === 1 ? 0 : 1;
        const updated = await db
          .update(users)
          .set({ is_active: nextStatus })
          .where(eq(users.user_id, userId))
          .returning();
        res.json({
          message: 'User account status updated successfully!',
          user: sanitizeUser(mapUserRow(updated[0])),
        });
      } catch (error) {
        console.error('Toggle user active error:', error);
        res.status(500).json({ error: 'Failed to update account status.' });
      }
    }
  );

  app.delete(
    '/api/admin/users/:user_id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const userId = Number(req.params.user_id);
        const headDept = await db
          .select()
          .from(departments)
          .where(eq(departments.head_id, userId))
          .limit(1);
        if (headDept.length > 0) {
          res.status(409).json({
            error:
              'Cannot delete this user account because they are assigned as a Department Head. Please reassign or remove their Department Head role before deleting.',
          });
          return;
        }
        const deleted = await db
          .delete(users)
          .where(eq(users.user_id, userId))
          .returning();
        if (deleted.length === 0) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }
        await db.insert(userDeletionLogs).values({
          user_id: deleted[0].user_id,
          username: deleted[0].username,
          deleted_by: req.authUser!.user_id,
        });
        res.json({ message: 'User account deleted successfully!' });
      } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({ error: 'Failed to delete user.' });
      }
    }
  );

  // ==================== FEEDBACK MANAGEMENT ====================
  app.get(
    '/api/feedback',
    requireAuth,
    requireRoles('admin', 'dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const roleFilter = (req.query.role as string) || 'all';
        const rows = await db
          .select()
          .from(feedback)
          .orderBy(desc(feedback.submitted_at));
        const filtered = rows
          .filter((f) => {
            if (f.role !== 'Student' && f.role !== 'Instructor') return false;
            if (roleFilter === 'all') return true;
            return f.role.toLowerCase() === roleFilter.toLowerCase();
          })
          .map((f) => ({ ...f, submitted_at: formatTs(f.submitted_at) }));
        res.json({ feedback: filtered });
      } catch (error) {
        console.error('Load feedback error:', error);
        res.status(500).json({ error: 'Failed to load feedback.' });
      }
    }
  );

  app.patch(
    '/api/feedback/:feedback_id/read',
    requireAuth,
    requireRoles('admin', 'dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.feedback_id);
        const updated = await db
          .update(feedback)
          .set({ is_read: 1 })
          .where(eq(feedback.feedback_id, id))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Feedback entry not found.' });
          return;
        }
        res.json({
          message: 'Feedback marked as read!',
          feedback: { ...updated[0], submitted_at: formatTs(updated[0].submitted_at) },
        });
      } catch (error) {
        console.error('Mark feedback read error:', error);
        res.status(500).json({ error: 'Failed to update feedback.' });
      }
    }
  );

  app.delete(
    '/api/feedback/:feedback_id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthRequest, res: Response) => {
      try {
        const id = Number(req.params.feedback_id);
        const deleted = await db
          .delete(feedback)
          .where(eq(feedback.feedback_id, id))
          .returning();
        if (deleted.length === 0) {
          res.status(404).json({ error: 'Feedback entry not found.' });
          return;
        }
        res.json({ message: 'Feedback deleted successfully!' });
      } catch (error) {
        console.error('Delete feedback error:', error);
        res.status(500).json({ error: 'Failed to delete feedback.' });
      }
    }
  );

  // ==================== DEPARTMENT HEAD ROUTES ====================
  app.get(
    '/api/dept/info',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const deptBatches = await db
          .select()
          .from(batches)
          .where(eq(batches.dept_id, dept.dept_id))
          .orderBy(asc(batches.id));
        const batchIds = deptBatches.map((b) => b.id);
        const allSections =
          batchIds.length > 0
            ? await db
                .select()
                .from(sections)
                .where(inArray(sections.batch_id, batchIds))
                .orderBy(asc(sections.id))
            : [];
        const sectionsByBatch: Record<number, typeof allSections> = {};
        for (const b of deptBatches) {
          sectionsByBatch[b.id] = allSections.filter((s) => s.batch_id === b.id);
        }
        res.json({ department: dept, batches: deptBatches, sectionsByBatch });
      } catch (error) {
        console.error('Dept info error:', error);
        res.status(500).json({ error: 'Failed to load department info.' });
      }
    }
  );

  app.post(
    '/api/dept/batches',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const { batch_name, num_sections } = req.body as {
          batch_name?: string;
          num_sections?: number | string;
        };
        const count = Number(num_sections);
        if (!batch_name || !count || count < 1 || count > 26) {
          res
            .status(400)
            .json({ error: 'Batch name and valid number of sections (1-26) are required.' });
          return;
        }
        const insertedBatch = await db
          .insert(batches)
          .values({
            dept_id: dept.dept_id,
            batch_name: batch_name.trim(),
            num_sections: count,
            academic_date_id: 0,
          })
          .returning();
        const batch = insertedBatch[0];
        const secValues = [];
        for (let i = 1; i <= count; i++) {
          secValues.push({
            batch_id: batch.id,
            section_name: `Section ${String.fromCharCode(64 + i)}`,
          });
        }
        const createdSections = await db.insert(sections).values(secValues).returning();
        res.status(201).json({
          message: 'Batch and sections added successfully!',
          batch,
          sections: createdSections,
        });
      } catch (error) {
        console.error('Create batch error:', error);
        res.status(500).json({ error: 'Failed to add batch.' });
      }
    }
  );

  app.put(
    '/api/dept/batches/:id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const id = Number(req.params.id);
        const { batch_name, num_sections } = req.body as {
          batch_name?: string;
          num_sections?: number | string;
        };
        if (!batch_name || !num_sections) {
          res.status(400).json({ error: 'Batch name and number of sections are required.' });
          return;
        }
        const updated = await db
          .update(batches)
          .set({ batch_name: batch_name.trim(), num_sections: Number(num_sections) })
          .where(and(eq(batches.id, id), eq(batches.dept_id, dept.dept_id)))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Batch not found in your department.' });
          return;
        }
        res.json({ message: 'Batch updated successfully!', batch: updated[0] });
      } catch (error) {
        console.error('Update batch error:', error);
        res.status(500).json({ error: 'Failed to update batch.' });
      }
    }
  );

  app.delete(
    '/api/dept/batches/:id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const id = Number(req.params.id);
        const existing = await db
          .select()
          .from(batches)
          .where(and(eq(batches.id, id), eq(batches.dept_id, dept.dept_id)))
          .limit(1);
        if (existing.length === 0) {
          res.status(404).json({ error: 'Batch not found.' });
          return;
        }
        const assignments = await db
          .select()
          .from(batchCourseAssignments)
          .where(eq(batchCourseAssignments.batch_id, id))
          .limit(1);
        if (assignments.length > 0) {
          res.status(409).json({
            error:
              'Cannot delete this batch because it is linked to course assignments. Please remove all associated course assignments before deleting the batch.',
          });
          return;
        }
        const scheduled = await db
          .select()
          .from(sectionSchedules)
          .where(eq(sectionSchedules.batch_id, id))
          .limit(1);
        if (scheduled.length > 0) {
          res.status(409).json({
            error:
              'Cannot delete this batch because it has active schedules. Please remove associated schedules first.',
          });
          return;
        }
        await db.delete(batches).where(eq(batches.id, id));
        res.json({ message: 'Batch deleted successfully!' });
      } catch (error) {
        console.error('Delete batch error:', error);
        res.status(500).json({ error: 'Failed to delete batch.' });
      }
    }
  );

  app.put(
    '/api/dept/batches/:id/sections',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const id = Number(req.params.id);
        const existingBatch = await db
          .select()
          .from(batches)
          .where(and(eq(batches.id, id), eq(batches.dept_id, dept.dept_id)))
          .limit(1);
        if (existingBatch.length === 0) {
          res.status(404).json({ error: 'Batch not found.' });
          return;
        }
        const { section_names } = req.body as { section_names?: string[] };
        const cleaned = (section_names || []).map((n) => n.trim()).filter(Boolean);
        if (cleaned.length === 0) {
          res.status(400).json({ error: 'Please provide at least one non-empty section name.' });
          return;
        }

        const existingSections = await db
          .select()
          .from(sections)
          .where(eq(sections.batch_id, id))
          .orderBy(asc(sections.id));

        if (existingSections.length > cleaned.length) {
          const extraIds = existingSections.slice(cleaned.length).map((s) => s.id);
          const scheduledExtra = await db
            .select()
            .from(sectionSchedules)
            .where(inArray(sectionSchedules.section_id, extraIds))
            .limit(1);
          if (scheduledExtra.length > 0) {
            res.status(409).json({
              error: 'Cannot remove a section that currently has scheduled classes.',
            });
            return;
          }
          await db.delete(sections).where(inArray(sections.id, extraIds));
        }

        const updatedList: Array<typeof sections.$inferSelect> = [];
        for (let i = 0; i < cleaned.length; i++) {
          if (existingSections[i]) {
            const up = await db
              .update(sections)
              .set({ section_name: cleaned[i] })
              .where(eq(sections.id, existingSections[i].id))
              .returning();
            updatedList.push(up[0]);
          } else {
            const ins = await db
              .insert(sections)
              .values({ batch_id: id, section_name: cleaned[i] })
              .returning();
            updatedList.push(ins[0]);
          }
        }
        await db
          .update(batches)
          .set({ num_sections: cleaned.length })
          .where(eq(batches.id, id));
        res.json({ message: 'Sections updated successfully!', sections: updatedList });
      } catch (error) {
        console.error('Update sections error:', error);
        res.status(500).json({ error: 'Failed to update sections.' });
      }
    }
  );

  // Courses & Instructors
  app.get(
    '/api/dept/courses-instructors',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const [deptBatches, allCourses, allInstructors, allAssignments] = await Promise.all([
          db
            .select()
            .from(batches)
            .where(eq(batches.dept_id, dept.dept_id))
            .orderBy(asc(batches.batch_name)),
          db.select().from(courses).orderBy(asc(courses.course_code)),
          db.select().from(instructors).orderBy(asc(instructors.instructor_name)),
          db.select().from(batchCourseAssignments),
        ]);
        const assigned_courses: Record<number, typeof allCourses> = {};
        for (const batch of deptBatches) {
          const cIds = new Set(
            allAssignments.filter((a) => a.batch_id === batch.id).map((a) => a.course_id)
          );
          assigned_courses[batch.id] = allCourses.filter((c) => cIds.has(c.course_id));
        }
        res.json({
          department: dept,
          batches: deptBatches,
          courses: allCourses,
          instructors: allInstructors,
          assigned_courses,
        });
      } catch (error) {
        console.error('Courses & instructors error:', error);
        res.status(500).json({ error: 'Failed to load courses and instructors.' });
      }
    }
  );

  app.post(
    '/api/dept/courses',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const { course_code, course_title, credit_hours, lecture_hours, course_type } =
          req.body as {
            course_code?: string;
            course_title?: string;
            credit_hours?: number | string;
            lecture_hours?: number | string;
            course_type?: CourseType;
          };
        if (!course_code || !course_title || !credit_hours || !lecture_hours || !course_type) {
          res.status(400).json({ error: 'All course fields are required.' });
          return;
        }
        const normalizedCode = course_code.trim().toLowerCase();
        const existing = await db.select().from(courses);
        if (existing.some((c) => c.course_code.trim().toLowerCase() === normalizedCode)) {
          res.status(409).json({ error: 'This course is already stored in the system.' });
          return;
        }
        const inserted = await db
          .insert(courses)
          .values({
            course_code: normalizedCode,
            course_title: course_title.trim(),
            credit_hours: Number(credit_hours),
            lecture_hours: Number(lecture_hours),
            course_type,
          })
          .returning();
        res.status(201).json({ message: 'Course added successfully!', course: inserted[0] });
      } catch (error) {
        console.error('Add course error:', error);
        res.status(500).json({ error: 'Failed to add course.' });
      }
    }
  );

  app.put(
    '/api/dept/courses/:course_id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const courseId = Number(req.params.course_id);
        const { course_code, course_title, credit_hours, lecture_hours, course_type } =
          req.body as {
            course_code?: string;
            course_title?: string;
            credit_hours?: number | string;
            lecture_hours?: number | string;
            course_type?: CourseType;
          };
        if (!course_code || !course_title || !credit_hours || !lecture_hours || !course_type) {
          res.status(400).json({ error: 'All course fields are required.' });
          return;
        }
        const normalizedCode = course_code.trim().toLowerCase();
        const allCourses = await db.select().from(courses);
        if (
          allCourses.some(
            (c) =>
              c.course_id !== courseId &&
              c.course_code.trim().toLowerCase() === normalizedCode
          )
        ) {
          res.status(409).json({ error: 'Another course already uses this code.' });
          return;
        }
        const updated = await db
          .update(courses)
          .set({
            course_code: course_code.trim(),
            course_title: course_title.trim(),
            credit_hours: Number(credit_hours),
            lecture_hours: Number(lecture_hours),
            course_type,
          })
          .where(eq(courses.course_id, courseId))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Course not found.' });
          return;
        }
        res.json({ message: 'Course updated successfully!', course: updated[0] });
      } catch (error) {
        console.error('Update course error:', error);
        res.status(500).json({ error: 'Failed to update course.' });
      }
    }
  );

  app.delete(
    '/api/dept/courses/:course_id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const courseId = Number(req.params.course_id);
        const scheduled = await db
          .select()
          .from(sectionSchedules)
          .where(eq(sectionSchedules.course_id, courseId))
          .limit(1);
        if (scheduled.length > 0) {
          res.status(409).json({
            error: 'Cannot delete this course because it is used in existing class schedules.',
          });
          return;
        }
        await db.delete(courses).where(eq(courses.course_id, courseId));
        res.json({ message: 'Course deleted successfully!' });
      } catch (error) {
        console.error('Delete course error:', error);
        res.status(500).json({ error: 'Failed to delete course.' });
      }
    }
  );

  app.post(
    '/api/dept/batches/:batch_id/courses',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const batchId = Number(req.params.batch_id);
        const courseId = Number(req.body.course_id);
        if (!batchId || !courseId) {
          res.status(400).json({ error: 'Batch and course are required.' });
          return;
        }
        const existing = await db
          .select()
          .from(batchCourseAssignments)
          .where(
            and(
              eq(batchCourseAssignments.batch_id, batchId),
              eq(batchCourseAssignments.course_id, courseId)
            )
          )
          .limit(1);
        if (existing.length === 0) {
          await db
            .insert(batchCourseAssignments)
            .values({ batch_id: batchId, course_id: courseId });
        }
        res.json({ message: 'Course assigned successfully!' });
      } catch (error) {
        console.error('Assign course error:', error);
        res.status(500).json({ error: 'Failed to assign course.' });
      }
    }
  );

  app.delete(
    '/api/dept/batches/:batch_id/courses/:course_id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const batchId = Number(req.params.batch_id);
        const courseId = Number(req.params.course_id);
        await db
          .delete(batchCourseAssignments)
          .where(
            and(
              eq(batchCourseAssignments.batch_id, batchId),
              eq(batchCourseAssignments.course_id, courseId)
            )
          );
        res.json({ message: 'Course unassigned successfully!' });
      } catch (error) {
        console.error('Unassign course error:', error);
        res.status(500).json({ error: 'Failed to unassign course.' });
      }
    }
  );

  app.post(
    '/api/dept/instructors',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        const { instructor_name } = req.body as { instructor_name?: string };
        if (!instructor_name || !instructor_name.trim()) {
          res.status(400).json({ error: 'Instructor name is required.' });
          return;
        }
        const normalized = instructor_name.trim().toLowerCase();
        const existing = await db.select().from(instructors);
        if (existing.some((i) => i.instructor_name.trim().toLowerCase() === normalized)) {
          res.status(409).json({ error: 'This instructor is already stored in the system.' });
          return;
        }
        const inserted = await db
          .insert(instructors)
          .values({
            instructor_name: instructor_name.trim(),
            dept_id: dept?.dept_id ?? null,
          })
          .returning();
        res
          .status(201)
          .json({ message: 'Instructor added successfully!', instructor: inserted[0] });
      } catch (error) {
        console.error('Add instructor error:', error);
        res.status(500).json({ error: 'Failed to add instructor.' });
      }
    }
  );

  app.put(
    '/api/dept/instructors/:instructor_id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const instructorId = Number(req.params.instructor_id);
        const { instructor_name } = req.body as { instructor_name?: string };
        if (!instructor_name || !instructor_name.trim()) {
          res.status(400).json({ error: 'Instructor name is required.' });
          return;
        }
        const updated = await db
          .update(instructors)
          .set({ instructor_name: instructor_name.trim() })
          .where(eq(instructors.instructor_id, instructorId))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Instructor not found.' });
          return;
        }
        res.json({ message: 'Instructor updated successfully!', instructor: updated[0] });
      } catch (error) {
        console.error('Update instructor error:', error);
        res.status(500).json({ error: 'Failed to update instructor.' });
      }
    }
  );

  app.delete(
    '/api/dept/instructors/:instructor_id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const instructorId = Number(req.params.instructor_id);
        const scheduled = await db
          .select()
          .from(sectionSchedules)
          .where(eq(sectionSchedules.instructor_id, instructorId))
          .limit(1);
        if (scheduled.length > 0) {
          res.status(409).json({
            error: 'Cannot delete this instructor because they are assigned to active schedules.',
          });
          return;
        }
        await db.delete(instructors).where(eq(instructors.instructor_id, instructorId));
        res.json({ message: 'Instructor deleted successfully!' });
      } catch (error) {
        console.error('Delete instructor error:', error);
        res.status(500).json({ error: 'Failed to delete instructor.' });
      }
    }
  );

  // Schedule Management
  app.get(
    '/api/dept/schedule-context',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const selectedBatchId = req.query.batch_id ? Number(req.query.batch_id) : null;
        const [deptBatches, allInstructors, allRooms, allBuildings] = await Promise.all([
          db.select().from(batches).where(eq(batches.dept_id, dept.dept_id)),
          db.select().from(instructors).orderBy(asc(instructors.instructor_name)),
          db.select().from(rooms),
          db.select().from(buildings),
        ]);
        const bldMap = new Map(allBuildings.map((b) => [b.id, b]));
        const enrichedRooms = allRooms.map((r) => ({
          ...r,
          building_name: bldMap.get(r.building_id)?.building_name || 'Unknown',
        }));

        let batchSections: Array<typeof sections.$inferSelect> = [];
        let batchCourses: Array<typeof courses.$inferSelect> = [];
        let batchSchedules: EnrichedSchedule[] = [];

        if (selectedBatchId) {
          const [secRows, assignRows, courseRows, schedRows] = await Promise.all([
            db.select().from(sections).where(eq(sections.batch_id, selectedBatchId)),
            db
              .select()
              .from(batchCourseAssignments)
              .where(eq(batchCourseAssignments.batch_id, selectedBatchId)),
            db.select().from(courses),
            db
              .select()
              .from(sectionSchedules)
              .where(eq(sectionSchedules.batch_id, selectedBatchId)),
          ]);
          batchSections = secRows;
          const assignedIds = new Set(assignRows.map((a) => a.course_id));
          batchCourses = courseRows.filter((c) => assignedIds.has(c.course_id));
          batchSchedules = (await enrichSchedules(schedRows)).sort((a, b) => {
            const d = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
            return d !== 0 ? d : toMinutes(a.start_time) - toMinutes(b.start_time);
          });
        }

        res.json({
          department: dept,
          batches: deptBatches,
          sections: batchSections,
          courses: batchCourses,
          instructors: allInstructors,
          rooms: enrichedRooms,
          schedules: batchSchedules,
        });
      } catch (error) {
        console.error('Schedule context error:', error);
        res.status(500).json({ error: 'Failed to load scheduling data.' });
      }
    }
  );

  app.get(
    '/api/dept/availability/rooms',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const day = req.query.day as DayOfWeek | undefined;
        const startTime = req.query.start_time as string | undefined;
        const endTime = req.query.end_time as string | undefined;
        const scheduleId = req.query.schedule_id ? Number(req.query.schedule_id) : null;

        if (!day || !startTime || !endTime) {
          res
            .status(400)
            .json({ error: 'Missing required parameters (day, start_time, end_time).' });
          return;
        }

        const [allRooms, allBuildings, dayScheds, allCourses, allSections] = await Promise.all([
          db.select().from(rooms),
          db.select().from(buildings),
          db.select().from(sectionSchedules).where(eq(sectionSchedules.day, day)),
          db.select().from(courses),
          db.select().from(sections),
        ]);

        const bldMap = new Map(allBuildings.map((b) => [b.id, b]));
        const courseMap = new Map(allCourses.map((c) => [c.course_id, c]));
        const secMap = new Map(allSections.map((s) => [s.id, s]));

        const result: RoomAvailabilityDetail[] = allRooms.map((room) => {
          const daySessions = dayScheds.filter(
            (ss) =>
              ss.room_id === room.id &&
              (!scheduleId || ss.section_schedule_id !== scheduleId)
          );
          const conflicting = daySessions.filter((ss) =>
            timesOverlap(ss.start_time, ss.end_time, startTime, endTime)
          );
          const mapSummary = (ss: typeof sectionSchedules.$inferSelect) => ({
            course_title: courseMap.get(ss.course_id)?.course_title || 'Unknown',
            section_name: secMap.get(ss.section_id)?.section_name || 'Unknown',
            start_time: ss.start_time,
            end_time: ss.end_time,
            schedule_type: ss.schedule_type as ScheduleType,
          });
          const isAvailable = conflicting.length === 0;
          return {
            id: room.id,
            room_name: room.room_name,
            building_name: bldMap.get(room.building_id)?.building_name || 'Unknown',
            type: room.type as RoomType,
            is_available: isAvailable,
            availability_status: isAvailable ? 'Free' : 'Occupied',
            conflicting_sessions: conflicting.map(mapSummary),
            all_sessions: daySessions.map(mapSummary),
          };
        });

        res.json({ rooms: result });
      } catch (error) {
        console.error('Room availability error:', error);
        res.status(500).json({ error: 'Failed to check room availability.' });
      }
    }
  );

  app.get(
    '/api/dept/availability/instructors',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const instructorIdFilter = req.query.instructor_id
          ? Number(req.query.instructor_id)
          : null;
        const day = req.query.day as DayOfWeek | undefined;
        const startTime = req.query.start_time as string | undefined;
        const endTime = req.query.end_time as string | undefined;
        const scheduleId = req.query.schedule_id ? Number(req.query.schedule_id) : null;

        const [targetInstructors, allDepts, allScheds, allCourses] = await Promise.all([
          instructorIdFilter
            ? db
                .select()
                .from(instructors)
                .where(eq(instructors.instructor_id, instructorIdFilter))
            : db.select().from(instructors),
          db.select().from(departments),
          db.select().from(sectionSchedules),
          db.select().from(courses),
        ]);

        const deptMap = new Map(allDepts.map((d) => [d.dept_id, d]));
        const courseMap = new Map(allCourses.map((c) => [c.course_id, c]));

        const result = targetInstructors.map((inst) => {
          const dept = inst.dept_id ? deptMap.get(inst.dept_id) : undefined;
          const instSchedules = allScheds.filter(
            (ss) =>
              ss.instructor_id === inst.instructor_id &&
              (!scheduleId || ss.section_schedule_id !== scheduleId)
          );

          let isAvailable = true;
          const conflictingSessions: Array<{
            start_time: string;
            end_time: string;
            day: DayOfWeek;
            schedule_type: ScheduleType;
          }> = [];

          if (day && startTime && endTime) {
            for (const ss of instSchedules) {
              if (
                ss.day === day &&
                timesOverlap(ss.start_time, ss.end_time, startTime, endTime)
              ) {
                isAvailable = false;
                conflictingSessions.push({
                  start_time: ss.start_time,
                  end_time: ss.end_time,
                  day: ss.day as DayOfWeek,
                  schedule_type: ss.schedule_type as ScheduleType,
                });
              }
            }
          }

          const availability: Record<string, string[] | 'Free all day'> = {};
          for (const d of DAYS) {
            const busy = instSchedules
              .filter((ss) => ss.day === d)
              .map((ss) => `${ss.start_time} to ${ss.end_time}`);
            availability[d] = busy.length > 0 ? busy : 'Free all day';
          }

          const assignedCoursesSet = new Set<string>();
          for (const ss of instSchedules) {
            const c = courseMap.get(ss.course_id);
            if (c) assignedCoursesSet.add(c.course_title);
          }

          return {
            id: inst.instructor_id,
            name: inst.instructor_name,
            department: dept?.dept_name || 'Not specified',
            is_available: isAvailable,
            availability_status:
              day && startTime && endTime
                ? isAvailable
                  ? 'Free'
                  : 'Occupied'
                : 'Check day and time',
            conflicting_sessions: conflictingSessions,
            availability,
            assigned_courses: Array.from(assignedCoursesSet),
          };
        });

        res.json({ instructors: result });
      } catch (error) {
        console.error('Instructor availability error:', error);
        res.status(500).json({ error: 'Failed to check instructor availability.' });
      }
    }
  );

  app.post(
    '/api/dept/schedules',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const {
          batch_id,
          section_id,
          course_id,
          instructor_id,
          room_id,
          day,
          start_time,
          end_time,
          schedule_type,
        } = req.body as {
          batch_id?: number | string;
          section_id?: number | string;
          course_id?: number | string;
          instructor_id?: number | string;
          room_id?: number | string;
          day?: DayOfWeek;
          start_time?: string;
          end_time?: string;
          schedule_type?: ScheduleType;
        };

        if (
          !batch_id ||
          !section_id ||
          !course_id ||
          !instructor_id ||
          !room_id ||
          !day ||
          !start_time ||
          !end_time ||
          !schedule_type
        ) {
          res.status(400).json({ error: 'All schedule fields are required.' });
          return;
        }

        const startNorm = normalizeTime(start_time);
        const endNorm = normalizeTime(end_time);

        const validation = await validateScheduleMutation({
          batchId: Number(batch_id),
          sectionId: Number(section_id),
          courseId: Number(course_id),
          instructorId: Number(instructor_id),
          roomId: Number(room_id),
          day,
          startTime: startNorm,
          endTime: endNorm,
          scheduleType: schedule_type,
        });

        if (validation.error) {
          res.status(400).json({ error: validation.error });
          return;
        }

        const inserted = await db
          .insert(sectionSchedules)
          .values({
            dept_id: dept.dept_id,
            batch_id: Number(batch_id),
            section_id: Number(section_id),
            course_id: Number(course_id),
            instructor_id: Number(instructor_id),
            room_id: Number(room_id),
            day,
            start_time: startNorm,
            end_time: endNorm,
            academic_date_id: 0,
            schedule_type,
          })
          .returning();

        const enriched = await enrichSchedules(inserted);
        res.status(201).json({
          message: 'Schedule added successfully!',
          warning: validation.warning || null,
          schedule: enriched[0],
        });
      } catch (error) {
        console.error('Create schedule error:', error);
        res.status(500).json({ error: 'Failed to add schedule.' });
      }
    }
  );

  app.put(
    '/api/dept/schedules/:schedule_id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const scheduleId = Number(req.params.schedule_id);
        const existingRows = await db
          .select()
          .from(sectionSchedules)
          .where(
            and(
              eq(sectionSchedules.section_schedule_id, scheduleId),
              eq(sectionSchedules.dept_id, dept.dept_id)
            )
          )
          .limit(1);
        if (existingRows.length === 0) {
          res.status(404).json({ error: 'Schedule entry not found in your department.' });
          return;
        }

        const {
          batch_id,
          section_id,
          course_id,
          instructor_id,
          room_id,
          day,
          start_time,
          end_time,
          schedule_type,
        } = req.body as {
          batch_id?: number | string;
          section_id?: number | string;
          course_id?: number | string;
          instructor_id?: number | string;
          room_id?: number | string;
          day?: DayOfWeek;
          start_time?: string;
          end_time?: string;
          schedule_type?: ScheduleType;
        };

        if (
          !batch_id ||
          !section_id ||
          !course_id ||
          !instructor_id ||
          !room_id ||
          !day ||
          !start_time ||
          !end_time ||
          !schedule_type
        ) {
          res.status(400).json({ error: 'All schedule fields are required.' });
          return;
        }

        const startNorm = normalizeTime(start_time);
        const endNorm = normalizeTime(end_time);

        const validation = await validateScheduleMutation({
          scheduleId,
          batchId: Number(batch_id),
          sectionId: Number(section_id),
          courseId: Number(course_id),
          instructorId: Number(instructor_id),
          roomId: Number(room_id),
          day,
          startTime: startNorm,
          endTime: endNorm,
          scheduleType: schedule_type,
        });

        if (validation.error) {
          res.status(400).json({ error: validation.error });
          return;
        }

        const updated = await db
          .update(sectionSchedules)
          .set({
            batch_id: Number(batch_id),
            section_id: Number(section_id),
            course_id: Number(course_id),
            instructor_id: Number(instructor_id),
            room_id: Number(room_id),
            day,
            start_time: startNorm,
            end_time: endNorm,
            schedule_type,
          })
          .where(eq(sectionSchedules.section_schedule_id, scheduleId))
          .returning();

        const enriched = await enrichSchedules(updated);
        res.json({
          message: 'Schedule updated successfully!',
          warning: validation.warning || null,
          schedule: enriched[0],
        });
      } catch (error) {
        console.error('Update schedule error:', error);
        res.status(500).json({ error: 'Failed to update schedule.' });
      }
    }
  );

  app.delete(
    '/api/dept/schedules/:schedule_id',
    requireAuth,
    requireRoles('dept_head'),
    async (req: AuthRequest, res: Response) => {
      try {
        const dept = await resolveUserDepartment(req.authUser!);
        if (!dept) {
          res.status(404).json({ error: 'No department assigned to this Department Head.' });
          return;
        }
        const scheduleId = Number(req.params.schedule_id);
        const deleted = await db
          .delete(sectionSchedules)
          .where(
            and(
              eq(sectionSchedules.section_schedule_id, scheduleId),
              eq(sectionSchedules.dept_id, dept.dept_id)
            )
          )
          .returning();
        if (deleted.length === 0) {
          res.status(404).json({ error: 'Schedule entry not found.' });
          return;
        }
        res.json({ message: `Schedule deleted successfully! (ID: ${scheduleId})` });
      } catch (error) {
        console.error('Delete schedule error:', error);
        res.status(500).json({ error: 'Failed to delete schedule.' });
      }
    }
  );

  // ==================== VITE / STATIC SERVING ====================
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DMU Online Class Scheduling server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
