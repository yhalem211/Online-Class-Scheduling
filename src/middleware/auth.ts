import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import type { User, UserRole } from '../types.ts';

const SESSION_SECRET =
  process.env.SESSION_SECRET || 'dmu-scheduling-session-secret-key';

export interface AuthRequest extends Request {
  authUser?: User;
  firebaseUid?: string;
}

function normalizeRole(rawRole: string | null | undefined): UserRole {
  const normalized = (rawRole || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (
    normalized === 'admin' ||
    normalized === 'administrator' ||
    normalized === 'system_admin' ||
    normalized === 'super_admin' ||
    normalized === 'superadmin'
  ) {
    return 'admin';
  }
  if (normalized === 'dept_head' || normalized === 'department_head' || normalized === 'head') {
    return 'dept_head';
  }
  if (normalized === 'instructor' || normalized === 'student' || normalized === 'user') {
    return normalized;
  }
  return 'user';
}

function mapDbUser(row: typeof users.$inferSelect): User {
  return {
    user_id: row.user_id,
    uid: row.uid,
    username: row.username,
    password_hash: row.password_hash,
    email: row.email,
    full_name: row.full_name,
    role: normalizeRole(row.role),
    department_id: row.department_id,
    department: row.department,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString().slice(0, 19).replace('T', ' ')
        : String(row.created_at),
    is_active: row.is_active,
    employee_id: row.employee_id,
  };
}

export function signSessionToken(userId: number, role: UserRole): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, role, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { userId: number; role: UserRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      userId: number;
      role: UserRole;
      exp: number;
    };
    if (Date.now() > parsed.exp) return null;
    return { userId: parsed.userId, role: parsed.role };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  }
  return result;
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies.dmu_session || null;
}

export async function getOrCreateFirebaseUser(
  uid: string,
  email: string,
  displayName?: string
): Promise<User> {
  try {
    const byUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (byUid.length > 0) {
      return mapDbUser(byUid[0]);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const byEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    if (byEmail.length > 0) {
      const updated = await db
        .update(users)
        .set({ uid })
        .where(eq(users.user_id, byEmail[0].user_id))
        .returning();
      return mapDbUser(updated[0]);
    }

    const baseUsername =
      normalizedEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '') || `user_${uid.slice(0, 6)}`;
    const uniqueSuffix = uid.slice(0, 5);
    const candidateUsername = `${baseUsername}_${uniqueSuffix}`;

    const inserted = await db
      .insert(users)
      .values({
        uid,
        username: candidateUsername,
        password_hash: '__firebase_oauth__',
        email: normalizedEmail,
        full_name: displayName?.trim() || baseUsername,
        role: 'user',
        department_id: null,
        department: null,
        is_active: 1,
        employee_id: `USR-${uid.slice(0, 6).toUpperCase()}`,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: normalizedEmail },
      })
      .returning();

    return mapDbUser(inserted[0]);
  } catch (error) {
    console.error('Failed to sync Firebase user with PostgreSQL:', error);
    throw new Error('Authentication database sync failed. Please try again.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }

  // Try Firebase ID token first (3 JWT segments)
  if (token.split('.').length === 3) {
    try {
      const decodedToken = await adminAuth.verifyIdToken(token);
      const user = await getOrCreateFirebaseUser(
        decodedToken.uid,
        decodedToken.email || `${decodedToken.uid}@firebase.local`,
        decodedToken.name
      );
      if (user.is_active !== 1) {
        res.status(403).json({ error: 'Account is deactivated.' });
        return;
      }
      req.authUser = user;
      req.firebaseUid = decodedToken.uid;
      next();
      return;
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      res.status(401).json({ error: 'Unauthorized: Invalid token' });
      return;
    }
  }

  // Fallback to signed staff session token
  const decoded = verifySessionToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.user_id, decoded.userId))
      .limit(1);
    if (rows.length === 0 || rows[0].is_active !== 1) {
      res.status(401).json({ error: 'Account is inactive or no longer exists.' });
      return;
    }
    req.authUser = mapDbUser(rows[0]);
    req.firebaseUid = rows[0].uid || undefined;
    next();
  } catch (error) {
    console.error('Session lookup failed:', error);
    res.status(500).json({ error: 'Database query failed. Please try again later.' });
  }
};

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Forbidden: You do not have permission for this action.' });
      return;
    }
    next();
  };
}
