'use server';

import { getSupabaseAdmin } from '@/lib/supabase';
import { verifyRolePin } from '@/lib/roleAuth';

export async function fetchClearanceCourses(pin: string) {
  const auth = await verifyRolePin('exam', pin);
  if (!auth.valid) return { authorized: false as const };

  const supabase = getSupabaseAdmin();
  const [{ data: sessions }, { data: departments }] = await Promise.all([
    supabase.from('lecture_sessions').select('id, course_code, course_title, lecturer_name, session_date'),
    supabase.from('departments').select('id, code, name').order('name'),
  ]);

  const courseMap = new Map<string, { course_code: string; course_title: string; sessionCount: number }>();
  (sessions || []).forEach((s) => {
    const code = s.course_code.toUpperCase();
    const prev = courseMap.get(code);
    courseMap.set(code, {
      course_code: code,
      course_title: s.course_title || code,
      sessionCount: (prev?.sessionCount || 0) + 1,
    });
  });

  return {
    authorized: true as const,
    courses: Array.from(courseMap.values()).sort((a, b) => a.course_code.localeCompare(b.course_code)),
    departments: departments || [],
  };
}

export async function computeCourseEligibility(pin: string, courseCode: string, homeDeptId: string) {
  const auth = await verifyRolePin('exam', pin);
  if (!auth.valid) return { success: false as const, error: 'Unauthorized PIN' };

  const cleanCode = courseCode.trim().toUpperCase();
  const supabase = getSupabaseAdmin();

  const { data: sessions } = await supabase
    .from('lecture_sessions')
    .select('id')
    .eq('course_code', cleanCode);

  const sessionIds = (sessions || []).map((s) => s.id);
  const totalSessions = sessionIds.length;
  if (totalSessions === 0) {
    return { success: false as const, error: `No sessions recorded for ${cleanCode}` };
  }

  const { data: logs } = await supabase
    .from('attendance_logs')
    .select('student_id, students(id, admission_number, full_name, level, department_id, departments(code, name))')
    .in('session_id', sessionIds);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const studentCounts = new Map<string, any>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (logs || []).forEach((row: any) => {
    const st = row.students;
    if (!st) return;
    const existing = studentCounts.get(st.id);
    studentCounts.set(st.id, {
      admission_number: st.admission_number,
      full_name: st.full_name,
      department_code: st.departments?.code || 'UDUS',
      department_name: st.departments?.name || 'General',
      level: st.level,
      is_carryover: homeDeptId ? st.department_id !== homeDeptId : false,
      attended: (existing?.attended || 0) + 1,
    });
  });

  const rows = Array.from(studentCounts.values())
    .map((r) => {
      const percentage = Math.round((r.attended / totalSessions) * 1000) / 10;
      return {
        ...r,
        total_sessions: totalSessions,
        percentage,
        status: percentage >= 75 ? 'CLEARED (>=75%)' : 'NOT CLEARED (<75%)',
      };
    })
    .sort((a, b) => a.admission_number.localeCompare(b.admission_number));

  return { success: true as const, totalSessions, rows };
}
