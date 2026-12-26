'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { resolveAdminActor, recordAuditLog } from './subAdminActions';

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const actor = await resolveAdminActor(pin);
  return actor.authorized;
}

export async function fetchAdminDashboardData(pin: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized) return { authorized: false as const };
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
    { data: subAdmins },
    { data: auditLogs },
    { data: classReps },
    { data: repSubmissions },
    { data: complaints },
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
    actor.isMaster ? supabase.from('sub_admins').select('*').order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    actor.isMaster ? supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(150) : Promise.resolve({ data: [] }),
    (actor.isMaster || actor.permissions.approve) ? supabase.from('class_reps').select('*, departments(code, name)').order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    (actor.isMaster || actor.permissions.approve) ? supabase.from('pending_rep_submissions').select('*, departments(code, name)').order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
    supabase.from('support_complaints').select('*').order('created_at', { ascending: false }).limit(100),
  ]);

  return {
    authorized: true as const,
    actor,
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
    subAdmins: subAdmins || [],
    auditLogs: auditLogs || [],
    classReps: classReps || [],
    repSubmissions: repSubmissions || [],
    complaints: complaints || [],
  };
}
export async function updateSystemPricing(
  pin: string, cardFee: number, renewalFee: number, reissueFee: number,
  sugPct: number, repPct: number, assocId?: string, assocPct?: number
) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can update pricing.' };
  const supabase = getSupabaseAdmin();

  const { error } = await supabase.from('system_pricing').update({
    card_fee_ngn: cardFee, renewal_fee_ngn: renewalFee, reissue_fee_ngn: reissueFee,
    sug_percentage: sugPct, class_rep_percentage: repPct, updated_at: new Date().toISOString(),
  }).eq('id', 1);
  if (error) return { success: false, error: error.message };

  if (assocId && assocPct !== undefined) {
    await supabase.from('associations').update({ percentage: assocPct }).eq('id', assocId);
  }
  await recordAuditLog(actor, 'PRICING_UPDATED', `Set New=₦${cardFee}, Renewal=₦${renewalFee}, Reissue=₦${reissueFee}, SUG=${sugPct}%, Rep=${repPct}%`);
  return { success: true };
}

export async function updateRolePins(pin: string, sugPin: string, examPin: string, assocId?: string, assocPin?: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can update Role PINs.' };
  const supabase = getSupabaseAdmin();

  if (/^\d{6}$/.test(sugPin.trim()) && /^\d{6}$/.test(examPin.trim())) {
    const { error } = await supabase.from('system_pricing').update({ sug_pin: sugPin.trim(), exam_officer_pin: examPin.trim() }).eq('id', 1);
    if (error) return { success: false, error: error.message };
  }
  if (assocId && assocPin && /^\d{6}$/.test(assocPin.trim())) {
    const { error } = await supabase.from('associations').update({ chapter_pin: assocPin.trim() }).eq('id', assocId);
    if (error) return { success: false, error: error.message };
  }
  await recordAuditLog(actor, 'ROLE_PINS_UPDATED', 'Updated SUG, Exam Officer, or Association Chapter PIN');
  return { success: true };
}

export async function startNewAcademicSession(pin: string, nextSessionLabel: string, promoteLevels = false) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can start a new session.' };
  const cleanSession = nextSessionLabel.trim();
  if (!cleanSession) return { success: false, error: 'Enter the new academic session (e.g. 2026/2027).' };

  const supabase = getSupabaseAdmin();
  await supabase.from('system_pricing').update({ active_session: cleanSession }).eq('id', 1);

  if (promoteLevels) {
    for (const lvl of Array.of(400, 300, 200, 100)) {
      await supabase.from('students').update({ level: lvl + 100 }).eq('payment_status', 'Paid').eq('level', lvl);
    }
  }

  const { error } = await supabase.from('students').update({ payment_status: 'Unpaid', is_returning: true }).eq('payment_status', 'Paid');
  if (error) return { success: false, error: error.message };

  await recordAuditLog(actor, 'SESSION_ROLLED_OVER', `Started academic session ${cleanSession}, froze active cards${promoteLevels ? ', and promoted levels (+100L)' : ''}`);
  return { success: true };
}

export async function rotateExecutiveTenurePins(pin: string, nextTenureLabel: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can rotate tenure PINs.' };
  const cleanTenure = nextTenureLabel.trim();
  if (!cleanTenure) return { success: false, error: 'Enter the new executive tenure label.' };

  const supabase = getSupabaseAdmin();
  const newSugPin = String(crypto.randomInt(100000, 999999));
  await supabase.from('system_pricing').update({ sug_pin: newSugPin, active_tenure: cleanTenure }).eq('id', 1);

  const { data: assocs } = await supabase.from('associations').select('id');
  for (const a of assocs || []) {
    await supabase.from('associations').update({ chapter_pin: String(crypto.randomInt(100000, 999999)) }).eq('id', a.id);
  }
  await recordAuditLog(actor, 'TENURE_PINS_ROTATED', `Rotated executive tenure to ${cleanTenure}`);
  return { success: true, newSugPin };
}
export async function approveClassRepBatch(input: {
  pin: string; studentIds: string[]; classRepName: string; facultyId: string; departmentId: string; level: number;
}) {
  const actor = await resolveAdminActor(input.pin);
  if (!actor.authorized || !actor.permissions.approve) return { success: false, error: 'Permission denied: Batch Approval.' };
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
  const sugCut = Math.round((gross * Number(pricing?.sug_percentage ?? 15)) / 100);
  const assocCut = Math.round((gross * totalAssocPct) / 100);
  const repBonus = Math.round((gross * Number(pricing?.class_rep_percentage ?? 5)) / 100);
  const batchCode = `BATCH-${Date.now().toString().slice(-6)}`;

  const { data: batchRecord, error: bErr } = await supabase.from('remittance_batches').insert({
    batch_code: batchCode, class_rep_name: input.classRepName.trim().toUpperCase(),
    faculty_id: input.facultyId, department_id: input.departmentId, level: input.level,
    student_count: (selectedStudents || []).length, unit_fee_ngn: newFee, gross_amount_ngn: gross,
    rep_commission_ngn: assocCut, sug_commission_ngn: sugCut, net_remitted_ngn: gross - sugCut - assocCut - repBonus,
    academic_session: pricing?.active_session || '2025/2026',
  }).select('id').single();

  if (bErr || !batchRecord) return { success: false, error: bErr?.message || 'Batch error' };

  if (newStudents.length > 0) await supabase.from('students').update({ payment_status: 'Paid', print_status: 'Unprinted', remittance_batch_id: batchRecord.id }).in('id', newStudents.map((s) => s.id));
  if (returningStudents.length > 0) await supabase.from('students').update({ payment_status: 'Paid', print_status: 'Handed to Class Rep', remittance_batch_id: batchRecord.id }).in('id', returningStudents.map((s) => s.id));

  await recordAuditLog(actor, 'BATCH_APPROVED', `Approved ${batchCode} (${newStudents.length} new, ${returningStudents.length} renewals) for Rep ${input.classRepName.toUpperCase()}`);
  return { success: true, batchCode, count: (selectedStudents || []).length, newCount: newStudents.length, renewalCount: returningStudents.length };
}

export async function updatePrintStatus(pin: string, studentIds: string[], nextStatus: 'Unprinted' | 'Printed & Bundled' | 'Handed to Class Rep') {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized || !actor.permissions.print) return { success: false, error: 'Permission denied: Print Queue.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('students').update({ print_status: nextStatus }).in('id', studentIds);
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'PRINT_STATUS_UPDATED', `Marked ${studentIds.length} card(s) as ${nextStatus}`);
  return { success: true };
}
export async function reissueLostCard(pin: string, admissionNumber: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized || !actor.permissions.reissue) return { success: false, error: 'Permission denied: Reissue.' };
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
  await recordAuditLog(actor, 'CARD_REISSUED', `Revoked ${student.qr_token} and issued V${nextVersion} for ${cleanAdm}`);
  return { success: true, newToken: newQrToken, version: nextVersion };
}

export async function createPayoutTransfer(pin: string, input: { recipientType: 'SUG' | 'ASSOCIATION'; associationId?: string; recipientLabel: string; amount: number; bankName: string; accountNumber: string; transactionRef: string }) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can log payouts.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('payout_transfers').insert({
    recipient_type: input.recipientType === 'ASSOCIATION' ? 'DEPARTMENT' : 'SUG',
    association_id: input.recipientType === 'ASSOCIATION' ? input.associationId : null,
    recipient_label: input.recipientLabel.trim().toUpperCase(), amount_ngn: input.amount,
    bank_name: input.bankName.trim().toUpperCase(), account_number: input.accountNumber.trim(),
    transaction_ref: input.transactionRef.trim().toUpperCase(), status: 'Pending',
  });
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'PAYOUT_RECORDED', `Logged ₦${input.amount.toLocaleString()} transfer to ${input.recipientLabel} (Ref: ${input.transactionRef})`);
  return { success: true };
}

export async function respondToPayout(payoutId: string, decision: 'Confirmed' | 'Denied', note?: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('payout_transfers').update({ status: decision, dispute_note: note || null, resolved_at: new Date().toISOString() }).eq('id', payoutId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function registerLecturerAccount(pin: string, staffId: string, fullName: string, departmentId: string, personalPin: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can manage Lecturers.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturers').upsert({ staff_id: staffId.trim().toUpperCase(), full_name: fullName.trim().toUpperCase(), department_id: departmentId || null, personal_pin: personalPin.trim(), is_active: true }, { onConflict: 'staff_id' });
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'LECTURER_SAVED', `Saved Lecturer ${staffId.toUpperCase()} (${fullName.toUpperCase()})`);
  return { success: true };
}

export async function deleteLecturerAccount(pin: string, lecturerId: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Unauthorized' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturers').delete().eq('id', lecturerId);
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'LECTURER_REMOVED', `Removed lecturer ID ${lecturerId}`);
  return { success: true };
}

export async function updateStudentRecord(pin: string, studentId: string, updates: { full_name: string; admission_number: string; department_id: string; level: number; payment_status: 'Paid' | 'Unpaid' }) {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized || !actor.permissions.editStudents) return { success: false, error: 'Permission denied: Edit Students.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('students').update({ full_name: updates.full_name.trim().toUpperCase(), admission_number: updates.admission_number.trim().toUpperCase(), department_id: updates.department_id, level: Number(updates.level), payment_status: updates.payment_status }).eq('id', studentId);
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'STUDENT_UPDATED', `Edited student ${updates.admission_number.toUpperCase()} (${updates.payment_status})`);
  return { success: true };
}

export async function deleteStudentRecord(pin: string, studentId: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized || !actor.permissions.editStudents) return { success: false, error: 'Permission denied: Delete Students.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('students').delete().eq('id', studentId);
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'STUDENT_DELETED', `Deleted student record ${studentId}`);
  return { success: true };
}

export async function fetchAllSessionsAdmin(pin: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false as const, error: 'Master Admin only.' };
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
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false, error: 'Master Admin only.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecture_sessions').update({ is_active: false }).eq('id', sessionId);
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'SESSION_FORCE_CLOSED', `Force-closed lecture session ${sessionId}`);
  return { success: true };
}

export async function fetchSessionAttendeesAdmin(pin: string, sessionId: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false as const, attendees: [] };

  const supabase = getSupabaseAdmin();
  const { data: logs } = await supabase
    .from('attendance_logs')
    .select('scanned_at, scanner_role, students(admission_number, full_name, level)')
    .eq('session_id', sessionId)
    .order('scanned_at', { ascending: true });

  return { success: true as const, attendees: logs || [] };
}
