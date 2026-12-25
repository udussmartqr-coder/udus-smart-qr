'use server';

import { getSupabaseAdmin } from '@/lib/supabase';

export async function verifyRolePin(role: 'hod' | 'sug' | 'exam', pin: string) {
  const clean = pin.trim();
  const masterPin = process.env.ADMIN_ACCESS_PIN || '224678';
  const supabase = getSupabaseAdmin();

  const { data: pricing } = await supabase
    .from('system_pricing')
    .select('sug_pin, exam_officer_pin')
    .eq('id', 1)
    .maybeSingle();

  if (clean === masterPin) {
    return { valid: true as const, isMaster: true, departmentId: null };
  }

  if (role === 'sug') {
    const valid = clean === (pricing?.sug_pin || '556677');
    return { valid, isMaster: false, departmentId: null };
  }

  if (role === 'exam') {
    const valid = clean === (pricing?.exam_officer_pin || masterPin);
    return { valid, isMaster: false, departmentId: null };
  }

  // role === 'hod': match against individual department chapter_pin
  const { data: matchingDepts } = await supabase
    .from('departments')
    .select('id')
    .eq('chapter_pin', clean);

  if (matchingDepts && matchingDepts.length > 0) {
    return {
      valid: true as const,
      isMaster: matchingDepts.length > 1,
      departmentId: matchingDepts[0].id,
    };
  }

  return { valid: false as const, isMaster: false, departmentId: null };
}

export async function fetchStakeholderDashboardData(role: 'hod' | 'sug', pin: string) {
  const auth = await verifyRolePin(role, pin);
  if (!auth.valid) return { authorized: false as const };

  const supabase = getSupabaseAdmin();
  const [{ data: pricing }, { data: departments }, { data: students }, { data: payouts }] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).maybeSingle(),
    supabase.from('departments').select('*, faculties(code, name)').order('name'),
    supabase.from('students').select('id, department_id, level, payment_status, print_status'),
    supabase.from('payout_transfers').select('*, departments(code, name)').order('created_at', { ascending: false }),
  ]);

  return {
    authorized: true as const,
    isMaster: auth.isMaster,
    scopedDeptId: auth.departmentId,
    pricing: pricing || { card_fee_ngn: 1000, reissue_fee_ngn: 1000, sug_percentage: 10, default_dept_percentage: 10 },
    departments: departments || [],
    students: students || [],
    payouts: payouts || [],
  };
}
