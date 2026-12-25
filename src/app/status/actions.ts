'use server';

import { getSupabaseAdmin } from '@/lib/supabase';

export async function lookupStudentStatus(admissionNumber: string) {
  const cleanAdm = (admissionNumber || '').trim().toUpperCase();
  if (!cleanAdm) return { success: false as const, error: 'Enter your Admission Number.' };

  const supabase = getSupabaseAdmin();
  const { data: student } = await supabase
    .from('students')
    .select('id, admission_number, full_name, level, payment_status, print_status, card_version, is_returning, reference_code, passport_url, departments(code, name)')
    .eq('admission_number', cleanAdm)
    .maybeSingle();

  if (!student) return { success: false as const, error: `No record found for ${cleanAdm}.` };

  const [{ data: myLogs }, { data: allSessions }] = await Promise.all([
    supabase.from('attendance_logs').select('session_id, lecture_sessions(course_code, course_title)').eq('student_id', student.id),
    supabase.from('lecture_sessions').select('id, course_code, course_title'),
  ]);

  const totalByCourse = new Map<string, { title: string; total: number }>();
  (allSessions || []).forEach((s) => {
    const code = s.course_code.toUpperCase();
    const prev = totalByCourse.get(code);
    totalByCourse.set(code, { title: s.course_title || code, total: (prev?.total || 0) + 1 });
  });

  const attendedByCourse = new Map<string, number>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (myLogs || []).forEach((l: any) => {
    const code = l.lecture_sessions?.course_code?.toUpperCase();
    if (code) attendedByCourse.set(code, (attendedByCourse.get(code) || 0) + 1);
  });

  const courses = Array.from(attendedByCourse.entries()).map(([code, attended]) => {
    const meta = totalByCourse.get(code) || { title: code, total: attended };
    const pct = meta.total > 0 ? Math.round((attended / meta.total) * 1000) / 10 : 100;
    return { code, title: meta.title, attended, total: meta.total, pct, cleared: pct >= 75 };
  });

  return { success: true as const, student, courses };
}
