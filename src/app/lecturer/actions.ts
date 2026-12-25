'use server';

import { getSupabaseAdmin } from '@/lib/supabase';

export async function authenticateLecturer(staffId: string, personalPin: string) {
  const cleanId = staffId.trim().toUpperCase();
  const cleanPin = personalPin.trim();
  const supabase = getSupabaseAdmin();

  const { data: lecturer, error } = await supabase
    .from('lecturers')
    .select('id, staff_id, full_name, is_active, departments(code, name)')
    .eq('staff_id', cleanId)
    .eq('personal_pin', cleanPin)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !lecturer) {
    return { success: false as const, error: 'Invalid Staff ID or Personal PIN.' };
  }

  return { success: true as const, lecturer };
}

export async function fetchMyLecturerSessions(lecturerId: string, staffId: string, personalPin: string) {
  const auth = await authenticateLecturer(staffId, personalPin);
  if (!auth.success || auth.lecturer.id !== lecturerId) {
    return { success: false as const, error: 'Unauthorized' };
  }

  const supabase = getSupabaseAdmin();
  const { data: sessions, error } = await supabase
    .from('lecture_sessions')
    .select('id, course_code, course_title, lecturer_name, session_pin, session_date, is_active, created_at')
    .eq('lecturer_id', lecturerId)
    .order('created_at', { ascending: false });

  if (error) return { success: false as const, error: error.message };

  const sessionIds = (sessions || []).map((s) => s.id);
  const countsMap = new Map<string, number>();

  if (sessionIds.length > 0) {
    const { data: logs } = await supabase
      .from('attendance_logs')
      .select('session_id')
      .in('session_id', sessionIds);

    (logs || []).forEach((l) => {
      countsMap.set(l.session_id, (countsMap.get(l.session_id) || 0) + 1);
    });
  }

  return {
    success: true as const,
    sessions: (sessions || []).map((s) => ({
      ...s,
      attendeeCount: countsMap.get(s.id) || 0,
    })),
  };
}

export async function fetchSessionAttendees(sessionId: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('id, scanned_at, scanner_role, students(admission_number, full_name, level, departments(code))')
    .eq('session_id', sessionId)
    .order('scanned_at', { ascending: true });

  if (error) return { success: false as const, error: error.message };
  return { success: true as const, attendees: data || [] };
}

export async function closeMyLectureSession(sessionId: string, lecturerId: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('lecture_sessions')
    .update({ is_active: false })
    .eq('id', sessionId)
    .eq('lecturer_id', lecturerId);

  if (error) return { success: false as const, error: error.message };
  return { success: true as const };
}
