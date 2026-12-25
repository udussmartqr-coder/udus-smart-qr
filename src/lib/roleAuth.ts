'use server';

import { getSupabaseAdmin } from '@/lib/supabase';

export async function verifyRolePin(role: 'hod' | 'sug', pin: string): Promise<boolean> {
  const clean = pin.trim();
  const masterPin = process.env.ADMIN_ACCESS_PIN || '224678';
  if (clean === masterPin) return true;

  if (role === 'hod') {
    const hodPin = process.env.HOD_ACCESS_PIN || '334455';
    return clean === hodPin;
  }
  if (role === 'sug') {
    const sugPin = process.env.SUG_ACCESS_PIN || '556677';
    return clean === sugPin;
  }
  return false;
}

export async function fetchStakeholderDashboardData(role: 'hod' | 'sug', pin: string) {
  if (!(await verifyRolePin(role, pin))) {
    return { authorized: false as const };
  }

  const supabase = getSupabaseAdmin();

  const [
    { data: pricing },
    { data: departments },
    { data: students },
    { data: payouts },
  ] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).maybeSingle(),
    supabase.from('departments').select('*, faculties(code, name)').order('name'),
    supabase.from('students').select('id, department_id, level, payment_status, print_status'),
    supabase.from('payout_transfers').select('*, departments(code, name)').order('created_at', { ascending: false }),
  ]);

  return {
    authorized: true as const,
    pricing: pricing || { card_fee_ngn: 1000, reissue_fee_ngn: 1000, sug_percentage: 10, default_dept_percentage: 10 },
    departments: departments || [],
    students: students || [],
    payouts: payouts || [],
  };
}
