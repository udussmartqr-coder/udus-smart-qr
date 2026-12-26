'use server';

import { getSupabaseAdmin } from './supabase';
import { resolveAdminActor, recordAuditLog } from '../app/admin/subAdminActions';

export interface SystemFeatureFlags {
  allow_registration: boolean;
  allow_class_rep: boolean;
  allow_scanner: boolean;
  allow_lecturer: boolean;
  allow_clearance: boolean;
  allow_sug_audit: boolean;
  allow_complaints: boolean;
}

const DEFAULT_FLAGS: SystemFeatureFlags = {
  allow_registration: true,
  allow_class_rep: true,
  allow_scanner: true,
  allow_lecturer: true,
  allow_clearance: true,
  allow_sug_audit: true,
  allow_complaints: true,
};

export async function getSystemFeatureFlags(): Promise<SystemFeatureFlags> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('system_pricing')
    .select('allow_registration, allow_class_rep, allow_scanner, allow_lecturer, allow_clearance, allow_sug_audit, allow_complaints')
    .eq('id', 1)
    .maybeSingle();

  if (!data) return DEFAULT_FLAGS;
  return {
    allow_registration: data.allow_registration !== false,
    allow_class_rep: data.allow_class_rep !== false,
    allow_scanner: data.allow_scanner !== false,
    allow_lecturer: data.allow_lecturer !== false,
    allow_clearance: data.allow_clearance !== false,
    allow_sug_audit: data.allow_sug_audit !== false,
    allow_complaints: data.allow_complaints !== false,
  };
}

export async function updateSystemFeatureFlags(pin: string, flags: SystemFeatureFlags) {
  const actor = await resolveAdminActor(pin);
  if (!actor.isMaster) return { success: false as const, error: 'Only Master Admins can toggle system kill-switches.' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('system_pricing').update(flags).eq('id', 1);
  if (error) return { success: false as const, error: error.message };

  const disabled = Object.entries(flags).filter(([, v]) => !v).map(([k]) => k).join(', ') || 'NONE (ALL ACTIVE)';
  await recordAuditLog(actor, 'KILL_SWITCH_UPDATED', `Updated feature switches. Disabled: ${disabled}`);
  return { success: true as const };
}
