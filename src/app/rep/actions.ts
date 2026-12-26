'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function registerClassRep(input: {
  fullName: string; phone: string; admissionNumber: string; departmentId: string; level: number;
}) {
  const cleanAdm = (input.admissionNumber || '').trim().toUpperCase();
  if (!cleanAdm || !input.fullName.trim() || !input.phone.trim() || !input.departmentId) {
    return { success: false as const, error: 'All fields are required.' };
  }

  const supabase = getSupabaseAdmin();
  const repPin = String(crypto.randomInt(100000, 999999));

  const { error } = await supabase.from('class_reps').upsert(
    {
      full_name: input.fullName.trim().toUpperCase(),
      phone: input.phone.trim(),
      admission_number: cleanAdm,
      department_id: input.departmentId,
      level: Number(input.level),
      rep_pin: repPin,
      is_approved: false,
    },
    { onConflict: 'admission_number' }
  );

  if (error) return { success: false as const, error: error.message };
  return { success: true as const, repPin };
}

export async function fetchClassRepDashboard(repPin: string) {
  const clean = (repPin || '').trim();
  const supabase = getSupabaseAdmin();

  const { data: rep } = await supabase
    .from('class_reps')
    .select('*, departments(id, code, name, faculty_id)')
    .eq('rep_pin', clean)
    .maybeSingle();

  if (!rep) return { authorized: false as const, error: 'Invalid Class Rep PIN.' };
  if (!rep.is_approved) {
    return { authorized: false as const, error: 'Your Class Rep account is awaiting Admin approval.' };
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
    pricing: pricing || { card_fee_ngn: 1500, renewal_fee_ngn: 1000, class_rep_percentage: 0 },
    students: students || [],
    submissions: submissions || [],
  };
}

export async function submitRepPaymentBatch(repPin: string, studentIds: string[], bankTransferRef: string) {
  const dash = await fetchClassRepDashboard(repPin);
  if (!dash.authorized) return { success: false as const, error: dash.error };
  if (studentIds.length < 6) {
    return { success: false as const, error: 'Minimum batch size is 6 students per submission (MoU Art. 2.2).' };
  }
  if (!bankTransferRef.trim()) return { success: false as const, error: 'Enter your bank transfer session/reference ID.' };

  const selected = dash.students.filter((s) => studentIds.includes(s.id) && s.payment_status === 'Unpaid');
  if (selected.length < 6) {
    return { success: false as const, error: 'At least 6 selected students must currently be Unpaid.' };
  }

  const newFee = Number(dash.pricing.card_fee_ngn ?? 1500);
  const renewalFee = Number(dash.pricing.renewal_fee_ngn ?? 1000);
  const repPct = Number(dash.pricing.class_rep_percentage ?? 0);

  const gross = selected.reduce((sum, s) => sum + (s.is_returning ? renewalFee : newFee), 0);
  const repBonus = Math.round((gross * repPct) / 100);

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('pending_rep_submissions').insert({
    rep_id: dash.rep.id,
    rep_name: dash.rep.full_name,
    department_id: dash.rep.department_id,
    level: dash.rep.level,
    student_ids: selected.map((s) => s.id),
    student_count: selected.length,
    gross_amount_ngn: gross,
    rep_bonus_ngn: repBonus,
    net_remitted_ngn: gross,
    bank_transfer_ref: bankTransferRef.trim().toUpperCase(),
    status: 'Pending',
  });

  if (error) return { success: false as const, error: error.message };
  return { success: true as const, count: selected.length, netRemitted: gross, repBonus };
}
