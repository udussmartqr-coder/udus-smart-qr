'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSystemFeatureFlags } from '@/lib/featureFlags';
import { safeComparePin, checkPinRateLimit, recordPinAttempt } from '@/lib/pinGuard';

export async function authenticateAndLoadLecturer(staffId: string, pin: string) {
  const flags = await getSystemFeatureFlags();
  if (!flags.allow_lecturer) {
    return { authorized: false as const, error: 'Lecturer portal is temporarily locked by Admin.' };
  }

  const cleanId = (staffId || '').trim().toUpperCase();
  const limit = await checkPinRateLimit(`lec:${cleanId}`);
  if (!limit.allowed) {
    return { authorized: false as const, error: `Too many failed attempts. Locked for ${limit.waitMinutes} min.` };
  }

  const supabase = getSupabaseAdmin();
  const { data: lecturer } = await supabase
    .from('lecturers')
    .select('*, departments(code, name)')
    .eq('staff_id', cleanId)
    .eq('is_active', true)
    .maybeSingle();

  if (!lecturer || !(await safeComparePin(pin, lecturer.personal_pin))) {
    await recordPinAttempt(`lec:${cleanId}`, false);
    return { authorized: false as const, error: 'Invalid Staff ID or 6-Digit Lecturer PIN.' };
  }
  await recordPinAttempt(`lec:${cleanId}`, true);

  const [{ data: courses }, { data: sessions }] = await Promise.all([
    supabase.from('lecturer_courses').select('*').eq('lecturer_id', lecturer.id).order('course_code'),
    supabase.from('lecture_sessions').select('*').eq('lecturer_id', lecturer.id).order('created_at', { ascending: true }),
  ]);

  const sessionIds = (sessions || []).map((s) => s.id);
  const countsMap = new Map<string, number>();
  if (sessionIds.length > 0) {
    const { data: logs } = await supabase.from('attendance_logs').select('session_id').in('session_id', sessionIds);
    (logs || []).forEach((l) => countsMap.set(l.session_id, (countsMap.get(l.session_id) || 0) + 1));
  }

  const enrichedSessions = (sessions || []).map((s) => ({
    ...s,
    course_code: s.course_code.trim().toUpperCase(),
    attendeeCount: countsMap.get(s.id) || 0,
  }));

  return { authorized: true as const, lecturer, courses: courses || [], sessions: enrichedSessions };
}

export async function addLecturerCourse(staffId: string, pin: string, courseCode: string, courseTitle: string) {
  const auth = await authenticateAndLoadLecturer(staffId, pin);
  if (!auth.authorized) return { success: false as const, error: auth.error };

  const code = courseCode.trim().toUpperCase();
  const title = courseTitle.trim().toUpperCase();
  if (!code || !title) return { success: false as const, error: 'Course Code and Title are required.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturer_courses').upsert(
    { lecturer_id: auth.lecturer.id, course_code: code, course_title: title },
    { onConflict: 'lecturer_id,course_code' }
  );
  return error ? { success: false as const, error: error.message } : { success: true as const };
}
export async function deleteLecturerCourse(staffId: string, pin: string, courseId: string) {
  const auth = await authenticateAndLoadLecturer(staffId, pin);
  if (!auth.authorized) return { success: false as const, error: auth.error };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturer_courses').delete().eq('id', courseId).eq('lecturer_id', auth.lecturer.id);
  return error ? { success: false as const, error: error.message } : { success: true as const };
}

export async function startRegisteredCourseSession(staffId: string, pin: string, courseCode: string, courseTitle: string) {
  const auth = await authenticateAndLoadLecturer(staffId, pin);
  if (!auth.authorized) return { success: false as const, error: auth.error };

  const supabase = getSupabaseAdmin();
  const { data: pricing } = await supabase.from('system_pricing').select('active_session').eq('id', 1).single();
  const assistantCode = String(crypto.randomInt(100000, 999999));

  const { data: session, error } = await supabase.from('lecture_sessions').insert({
    course_code: courseCode.trim().toUpperCase(),
    course_title: courseTitle.trim().toUpperCase(),
    lecturer_id: auth.lecturer.id,
    lecturer_name: auth.lecturer.full_name,
    session_pin: assistantCode,
    is_active: true,
    academic_session: pricing?.active_session || '2025/2026',
  }).select('*').single();

  if (error || !session) return { success: false as const, error: error?.message || 'Could not start session.' };
  return { success: true as const, session };
}

export async function closeMyLectureSession(staffId: string, pin: string, sessionId: string) {
  const auth = await authenticateAndLoadLecturer(staffId, pin);
  if (!auth.authorized) return { success: false as const, error: auth.error };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('lecture_sessions')
    .update({ is_active: false })
    .eq('id', sessionId)
    .eq('lecturer_id', auth.lecturer.id);
  return error ? { success: false as const, error: error.message } : { success: true as const };
}

export async function fetchSessionAttendees(staffId: string, pin: string, sessionId: string) {
  const auth = await authenticateAndLoadLecturer(staffId, pin);
  if (!auth.authorized) return { success: false as const, attendees: [] };

  const supabase = getSupabaseAdmin();
  const { data: logs } = await supabase
    .from('attendance_logs')
    .select('scanned_at, scanner_role, students(admission_number, full_name, level)')
    .eq('session_id', sessionId)
    .order('scanned_at', { ascending: true });

  return { success: true as const, attendees: logs || [] };
}
export async function buildCourseMatrixRegister(staffId: string, pin: string, courseCode: string) {
  const auth = await authenticateAndLoadLecturer(staffId, pin);
  if (!auth.authorized) return { success: false as const, error: auth.error };

  const cleanCode = courseCode.trim().toUpperCase();
  const courseSessions = auth.sessions.filter((s) => s.course_code === cleanCode);
  if (courseSessions.length === 0) return { success: false as const, error: 'No sessions recorded for this course yet.' };

  const supabase = getSupabaseAdmin();
  const sessionIds = courseSessions.map((s) => s.id);

  const { data: logs } = await supabase
    .from('attendance_logs')
    .select('session_id, student_id, students(id, admission_number, full_name)')
    .in('session_id', sessionIds);

  const studentMap = new Map<string, { admissionNumber: string; fullName: string; presentSessions: Set<string> }>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (logs || []).forEach((row: any) => {
    const st = row.students;
    if (!st) return;
    if (!studentMap.has(st.id)) {
      studentMap.set(st.id, { admissionNumber: st.admission_number, fullName: st.full_name, presentSessions: new Set<string>() });
    }
    studentMap.get(st.id)!.presentSessions.add(row.session_id);
  });

  const dateHeaders = courseSessions.map((s, idx) => {
    const d = new Date(s.created_at).toLocaleDateString('en-GB');
    const sameDayCount = courseSessions.slice(0, idx).filter((prev) => new Date(prev.created_at).toLocaleDateString('en-GB') === d).length;
    return sameDayCount > 0 ? `${d} (#${sameDayCount + 1})` : d;
  });

  const sortedStudents = Array.from(studentMap.values()).sort((a, b) => a.admissionNumber.localeCompare(b.admissionNumber));

  const rows = sortedStudents.map((st, idx) => {
    const record: Record<string, string | number> = {
      'S/N': idx + 1,
      'Admission Number': st.admissionNumber,
      'Full Name': st.fullName,
    };
    let attended = 0;
    courseSessions.forEach((sess, sIdx) => {
      const isPresent = st.presentSessions.has(sess.id);
      if (isPresent) attended += 1;
      record[dateHeaders[sIdx]] = isPresent ? 'Present' : 'Absent';
    });
    const pct = Math.round((attended / courseSessions.length) * 1000) / 10;
    record['Classes Attended'] = attended;
    record['Total Classes'] = courseSessions.length;
    record['Attendance %'] = `${pct}%`;
    record['75% Status'] = pct >= 75 ? 'CLEARED' : 'DEFICIENT';
    return record;
  });

  return { success: true as const, rows, totalClasses: courseSessions.length };
}
