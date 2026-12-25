'use server';

import { getSupabaseAdmin } from '@/lib/supabase';

export interface AdminActor {
  authorized: boolean;
  isMaster: boolean;
  name: string;
  role: string;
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
  const clean = (pin || '').trim();
  const masterPin = process.env.ADMIN_ACCESS_PIN || '224678';

  if (clean === masterPin) {
    return {
      authorized: true,
      isMaster: true,
      name: 'MASTER ADMIN',
      role: 'MASTER ADMINISTRATOR',
      permissions: { approve: true, print: true, reissue: true, editStudents: true, lecturers: true, ledger: true },
    };
  }

  const supabase = getSupabaseAdmin();
  const { data: sub } = await supabase
    .from('sub_admins')
    .select('*')
    .eq('pin', clean)
    .eq('is_active', true)
    .maybeSingle();

  if (!sub) {
    return {
      authorized: false,
      isMaster: false,
      name: '',
      role: '',
      permissions: { approve: false, print: false, reissue: false, editStudents: false, lecturers: false, ledger: false },
    };
  }

  return {
    authorized: true,
    isMaster: false,
    name: sub.full_name,
    role: sub.role_label,
    permissions: {
      approve: Boolean(sub.can_approve),
      print: Boolean(sub.can_print),
      reissue: Boolean(sub.can_reissue),
      editStudents: Boolean(sub.can_edit_students),
      lecturers: false,
      ledger: false,
    },
  };
}

export async function recordAuditLog(actor: AdminActor, actionType: string, details: string) {
  const supabase = getSupabaseAdmin();
  await supabase.from('admin_audit_logs').insert({
    actor_name: actor.name,
    actor_role: actor.role,
    action_type: actionType,
    details,
  });
}

export async function saveSubAdminAccount(
  masterPin: string,
  input: { fullName: string; roleLabel: string; subPin: string; canApprove: boolean; canPrint: boolean; canReissue: boolean; canEditStudents: boolean }
) {
  const actor = await resolveAdminActor(masterPin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can manage Sub-Admins.' };
  if (!/^\d{6}$/.test(input.subPin.trim())) return { success: false, error: 'Sub-Admin PIN must be 6 digits.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('sub_admins').upsert(
    {
      full_name: input.fullName.trim().toUpperCase(),
      role_label: input.roleLabel.trim().toUpperCase(),
      pin: input.subPin.trim(),
      can_approve: input.canApprove,
      can_print: input.canPrint,
      can_reissue: input.canReissue,
      can_edit_students: input.canEditStudents,
      is_active: true,
    },
    { onConflict: 'pin' }
  );
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'SUB_ADMIN_SAVED', `Issued/updated Sub-Admin ${input.fullName.toUpperCase()} (${input.roleLabel})`);
  return { success: true };
}

export async function deleteSubAdminAccount(masterPin: string, subAdminId: string, label: string) {
  const actor = await resolveAdminActor(masterPin);
  if (!actor.isMaster) return { success: false, error: 'Only Master Admin can delete Sub-Admins.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('sub_admins').delete().eq('id', subAdminId);
  if (error) return { success: false, error: error.message };
  await recordAuditLog(actor, 'SUB_ADMIN_REMOVED', `Revoked Sub-Admin access for ${label}`);
  return { success: true };
}
