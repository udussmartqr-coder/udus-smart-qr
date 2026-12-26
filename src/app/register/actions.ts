'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getSystemFeatureFlags } from '@/lib/featureFlags';

export async function registerStudent(formData: FormData) {
  const flags = await getSystemFeatureFlags();
  if (!flags.allow_registration) {
    return { success: false, error: 'Student registration is currently closed by Admin.' };
  }

  const admissionNumber = String(formData.get('admissionNumber') || '').trim().toUpperCase();
  const fullName = String(formData.get('fullName') || '').trim().toUpperCase();
  const facultyId = String(formData.get('facultyId') || '').trim();
  const departmentId = String(formData.get('departmentId') || '').trim();
  const level = Number(formData.get('level') || 100);
  const photo = (formData.get('photo') || formData.get('passport') || formData.get('passportPhoto')) as File | null;

  if (!admissionNumber || !fullName || !facultyId || !departmentId) {
    return { success: false, error: 'All student details are required.' };
  }
  if (!photo || photo.size === 0) {
    return { success: false, error: 'Passport photograph is mandatory before registration.' };
  }
  if (photo.size > 150 * 1024) {
    return { success: false, error: 'Compressed passport photo must be under 150KB.' };
  }

  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from('students')
    .select('id, reference_code, payment_status')
    .eq('admission_number', admissionNumber)
    .maybeSingle();

  if (existing) {
    return {
      success: false,
      error: `Admission Number ${admissionNumber} is already enrolled (Status: ${existing.payment_status}, Ref: ${existing.reference_code}).`,
    };
  }

  const filePath = `${admissionNumber.replace(/[^A-Z0-9]/g, '_')}_${Date.now()}.webp`;
  const arrayBuf = await photo.arrayBuffer();
  const { error: upErr } = await supabase.storage
    .from('student-passports')
    .upload(filePath, Buffer.from(arrayBuf), { contentType: 'image/webp', upsert: true });

  if (upErr) return { success: false, error: `Photo upload failed: ${upErr.message}` };
  const { data: pubUrl } = supabase.storage.from('student-passports').getPublicUrl(filePath);
  const hmac = crypto
    .createHmac('sha256', process.env.QR_HMAC_SECRET || 'fallback-secret')
    .update(`${admissionNumber}:V1`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();

  const qrToken = `UDUS-${admissionNumber}-${hmac}`;
  const referenceCode = String(crypto.randomInt(10000, 99999));

  const { data: inserted, error: insErr } = await supabase
    .from('students')
    .insert({
      admission_number: admissionNumber,
      full_name: fullName,
      faculty_id: facultyId,
      department_id: departmentId,
      level,
      passport_url: pubUrl.publicUrl,
      qr_token: qrToken,
      reference_code: referenceCode,
      payment_status: 'Unpaid',
      print_status: 'Unprinted',
      card_version: 1,
      is_returning: false,
    })
    .select('*')
    .single();

  if (insErr) return { success: false, error: insErr.message };

  return {
    success: true,
    admissionNumber,
    fullName,
    referenceCode,
    qrToken,
    data: inserted,
  };
}

export async function checkExistingStudent(admissionNumber: string) {
  const cleanAdm = (admissionNumber || '').trim().toUpperCase();
  if (cleanAdm.length < 6) return { exists: false as const };

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('students')
    .select('full_name, admission_number, payment_status, reference_code, is_returning')
    .eq('admission_number', cleanAdm)
    .maybeSingle();

  if (!data) return { exists: false as const };
  return { exists: true as const, student: data };
}
