'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSystemFeatureFlags } from '@/lib/featureFlags';
import { safeComparePin, checkPinRateLimit, recordPinAttempt } from '@/lib/pinGuard';

export async function verifyLecturerForScanner(staffId: string, pin: string) {
  const flags = await getSystemFeatureFlags();
  if (!flags.allow_scanner) return { success: false as const, error: 'QR Scanner is currently paused by Admin.' };

  const cleanId = (staffId || '').trim().toUpperCase();
  const limit = await checkPinRateLimit(`scan-lec:${cleanId}`);
  if (!limit.allowed) return { success: false as const, error: `Locked for ${limit.waitMinutes} min.` };

  const supabase = getSupabaseAdmin();
  const { data: lecturer } = await supabase
    .from('lecturers')
    .select('id, staff_id, full_name, personal_pin')
    .eq('staff_id', cleanId)
    .eq('is_active', true)
    .maybeSingle();

  if (!lecturer || !(await safeComparePin(pin, lecturer.personal_pin))) {
    await recordPinAttempt(`scan-lec:${cleanId}`, false);
    return { success: false as const, error: 'Invalid Staff ID or 6-Digit Lecturer PIN.' };
  }
  await recordPinAttempt(`scan-lec:${cleanId}`, true);

  const { data: courses } = await supabase
    .from('lecturer_courses')
    .select('id, course_code, course_title')
    .eq('lecturer_id', lecturer.id)
    .order('course_code');

  return {
    success: true as const,
    lecturer: { id: lecturer.id, staff_id: lecturer.staff_id, full_name: lecturer.full_name },
    courses: courses || [],
  };
}

export async function downloadOfflineRoster() {
  const supabase = getSupabaseAdmin();
  const [{ data: students }, { data: revoked }] = await Promise.all([
    supabase
      .from('students')
      .select('id, admission_number, full_name, qr_token, payment_status, level, departments(code, name)')
      .eq('payment_status', 'Paid'),
    supabase.from('revoked_tokens').select('revoked_qr_token, admission_number'),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const formatted = (students || []).map((s: any) => ({
    id: s.id,
    admission_number: s.admission_number,
    full_name: s.full_name,
    department_code: s.departments?.code || '',
    department_name: s.departments?.name || '',
    level: s.level,
    qr_token: s.qr_token,
    payment_status: s.payment_status,
    is_revoked: false,
  }));

  return { success: true as const, students: formatted, revokedTokens: revoked || [] };
}
export async function createLectureSession(input: {
  staffId: string;
  lecturerPin: string;
  courseCode: string;
  courseTitle: string;
}) {
  const auth = await verifyLecturerForScanner(input.staffId, input.lecturerPin);
  if (!auth.success) return { success: false as const, error: auth.error };

  const code = (input.courseCode || '').trim().toUpperCase();
  const title = (input.courseTitle || '').trim().toUpperCase();
  if (!code || !title) return { success: false as const, error: 'Select or enter a Course Code and Title.' };

  const supabase = getSupabaseAdmin();
  const { data: pricing } = await supabase.from('system_pricing').select('active_session').eq('id', 1).single();
  const assistantCode = String(crypto.randomInt(100000, 999999));

  const { data: session, error } = await supabase.from('lecture_sessions').insert({
    course_code: code,
    course_title: title,
    lecturer_id: auth.lecturer.id,
    lecturer_name: auth.lecturer.full_name,
    session_pin: assistantCode,
    is_active: true,
    academic_session: pricing?.active_session || '2025/2026',
  }).select('*').single();

  if (error || !session) return { success: false as const, error: error?.message || 'Could not start session.' };
  return { success: true as const, session };
}

export async function joinSessionWithPin(assistantCode: string) {
  const flags = await getSystemFeatureFlags();
  if (!flags.allow_scanner) return { success: false as const, error: 'QR Scanner is currently paused by Admin.' };

  const clean = (assistantCode || '').trim();
  const supabase = getSupabaseAdmin();
  const { data: session } = await supabase
    .from('lecture_sessions')
    .select('*')
    .eq('session_pin', clean)
    .eq('is_active', true)
    .maybeSingle();

  if (!session) {
    return { success: false as const, error: 'Invalid or expired 6-Digit Session Assistant Code.' };
  }
  return { success: true as const, session };
}

export async function syncOfflineScans(
  scans: { session_id: string; student_id: string; scanned_at: string; scanner_role: string; scanner_device_id?: string }[]
) {
  if (!scans || scans.length === 0) return { success: true as const, inserted: 0 };
  const supabase = getSupabaseAdmin();

  const { error } = await supabase
    .from('attendance_logs')
    .upsert(scans, { onConflict: 'session_id,student_id', ignoreDuplicates: true });

  if (error) return { success: false as const, error: error.message };
  return { success: true as const, inserted: scans.length };
}
