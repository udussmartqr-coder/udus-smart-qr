'use server';

import { getSupabaseAdmin } from '@/lib/supabase';

export async function searchLecturerSessions(query: string) {
  const clean = query.trim().toUpperCase();
  const supabase = getSupabaseAdmin();

  let req = supabase
    .from('lecture_sessions')
    .select('id, course_code, course_title, lecturer_name, session_pin, session_date, is_active, created_at')
    .order('created_at', { ascending: false })
    .limit(40);

  if (clean) {
    req = req.or(`course_code.ilike.%${clean}%,lecturer_name.ilike.%${clean}%`);
  }

  const { data: sessions, error } = await req;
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

export async function closeLectureSession(sessionId: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('lecture_sessions')
    .update({ is_active: false })
    .eq('id', sessionId);

  if (error) return { success: false as const, error: error.message };
  return { success: true as const };
}
