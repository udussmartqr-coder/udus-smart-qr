'use server';

import { getSupabaseAdmin } from '@/lib/supabase';
import { safeComparePin, checkPinRateLimit, recordPinAttempt } from '@/lib/pinGuard';

export interface AdminActor {
  authorized: boolean;
  isMaster: boolean;
  name: string;
  role: string;
  lockoutError?: string;
  permissions: {
    approve: boolean;
    print: boolean;
    reissue: boolean;
    editStudents: boolean;
    lecturers: boolean;
    ledger: boolean;
  };
}

export async function resolveAdminActor(pin: string): Promise<AdminActor> {
  const emptyPerms = { approve: false, print: false, reissue: false, editStudents: false, lecturers: false, ledger: false };
  const limit = await checkPinRateLimit('admin');
  if (!limit.allowed) {
    return {
      authorized: false, isMaster: false, name: '', role: '',
      lockoutError: `Too many failed PIN attempts. Locked for ${limit.waitMinutes} min.`,
      permissions: emptyPerms,
    };
  }

  const clean = (pin || '').trim();
  const founderPin = process.env.ADMIN_ACCESS_PIN || '224678';
  const coFounderPin = process.env.COFOUNDER_ACCESS_PIN || '889900';

  if (await safeComparePin(clean, founderPin)) {
    await recordPinAttempt('admin', true);
    return {
      authorized: true, isMaster: true, name: 'ABDULKADIR GALI NAUZO',
      role: 'FOUNDER & LEAD ENGINEER (MASTER ADMIN)',
      permissions: { approve: true, print: true, reissue: true, editStudents: true, lecturers: true, ledger: true },
    };
  }

  if (await safeComparePin(clean, coFounderPin)) {
    await recordPinAttempt('admin', true);
    return {
      authorized: true, isMaster: true, name: 'ABUBAKAR SADIQ',
      role: 'CO-FOUNDER & HEAD OF OPS (MASTER ADMIN)',
      permissions: { approve: true, print: true, reissue: true, editStudents: true, lecturers: true, ledger: true },
    };
  }
  const supabase = getSupabaseAdmin();
  const { data: subs } = await supabase.from('sub_admins').select('*').eq('is_active', true);

  for (const sub of subs || []) {
    if (await safeComparePin(clean, sub.pin)) {
      await recordPinAttempt('admin', true);
      return {
        authorized: true, isMaster: false, name: sub.full_name, role: sub.role_label,
        permissions: {
          approve: Boolean(sub.can_approve), print: Boolean(sub.can_print),
          reissue: Boolean(sub.can_reissue), editStudents: Boolean(sub.can_edit_students),
          lecturers: false, ledger: false,
        },
      };
    }
  }

  await recordPinAttempt('admin', false);
  return { authorized: false, isMaster: false, name: '', role: '', permissions: emptyPerms };
}

export async function recordAuditLog(actor: AdminActor, actionType: string, details: string) {
  const supabase = getSupabaseAdmin();
  await supabase.from('admin_audit_logs').insert({
    actor_name: actor.name, actor_role: actor.role, action_type: actionType, details,
  });
}

export async function saveSubAdminAccount(
  masterPin: string,
  input: { fullName: string; roleLabel: string; subPin: string; canApprove: boolean; canPrint: boolean; canReissue: boolean; canEditStudents: boolean }
) {
  const actor = await resolveAdminActor(masterPin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admins can manage Sub-Admins.' };
  if (!/^\d{6}$/.test(input.subPin.trim())) return { success: false, error: 'Sub-Admin PIN must be 6 digits.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('sub_admins').upsert(
    {
      full_name: input.fullName.trim().toUpperCase(),
      role_label: input.roleLabel.trim().toUpperCase(),
      pin: input.subPin.trim(),
      can_approve: input.canApprove, can_print: input.canPrint,
      can_reissue: input.canReissue, can_edit_students: input.canEditStudents, is_active: true,
    },
    { onConflict: 'pin' }
  );
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'SUB_ADMIN_SAVED', `Issued/updated Sub-Admin ${input.fullName.toUpperCase()} (${input.roleLabel})`);
  return { success: true };
}

export async function deleteSubAdminAccount(masterPin: string, subAdminId: string, label: string) {
  const actor = await resolveAdminActor(masterPin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admins can delete Sub-Admins.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('sub_admins').delete().eq('id', subAdminId);
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'SUB_ADMIN_REMOVED', `Revoked Sub-Admin access for ${label}`);
  return { success: true };
}

export async function createClassRepByAdmin(
  pin: string,
  input: { fullName: string; phone: string; admissionNumber: string; departmentId: string; level: number; repPin: string }
) {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized || !actor.permissions.approve) return { success: false, error: 'Permission denied.' };
  if (!/^\d{6}$/.test(input.repPin.trim())) return { success: false, error: 'Class Rep PIN must be 6 digits.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('class_reps').upsert(
    {
      full_name: input.fullName.trim().toUpperCase(),
      phone: input.phone.trim(),
      admission_number: input.admissionNumber.trim().toUpperCase(),
      department_id: input.departmentId,
      level: Number(input.level),
      rep_pin: input.repPin.trim(),
      is_approved: true,
    },
    { onConflict: 'admission_number' }
  );

  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'CLASS_REP_CREATED', `Created Class Rep ${input.fullName.toUpperCase()} (${input.admissionNumber.toUpperCase()})`);
  return { success: true };
}
export async function toggleClassRepApproval(pin: string, repId: string, approve: boolean, repName: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized || !actor.permissions.approve) return { success: false, error: 'Permission denied.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('class_reps').update({ is_approved: approve }).eq('id', repId);
  if (error) return { success: false, error: error.message };

  await recordAuditLog(actor, approve ? 'CLASS_REP_APPROVED' : 'CLASS_REP_SUSPENDED', `${approve ? 'Approved' : 'Suspended'} Class Rep ${repName}`);
  return { success: true };
}

export async function processRepSubmissionBatch(pin: string, submissionId: string, decision: 'Approved' | 'Rejected') {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized || !actor.permissions.approve) return { success: false, error: 'Permission denied.' };

  const supabase = getSupabaseAdmin();
  const { data: sub } = await supabase
    .from('pending_rep_submissions')
    .select('*, departments(faculty_id)')
    .eq('id', submissionId)
    .single();

  if (!sub || sub.status !== 'Pending') return { success: false, error: 'Submission not found or already processed.' };

  if (decision === 'Rejected') {
    await supabase.from('pending_rep_submissions').update({ status: 'Rejected' }).eq('id', submissionId);
    await recordAuditLog(actor, 'REP_BATCH_REJECTED', `Rejected batch from ${sub.rep_name} (Ref: ${sub.bank_transfer_ref})`);
    return { success: true };
  }

  const studentIds: string[] = Array.isArray(sub.student_ids) ? sub.student_ids : [];
  const [{ data: pricing }, { data: selectedStudents }] = await Promise.all([
    supabase.from('system_pricing').select('*').eq('id', 1).single(),
    supabase.from('students').select('id, is_returning').in('id', studentIds),
  ]);

  const gross = Number(sub.gross_amount_ngn || 0);
  const newCount = (selectedStudents || []).filter((s) => !s.is_returning).length;
  const renCount = (selectedStudents || []).filter((s) => s.is_returning).length;
  const techBaseline = newCount * 1050 + renCount * 700;
  const sugSurplus = Math.max(0, gross - techBaseline);
  const batchCode = `BATCH-${Date.now().toString().slice(-6)}`;

  const { data: batchRecord, error: bErr } = await supabase.from('remittance_batches').insert({
    batch_code: batchCode, class_rep_name: sub.rep_name, faculty_id: sub.departments?.faculty_id,
    department_id: sub.department_id, level: sub.level, student_count: sub.student_count,
    unit_fee_ngn: Number(pricing?.card_fee_ngn ?? 1500), gross_amount_ngn: gross,
    rep_commission_ngn: Number(sub.rep_bonus_ngn || 0), sug_commission_ngn: sugSurplus,
    net_remitted_ngn: techBaseline, academic_session: pricing?.active_session || '2025/2026',
  }).select('id').single();

  if (bErr || !batchRecord) return { success: false, error: bErr?.message || 'Batch creation failed' };

  const newIds = (selectedStudents || []).filter((s) => !s.is_returning).map((s) => s.id);
  const renIds = (selectedStudents || []).filter((s) => s.is_returning).map((s) => s.id);

  if (newIds.length > 0) await supabase.from('students').update({ payment_status: 'Paid', print_status: 'Unprinted', remittance_batch_id: batchRecord.id }).in('id', newIds);
  if (renIds.length > 0) await supabase.from('students').update({ payment_status: 'Paid', print_status: 'Handed to Class Rep', remittance_batch_id: batchRecord.id }).in('id', renIds);

  await supabase.from('pending_rep_submissions').update({ status: 'Approved' }).eq('id', submissionId);
  await recordAuditLog(actor, 'REP_BATCH_APPROVED', `Approved Class Rep ${sub.rep_name} batch (${sub.student_count} students, Tx: ${sub.bank_transfer_ref}) — 48-Hr PVC Delivery`);
  return { success: true };
}
