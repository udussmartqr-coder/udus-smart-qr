'use server';

import { getSupabaseAdmin } from '@/lib/supabase';
import { getSystemFeatureFlags } from '@/lib/featureFlags';
import { checkPinRateLimit, recordPinAttempt } from '@/lib/pinGuard';

export async function fetchClassRepDashboard(repPin: string) {
  const flags = await getSystemFeatureFlags();
  if (!flags.allow_class_rep) {
    return { authorized: false as const, error: 'Class Rep portal is temporarily locked by Admin.' };
  }

  const clean = (repPin || '').trim();
  const limit = await checkPinRateLimit('classrep');
  if (!limit.allowed) return { authorized: false as const, error: `Locked for ${limit.waitMinutes} min.` };

  const supabase = getSupabaseAdmin();
  const { data: rep } = await supabase
    .from('class_reps')
    .select('*, departments(id, code, name, faculty_id)')
    .eq('rep_pin', clean)
    .maybeSingle();

  if (!rep) {
    await recordPinAttempt('classrep', false);
    return { authorized: false as const, error: 'Invalid Class Rep PIN. Contact Admin (07063883341 / 09069189457) for your PIN.' };
  }
  await recordPinAttempt('classrep', true);

  if (!rep.is_approved) {
    return { authorized: false as const, error: 'Your Class Rep account is currently suspended. Contact Admin.' };
  }

  const [{ data: pricing }, { data: students }, { data: submissions }] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).single(),
    supabase
      .from('students')
      .select('id, admission_number, full_name, passport_url, payment_status, print_status, is_returning, reference_code')
      .eq('department_id', rep.department_id)
      .eq('level', rep.level)
      .order('admission_number'),
    supabase
      .from('pending_rep_submissions')
      .select('*')
      .eq('rep_id', rep.id)
      .order('created_at', { ascending: false }),
  ]);

  return {
    authorized: true as const,
    rep,
    pricing: pricing || { card_fee_ngn: 1500, renewal_fee_ngn: 1000, class_rep_percentage: 5 },
    students: students || [],
    submissions: submissions || [],
  };
}
export async function saveClassRepBankDetails(repPin: string, bankName: string, accountNumber: string) {
  const dash = await fetchClassRepDashboard(repPin);
  if (!dash.authorized) return { success: false as const, error: dash.error };
  if (!bankName.trim() || !accountNumber.trim()) return { success: false as const, error: 'Enter Bank Name and Account Number.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('class_reps')
    .update({ bank_name: bankName.trim().toUpperCase(), account_number: accountNumber.trim() })
    .eq('id', dash.rep.id);

  return error ? { success: false as const, error: error.message } : { success: true as const };
}

export async function submitRepPaymentBatch(repPin: string, studentIds: string[], bankTransferRef: string) {
  const dash = await fetchClassRepDashboard(repPin);
  if (!dash.authorized) return { success: false as const, error: dash.error };
  if (studentIds.length < 6) return { success: false as const, error: 'Minimum batch size is 6 students (MoU Art. 2.2).' };
  if (!bankTransferRef.trim()) return { success: false as const, error: 'Enter your bank transfer session/reference ID.' };

  const selected = dash.students.filter((s) => studentIds.includes(s.id) && s.payment_status === 'Unpaid');
  if (selected.length < 6) return { success: false as const, error: 'At least 6 selected students must be Unpaid.' };

  const newFee = Number(dash.pricing.card_fee_ngn ?? 1500);
  const renewalFee = Number(dash.pricing.renewal_fee_ngn ?? 1000);
  const repPct = Number(dash.pricing.class_rep_percentage ?? 5);

  const gross = selected.reduce((sum, s) => sum + (s.is_returning ? renewalFee : newFee), 0);
  const repBonus = Math.round((gross * repPct) / 100);

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('pending_rep_submissions').insert({
    rep_id: dash.rep.id, rep_name: dash.rep.full_name, department_id: dash.rep.department_id, level: dash.rep.level,
    student_ids: selected.map((s) => s.id), student_count: selected.length,
    gross_amount_ngn: gross, rep_bonus_ngn: repBonus, net_remitted_ngn: gross,
    bank_transfer_ref: bankTransferRef.trim().toUpperCase(), status: 'Pending',
  });

  if (error) return { success: false as const, error: error.message };
  return { success: true as const, count: selected.length, netRemitted: gross, repBonus };
}
