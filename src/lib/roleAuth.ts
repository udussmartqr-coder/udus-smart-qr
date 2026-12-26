'use server';

import { getSupabaseAdmin } from './supabase';
import { safeComparePin, checkPinRateLimit, recordPinAttempt } from './pinGuard';

export async function verifyRolePin(role: 'exam' | 'sug' | 'EXAM_OFFICER' | 'SUG', pin: string): Promise<{ valid: boolean }> {
  const isExam = role === 'exam' || role === 'EXAM_OFFICER';
  const scope = isExam ? 'exam' : 'sug';
  const limit = await checkPinRateLimit(scope);
  if (!limit.allowed) return { valid: false };

  const supabase = getSupabaseAdmin();
  const { data: pricing } = await supabase.from('system_pricing').select('sug_pin, exam_officer_pin').eq('id', 1).single();
  const expected = isExam ? (pricing?.exam_officer_pin || '224678') : (pricing?.sug_pin || '556677');

  const ok = await safeComparePin(pin, expected);
  await recordPinAttempt(scope, ok);
  return { valid: ok };
}

export async function fetchSugAuditData(pin: string) {
  const limit = await checkPinRateLimit('sug');
  if (!limit.allowed) return { authorized: false as const };

  const supabase = getSupabaseAdmin();
  const { data: pricing } = await supabase.from('system_pricing').select('*').eq('id', 1).single();
  const expectedPin = pricing?.sug_pin || '556677';

  if (!(await safeComparePin(pin, expectedPin))) {
    await recordPinAttempt('sug', false);
    return { authorized: false as const };
  }
  await recordPinAttempt('sug', true);

  const [{ data: paidStudents }, { data: payouts }, { data: batches }] = await Promise.all([
    supabase
      .from('students')
      .select('id, is_returning, departments(code, name), faculties(code, name)')
      .eq('payment_status', 'Paid'),
    supabase
      .from('payout_transfers')
      .select('*')
      .eq('recipient_type', 'SUG')
      .order('created_at', { ascending: false }),
    supabase
      .from('remittance_batches')
      .select('*, departments(code, name)')
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

  return {
    authorized: true as const,
    pricing: pricing || { card_fee_ngn: 1500, renewal_fee_ngn: 1000, active_session: '2025/2026' },
    paidStudents: paidStudents || [],
    payouts: payouts || [],
    batches: batches || [],
  };
}

export async function fetchStakeholderDashboardData(role: 'hod' | 'sug' | 'HOD' | 'SUG', pin: string) {
  const supabase = getSupabaseAdmin();
  const [{ data: pricing }, { data: departments }] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).single(),
    supabase.from('departments').select('id, code, name').order('name'),
  ]);

  const sug = await fetchSugAuditData(pin);
  if (!sug.authorized) return { authorized: false as const };
  return {
    authorized: true as const,
    isMaster: true,
    scopedAssocId: null,
    associations: [],
    departments: departments || [],
    pricing: sug.pricing,
    paidStudents: sug.paidStudents,
    payouts: sug.payouts,
  };
}
