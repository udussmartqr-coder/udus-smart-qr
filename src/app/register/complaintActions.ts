'use server';

import { getSupabaseAdmin } from '@/lib/supabase';
import { getSystemFeatureFlags } from '@/lib/featureFlags';
import { resolveAdminActor, recordAuditLog } from '../admin/subAdminActions';

export async function submitPublicComplaint(input: {
  senderName: string;
  admissionOrStaffId: string;
  phone: string;
  category: string;
  message: string;
}) {
  const flags = await getSystemFeatureFlags();
  if (!flags.allow_complaints) {
    return { success: false as const, error: 'Helpdesk complaint submissions are currently paused by Admin.' };
  }

  if (!input.senderName.trim() || !input.admissionOrStaffId.trim() || !input.phone.trim() || !input.message.trim()) {
    return { success: false as const, error: 'All fields are required.' };
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('support_complaints').insert({
    sender_name: input.senderName.trim().toUpperCase(),
    admission_or_staff_id: input.admissionOrStaffId.trim().toUpperCase(),
    phone: input.phone.trim(),
    category: input.category.trim(),
    message: input.message.trim(),
    status: 'Open',
  });

  if (error) return { success: false as const, error: error.message };
  return { success: true as const };
}

export async function resolveSupportComplaint(pin: string, complaintId: string, adminReply: string) {
  const actor = await resolveAdminActor(pin);
  if (!actor.authorized) return { success: false as const, error: 'Unauthorized' };

  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('support_complaints')
    .update({ status: 'Resolved', admin_reply: adminReply.trim() || 'Resolved by Admin' })
    .eq('id', complaintId);

  if (error) return { success: false as const, error: error.message };
  await recordAuditLog(actor, 'COMPLAINT_RESOLVED', `Resolved support ticket ${complaintId}`);
  return { success: true as const };
}
