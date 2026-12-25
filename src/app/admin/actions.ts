'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const expectedPin = process.env.ADMIN_ACCESS_PIN || '224678';
  return pin.trim() === expectedPin;
}

export async function fetchAdminDashboardData(pin: string) {
  if (!(await verifyAdminPin(pin))) {
    return { authorized: false as const };
  }

  const supabase = getSupabaseAdmin();

  const [
    { data: faculties },
    { data: departments },
    { data: students },
    { data: batches },
    { data: revokedTokens },
    { data: lecturers },
  ] = await Promise.all([
    supabase.from('faculties').select('*').order('name'),
    supabase.from('departments').select('*').order('name'),
    supabase
      .from('students')
      .select('*, departments(code, name), faculties(code, name)')
      .order('created_at', { ascending: false }),
    supabase
      .from('remittance_batches')
      .select('*, departments(code, name)')
      .order('created_at', { ascending: false }),
    supabase
      .from('revoked_tokens')
      .select('*')
      .order('revoked_at', { ascending: false }),
    supabase
      .from('lecturers')
      .select('*, departments(code, name)')
      .order('created_at', { ascending: false }),
  ]);

  return {
    authorized: true as const,
    faculties: faculties || [],
    departments: departments || [],
    students: students || [],
    batches: batches || [],
    revokedTokens: revokedTokens || [],
    lecturers: lecturers || [],
  };
}

export interface ApproveBatchInput {
  pin: string;
  studentIds: string[];
  classRepName: string;
  classRepPhone: string;
  facultyId: string;
  departmentId: string;
  level: number;
  unitFee: number;
  repCommissionPerCard: number;
  sugCommissionPerCard: number;
}

export async function approveClassRepBatch(input: ApproveBatchInput) {
  if (!(await verifyAdminPin(input.pin))) {
    return { success: false, error: 'Unauthorized Admin PIN.' };
  }

  if (input.studentIds.length === 0) {
    return { success: false, error: 'Select at least one student to approve.' };
  }

  if (!input.classRepName.trim()) {
    return { success: false, error: 'Class Rep Name is required for the audit ledger.' };
  }

  const supabase = getSupabaseAdmin();

  const { data: selectedStudents, error: fetchErr } = await supabase
    .from('students')
    .select('id, admission_number, full_name, passport_url, payment_status, department_id, level')
    .in('id', input.studentIds);

  if (fetchErr || !selectedStudents) {
    return { success: false, error: 'Failed to verify selected students.' };
  }

  const missingPhoto = selectedStudents.filter(
    (s) => !s.passport_url || s.passport_url.trim().length === 0
  );
  if (missingPhoto.length > 0) {
    return {
      success: false,
      error: `NO PHOTO = NO PRINT LOCK: ${missingPhoto.map((s) => s.admission_number).join(', ')} has no passport photo.`,
    };
  }

  const count = selectedStudents.length;
  const grossAmount = count * input.unitFee;
  const repCommission = count * input.repCommissionPerCard;
  const sugCommission = count * input.sugCommissionPerCard;
  const netRemitted = grossAmount - repCommission - sugCommission;

  const batchCode = `BATCH-${Date.now().toString().slice(-6)}`;

  const { data: batchRecord, error: batchErr } = await supabase
    .from('remittance_batches')
    .insert({
      batch_code: batchCode,
      class_rep_name: input.classRepName.trim().toUpperCase(),
      class_rep_phone: input.classRepPhone.trim(),
      faculty_id: input.facultyId,
      department_id: input.departmentId,
      level: input.level,
      student_count: count,
      unit_fee_ngn: input.unitFee,
      gross_amount_ngn: grossAmount,
      rep_commission_ngn: repCommission,
      sug_commission_ngn: sugCommission,
      net_remitted_ngn: netRemitted,
    })
    .select('id')
    .single();

  if (batchErr || !batchRecord) {
    return { success: false, error: `Ledger error: ${batchErr?.message}` };
  }

  const { error: updateErr } = await supabase
    .from('students')
    .update({
      payment_status: 'Paid',
      print_status: 'Unprinted',
      remittance_batch_id: batchRecord.id,
    })
    .in('id', input.studentIds);

  if (updateErr) {
    return { success: false, error: `Failed to update students: ${updateErr.message}` };
  }

  return { success: true, batchCode, count };
}
export async function updatePrintStatus(
  pin: string,
  studentIds: string[],
  nextStatus: 'Unprinted' | 'Printed & Bundled' | 'Handed to Class Rep'
) {
  if (!(await verifyAdminPin(pin))) {
    return { success: false, error: 'Unauthorized Admin PIN.' };
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('students')
    .update({ print_status: nextStatus })
    .in('id', studentIds);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

export async function reissueLostCard(
  pin: string,
  admissionNumber: string,
  replacementFee: number
) {
  if (!(await verifyAdminPin(pin))) {
    return { success: false, error: 'Unauthorized Admin PIN.' };
  }

  const cleanAdm = admissionNumber.trim().toUpperCase();
  const supabase = getSupabaseAdmin();

  const { data: student, error: findErr } = await supabase
    .from('students')
    .select('*')
    .eq('admission_number', cleanAdm)
    .maybeSingle();

  if (findErr || !student) {
    return { success: false, error: `Student ${cleanAdm} not found.` };
  }

  if (!student.passport_url) {
    return { success: false, error: 'NO PHOTO = NO PRINT LOCK: Student has no passport photo.' };
  }

  const { error: revokeErr } = await supabase.from('revoked_tokens').insert({
    student_id: student.id,
    admission_number: student.admission_number,
    revoked_qr_token: student.qr_token,
    reason: 'Lost / Damaged Card Replacement',
    replacement_fee_ngn: replacementFee,
  });

  if (revokeErr) {
    return { success: false, error: `Revocation failed: ${revokeErr.message}` };
  }

  const nextVersion = (student.card_version || 1) + 1;
  const secret = process.env.QR_HMAC_SECRET || 'fallback-secret';
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(`${student.admission_number}:V${nextVersion}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();

  const newQrToken = `UDUS-${student.admission_number}-${hmac}`;

  const { error: updateErr } = await supabase
    .from('students')
    .update({
      qr_token: newQrToken,
      card_version: nextVersion,
      payment_status: 'Paid',
      print_status: 'Unprinted',
    })
    .eq('id', student.id);

  if (updateErr) {
    return { success: false, error: updateErr.message };
  }

  return {
    success: true,
    studentName: student.full_name,
    oldToken: student.qr_token,
    newToken: newQrToken,
    version: nextVersion,
  };
}

export async function registerLecturerAccount(
  pin: string,
  staffId: string,
  fullName: string,
  departmentId: string,
  personalPin: string
) {
  if (!(await verifyAdminPin(pin))) {
    return { success: false, error: 'Unauthorized Admin PIN.' };
  }

  const cleanStaff = staffId.trim().toUpperCase();
  const cleanName = fullName.trim().toUpperCase();
  const cleanPin = personalPin.trim();

  if (!cleanStaff || !cleanName || !/^\d{6}$/.test(cleanPin)) {
    return { success: false, error: 'Staff ID, Full Name, and a 6-digit PIN are required.' };
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturers').upsert(
    {
      staff_id: cleanStaff,
      full_name: cleanName,
      department_id: departmentId || null,
      personal_pin: cleanPin,
      is_active: true,
    },
    { onConflict: 'staff_id' }
  );

  if (error) return { success: false, error: error.message };
  return { success: true };
}
export async function deleteLecturerAccount(pin: string, lecturerId: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecturers').delete().eq('id', lecturerId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateStudentRecord(
  pin: string,
  studentId: string,
  updates: { full_name: string; admission_number: string; department_id: string; level: number; payment_status: 'Paid' | 'Unpaid' }
) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('students')
    .update({
      full_name: updates.full_name.trim().toUpperCase(),
      admission_number: updates.admission_number.trim().toUpperCase(),
      department_id: updates.department_id,
      level: Number(updates.level),
      payment_status: updates.payment_status,
    })
    .eq('id', studentId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function deleteStudentRecord(pin: string, studentId: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('students').delete().eq('id', studentId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function fetchAllSessionsAdmin(pin: string) {
  if (!(await verifyAdminPin(pin))) return { success: false as const, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();
  const { data: sessions, error } = await supabase
    .from('lecture_sessions')
    .select('id, course_code, course_title, lecturer_name, session_pin, is_active, created_at, lecturers(staff_id)')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return { success: false as const, error: error.message };
  return { success: true as const, sessions: sessions || [] };
}

export async function adminForceCloseSession(pin: string, sessionId: string) {
  if (!(await verifyAdminPin(pin))) return { success: false, error: 'Unauthorized Admin PIN.' };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('lecture_sessions').update({ is_active: false }).eq('id', sessionId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}
