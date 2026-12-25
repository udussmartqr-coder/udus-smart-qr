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
    return { valid: true as const, isMaster: true, associationId: null };
  }

  if (role === 'sug') {
    return { valid: clean === (pricing?.sug_pin || '556677'), isMaster: false, associationId: null };
  }

  if (role === 'exam') {
    return { valid: clean === (pricing?.exam_officer_pin || masterPin), isMaster: false, associationId: null };
  }

  const { data: matchingAssocs } = await supabase
    .from('associations')
    .select('id')
    .eq('chapter_pin', clean);

  if (matchingAssocs && matchingAssocs.length > 0) {
    return {
      valid: true as const,
      isMaster: matchingAssocs.length > 1,
      associationId: matchingAssocs[0].id,
    };
  }

  return { valid: false as const, isMaster: false, associationId: null };
}

export async function fetchStakeholderDashboardData(role: 'hod' | 'sug', pin: string) {
  const auth = await verifyRolePin(role, pin);
  if (!auth.valid) return { authorized: false as const };

  const supabase = getSupabaseAdmin();
  const [
    { data: pricing },
    { data: associations },
    { data: assocDepts },
    { data: departments },
    { data: students },
    { data: payouts },
  ] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).maybeSingle(),
    supabase.from('associations').select('*').order('code'),
    supabase.from('association_departments').select('*'),
    supabase.from('departments').select('*, faculties(code, name)').order('name'),
    supabase.from('students').select('id, department_id, level, payment_status, print_status'),
    supabase.from('payout_transfers').select('*').order('created_at', { ascending: false }),
  ]);

  return {
    authorized: true as const,
    isMaster: auth.isMaster,
    scopedAssocId: auth.associationId,
    pricing: pricing || { card_fee_ngn: 1000, reissue_fee_ngn: 1000, sug_percentage: 10 },
    associations: associations || [],
    assocDepts: assocDepts || [],
    departments: departments || [],
    students: students || [],
    payouts: payouts || [],
  };
}
