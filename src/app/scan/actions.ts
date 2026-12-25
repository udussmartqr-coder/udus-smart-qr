'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function downloadOfflineRoster() {
  const supabase = getSupabaseAdmin();

  const [{ data: students, error: sErr }, { data: revoked, error: rErr }] = await Promise.all([
    supabase
      .from('students')
      .select('id, admission_number, full_name, level, qr_token, payment_status, is_revoked, departments(code, name)')
      .eq('payment_status', 'Paid'),
    supabase.from('revoked_tokens').select('revoked_qr_token, admission_number'),
  ]);

  if (sErr || rErr) {
    return { success: false as const, error: sErr?.message || rErr?.message || 'Roster fetch failed' };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const formattedStudents = (students || []).map((s: any) => ({
    id: s.id,
    admission_number: s.admission_number,
    full_name: s.full_name,
    department_code: s.departments?.code || 'UDUS',
    department_name: s.departments?.name || 'General',
    level: s.level,
    qr_token: s.qr_token,
    payment_status: s.payment_status,
    is_revoked: Boolean(s.is_revoked),
  }));

  return {
    success: true as const,
    students: formattedStudents,
    revokedTokens: revoked || [],
  };
}

export async function createLectureSession(input: {
  courseCode: string;
  courseTitle: string;
  staffId: string;
  personalPin: string;
}) {
  const courseCode = input.courseCode.trim().toUpperCase().replace(/\s+/g, '');
  const courseTitle = input.courseTitle.trim() || courseCode;
  const staffId = input.staffId.trim().toUpperCase();
  const personalPin = input.personalPin.trim();

  if (!courseCode || !staffId || !personalPin) {
    return { success: false as const, error: 'Course Code, Staff ID, and Personal PIN are required.' };
  }

  const supabase = getSupabaseAdmin();

  const { data: lecturer } = await supabase
    .from('lecturers')
    .select('id, full_name, is_active')
    .eq('staff_id', staffId)
    .eq('personal_pin', personalPin)
    .eq('is_active', true)
    .maybeSingle();

  if (!lecturer) {
    return { success: false as const, error: 'Invalid Lecturer Staff ID or Personal PIN.' };
  }

  const sessionPin = String(crypto.randomInt(100000, 999999));

  const { data, error } = await supabase
    .from('lecture_sessions')
    .insert({
      course_code: courseCode,
      course_title: courseTitle,
      lecturer_id: lecturer.id,
      lecturer_name: lecturer.full_name,
      session_pin: sessionPin,
      is_active: true,
    })
    .select('id, course_code, course_title, lecturer_name, session_pin, session_date')
    .single();

  if (error || !data) {
    return { success: false as const, error: error?.message || 'Could not start session.' };
  }

  return { success: true as const, session: data };
}

export async function joinSessionWithPin(pin: string) {
  const cleanPin = pin.trim();
  if (!/^\d{6}$/.test(cleanPin)) {
    return { success: false as const, error: 'Enter a valid 6-digit Session PIN.' };
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('lecture_sessions')
    .select('id, course_code, course_title, lecturer_name, session_pin, session_date, is_active')
    .eq('session_pin', cleanPin)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !data) {
    return { success: false as const, error: 'Invalid or closed Session PIN.' };
  }

  return { success: true as const, session: data };
}

export async function syncOfflineScans(
  logs: {
    session_id: string;
    student_id: string;
    scanned_at: string;
    scanner_device_id: string;
    scanner_role: string;
  }[]
) {
  if (logs.length === 0) return { success: true as const, syncedCount: 0 };

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc('bulk_sync_attendance', {
    p_logs: logs,
  });

  if (error) {
    return { success: false as const, error: error.message };
  }

  return { success: true as const, syncedCount: Number(data || 0) };
}
