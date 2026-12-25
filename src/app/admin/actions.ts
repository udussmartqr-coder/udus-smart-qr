'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const expectedPin = process.env.ADMIN_ACCESS_PIN || '224678';
  return pin.trim() === expectedPin;
}

export async function fetchAdminDashboardData(pin: string) {
  if (!(await verifyAdminPin(pin))) return { authorized: false as const };
  const supabase = getSupabaseAdmin();

  const [
    { data: pricing },
    { data: associations },
    { data: assocDepts },
    { data: faculties },
    { data: departments },
    { data: students },
    { data: batches },
    { data: revokedTokens },
    { data: lecturers },
    { data: payouts },
  ] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).single(),
    supabase.from('associations').select('*').order('code'),
    supabase.from('association_departments').select('*'),
    supabase.from('faculties').select('*').order('name'),
    supabase.from('departments').select('*, faculties(code, name)').order('name'),
    supabase.from('students').select('*, departments(code, name), faculties(code, name)').order('created_at', { ascending: false }),
    supabase.from('remittance_batches').select('*, departments(code, name)').order('created_at', { ascending: false }),
    supabase.from('revoked_tokens').select('*').order('revoked_at', { ascending: false }),
    supabase.from('lecturers').select('*, departments(code, name)').order('created_at', { ascending: false }),
    supabase.from('payout_transfers').select('*').order('created_at', { ascending: false }),
  ]);

  return {
    authorized: true as const,
    pricing: pricing || {
      card_fee_ngn: 1500, renewal_fee_ngn: 1000, reissue_fee_ngn: 1500,
      sug_percentage: 15, class_rep_percentage: 5, sug_pin: '556677',
      exam_officer_pin: '224678', active_session: '2025/2026', active_tenure: '2025/2026 EXCO',
    },
    associations: associations || [],
    assocDepts: assocDepts || [],
    faculties: faculties || [],
    departments: departments || [],
    students: students || [],
    batches: batches || [],
    revokedTokens: revokedTokens || [],
    lecturers: lecturers || [],
    payouts: payouts || [],
  };
}

export async function updateSystemPricing(
  pin: string, cardFee: number, renewalFee: number, reissueFee: number,
  sugPct: number, repPct: number, assocId?: string, assocPct?: number
) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();

  const { error } = await supabase
    .from('system_pricing')
    .update({
      card_fee_ngn: cardFee, renewal_fee_ngn: renewalFee, reissue_fee_ngn: reissueFee,
      sug_percentage: sugPct, class_rep_percentage: repPct, updated_at: new Date().toISOString(),
    })
    .eq('id', 1);
  if (error) return { success: false, error: error.message };

  if (assocId && assocPct !== undefined) {
    await supabase.from('associations').update({ percentage: assocPct }).eq('id', assocId);
  }
  return { success: true };
}

export async function updateRolePins(pin: string, sugPin: string, examPin: string, assocId?: string, assocPin?: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();

  if (/^\d{6}$/.test(sugPin.trim()) && /^\d{6}$/.test(examPin.trim())) {
    const { error } = await supabase.from('system_pricing').update({ sug_pin: sugPin.trim(), exam_officer_pin: examPin.trim() }).eq('id', 1);
    if (error) return { success: false, error: error.message };
  }
  if (assocId && assocPin && /^\d{6}$/.test(assocPin.trim())) {
    const { error } = await supabase.from('associations').update({ chapter_pin: assocPin.trim() }).eq('id', assocId);
    if (error) return { success: false, error: error.message };
  }
  return { success: true };
}
export async function startNewAcademicSession(pin: string, nextSessionLabel: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const cleanSession = nextSessionLabel.trim();
  if (!cleanSession) return { success: false, error: 'Enter the new academic session (e.g. 2026/2027).' };

  const supabase = getSupabaseAdmin();
  await supabase.from('system_pricing').update({ active_session: cleanSession }).eq('id', 1);

  const { error } = await supabase
    .from('students')
    .update({ payment_status: 'Unpaid', is_returning: true })
    .eq('payment_status', 'Paid');

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function rotateExecutiveTenurePins(pin: string, nextTenureLabel: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const cleanTenure = nextTenureLabel.trim();
  if (!cleanTenure) return { success: false, error: 'Enter the new executive tenure label (e.g. 2026/2027 EXCO).' };

  const supabase = getSupabaseAdmin();
  const newSugPin = String(crypto.randomInt(100000, 999999));

  await supabase.from('system_pricing').update({ sug_pin: newSugPin, active_tenure: cleanTenure }).eq('id', 1);

  const { data: assocs } = await supabase.from('associations').select('id');
  for (const a of assocs || []) {
    const randomAssocPin = String(crypto.randomInt(100000, 999999));
    await supabase.from('associations').update({ chapter_pin: randomAssocPin }).eq('id', a.id);
  }
  return { success: true, newSugPin };
}

export async function approveClassRepBatch(input: {
  pin: string; studentIds: string[]; classRepName: string; facultyId: string; departmentId: string; level: number;
}) {
  if (!(await verifyAdminPin(input.pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  if (input.studentIds.length === 0) return { success: false, error: 'Select at least one student.' };
  if (!input.classRepName.trim()) return { success: false, error: 'Class Rep Name is required.' };

  const supabase = getSupabaseAdmin();
  const [{ data: pricing }, { data: links }, { data: selectedStudents }] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).single(),
    supabase.from('association_departments').select('associations(percentage)').eq('department_id', input.departmentId),
    supabase.from('students').select('id, admission_number, passport_url, is_returning').in('id', input.studentIds),
  ]);

  const missing = (selectedStudents || []).filter((s) => !s.passport_url);
  if (missing.length > 0) return { success: false, error: `NO PHOTO = NO PRINT LOCK: ${missing.map((s) => s.admission_number).join(', ')}` };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const totalAssocPct = (links || []).reduce((sum: number, l: any) => sum + Number(l.associations?.percentage || 0), 0);
  const newFee = Number(pricing?.card_fee_ngn ?? 1500);
  const renewalFee = Number(pricing?.renewal_fee_ngn ?? 1000);

  const newStudents = (selectedStudents || []).filter((s) => !s.is_returning);
  const returningStudents = (selectedStudents || []).filter((s) => s.is_returning);

  const gross = newStudents.length * newFee + returningStudents.length * renewalFee;
  const sugCut = Math.round((gross * Number(pricing?.sug_percentage ?? 0)) / 100);
  const assocCut = Math.round((gross * totalAssocPct) / 100);
  const repBonus = Math.round((gross * Number(pricing?.class_rep_percentage ?? 0)) / 100);
  const net = gross - sugCut - assocCut - repBonus;
  const batchCode = `BATCH-${Date.now().toString().slice(-6)}`;

  const { data: batchRecord, error: bErr } = await supabase
    .from('remittance_batches')
    .insert({
      batch_code: batchCode, class_rep_name: input.classRepName.trim().toUpperCase(),
      faculty_id: input.facultyId, department_id: input.departmentId, level: input.level,
      student_count: (selectedStudents || []).length, unit_fee_ngn: newFee, gross_amount_ngn: gross,
      rep_commission_ngn: assocCut, sug_commission_ngn: sugCut, net_remitted_ngn: net,
      academic_session: pricing?.active_session || '2025/2026',
    })
    .select('id').single();

  if (bErr || !batchRecord) return { success: false, error: bErr?.message || 'Batch error' };

  if (newStudents.length > 0) {
    await supabase.from('students').update({ payment_status: 'Paid', print_status: 'Unprinted', remittance_batch_id: batchRecord.id }).in('id', newStudents.map((s) => s.id));
  }
  if (returningStudents.length > 0) {
    await supabase.from('students').update({ payment_status: 'Paid', print_status: 'Handed to Class Rep', remittance_batch_id: batchRecord.id }).in('id', returningStudents.map((s) => s.id));
  }

  return { success: true, batchCode, count: (selectedStudents || []).length, newCount: newStudents.length, renewalCount: returningStudents.length };
}
export async function updatePrintStatus(pin: string, studentIds: string[], nextStatus: 'Unprinted' | 'Printed & Bundled' | 'Handed to Class Rep') {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('students').update({ print_status: nextStatus }).in('id', studentIds);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function reissueLostCard(pin: string, admissionNumber: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const cleanAdm = admissionNumber.trim().toUpperCase();
  const supabase = getSupabaseAdmin();

  const [{ data: pricing }, { data: student }] = await Promise.all([
    supabase.from('system_pricing').select('reissue_fee_ngn').eq('id', 1).single(),
    supabase.from('students').select('*').eq('admission_number', cleanAdm).maybeSingle(),
  ]);

  if (!student) return { success: false, error: `Student ${cleanAdm} not found.` };
  if (!student.passport_url) return { success: false, error: 'NO PHOTO = NO PRINT LOCK.' };

  await supabase.from('revoked_tokens').insert({
    student_id: student.id, admission_number: student.admission_number,
    revoked_qr_token: student.qr_token, replacement_fee_ngn: Number(pricing?.reissue_fee_ngn || 0),
  });

  const nextVersion = (student.card_version || 1) + 1;
  const hmac = crypto.createHmac('sha256', process.env.QR_HMAC_SECRET || 'fallback-secret').update(`${student.admission_number}:V${nextVersion}`).digest('hex').slice(0, 6).toUpperCase();
  const newQrToken = `UDUS-${student.admission_number}-${hmac}`;

  await supabase.from('students').update({ qr_token: newQrToken, card_version: nextVersion, payment_status: 'Paid', print_status: 'Unprinted' }).eq('id', student.id);
  return { success: true, newToken: newQrToken, version: nextVersion };
}

export async function createPayoutTransfer(pin: string, input: { recipientType: 'SUG' | 'ASSOCIATION'; associationId?: string; recipientLabel: string; amount: number; bankName: string; accountNumber: string; transactionRef: string }) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('payout_transfers').insert({
    recipient_type: input.recipientType === 'ASSOCIATION' ? 'DEPARTMENT' : 'SUG',
    association_id: input.recipientType === 'ASSOCIATION' ? input.associationId : null,
    recipient_label: input.recipientLabel.trim().toUpperCase(), amount_ngn: input.amount,
    bank_name: input.bankName.trim().toUpperCase(), account_number: input.accountNumber.trim(),
    transaction_ref: input.transactionRef.trim().toUpperCase(), status: 'Pending',
  });
  return error ? { success: false, error: error.message } : { success: true };
}

export async function respondToPayout(payoutId: string, decision: 'Confirmed' | 'Denied', note?: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('payout_transfers').update({ status: decision, dispute_note: note || null, resolved_at: new Date().toISOString() }).eq('id', payoutId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function registerLecturerAccount(pin: string, staffId: string, fullName: string, departmentId: string, personalPin: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturers').upsert({ staff_id: staffId.trim().toUpperCase(), full_name: fullName.trim().toUpperCase(), department_id: departmentId || null, personal_pin: personalPin.trim(), is_active: true }, { onConflict: 'staff_id' });
  return error ? { success: false, error: error.message } : { success: true };
}

export async function deleteLecturerAccount(pin: string, lecturerId: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturers').delete().eq('id', lecturerId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function updateStudentRecord(pin: string, studentId: string, updates: { full_name: string; admission_number: string; department_id: string; level: number; payment_status: 'Paid' | 'Unpaid' }) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('students').update({ full_name: updates.full_name.trim().toUpperCase(), admission_number: updates.admission_number.trim().toUpperCase(), department_id: updates.department_id, level: Number(updates.level), payment_status: updates.payment_status }).eq('id', studentId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function deleteStudentRecord(pin: string, studentId: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('students').delete().eq('id', studentId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function fetchAllSessionsAdmin(pin: string) {
  if (!(await verifyAdminPin(pin))) return { success: false as const, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { data: sessions, error } = await supabase.from('lecture_sessions').select('id, course_code, course_title, lecturer_name, session_pin, is_active, created_at').order('created_at', { ascending: false }).limit(100);
  if (error) return { success: false as const, error: error.message };

  const ids = (sessions || []).map((s) => s.id);
  const countsMap = new Map<string, number>();
  if (ids.length > 0) {
    const { data: logs } = await supabase.from('attendance_logs').select('session_id').in('session_id', ids);
    (logs || []).forEach((l) => countsMap.set(l.session_id, (countsMap.get(l.session_id) || 0) + 1));
  }
  return { success: true as const, sessions: (sessions || []).map((s) => ({ ...s, attendeeCount: countsMap.get(s.id) || 0 })) };
}

export async function adminForceCloseSession(pin: string, sessionId: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecture_sessions').update({ is_active: false }).eq('id', sessionId);
  return error ? { success: false, error: error.message } : { success: true };
}
export async function updateFlutterwaveSubaccounts(
  pin: string,
  sugSubaccount: string,
  assocId?: string,
  assocSubaccount?: string
) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();

  await supabase
    .from('system_pricing')
    .update({ flw_sug_subaccount: sugSubaccount.trim() || null })
    .eq('id', 1);

  if (assocId) {
    await supabase
      .from('associations')
      .update({ flw_subaccount_id: assocSubaccount?.trim() || null })
      .eq('id', assocId);
  }
  return { success: true };
}
