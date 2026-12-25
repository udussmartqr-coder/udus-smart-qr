'use server';

import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

export interface RegisterResult {
  success: boolean;
  error?: string;
  data?: {
    fullName: string;
    admissionNumber: string;
    departmentName: string;
    level: number;
    referenceCode: string;
    qrToken: string;
  };
}

function generateQrToken(admissionNumber: string): string {
  const secret = process.env.QR_HMAC_SECRET || 'fallback-secret';
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(admissionNumber)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();

  return `UDUS-${admissionNumber}-${hmac}`;
}

function generateReferenceCode(): string {
  // Generates a 5-character alphanumeric reference code (excluding confusing chars like O, 0, I, 1)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(5);
  for (let i = 0; i < 5; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export async function registerStudent(formData: FormData): Promise<RegisterResult> {
  try {
    const fullName = (formData.get('fullName') as string)?.trim().toUpperCase();
    const admissionNumber = (formData.get('admissionNumber') as string)?.trim().toUpperCase();
    const facultyId = formData.get('facultyId') as string;
    const departmentId = formData.get('departmentId') as string;
    const level = Number(formData.get('level'));
    const photo = formData.get('photo') as File | null;

    // 1. Validate required inputs
    if (!fullName || !admissionNumber || !facultyId || !departmentId || !level) {
      return { success: false, error: 'All fields are required.' };
    }

    if (!/^[A-Z0-9/-]{6,20}$/.test(admissionNumber)) {
      return {
        success: false,
        error: 'Enter a valid UDUS Admission Number (6–20 letters/numbers).',
      };
    }

    if (!photo || photo.size === 0) {
      return { success: false, error: 'A passport photograph is mandatory.' };
    }

    if (photo.size > 65 * 1024) {
      return { success: false, error: 'Passport photo exceeds the 65 KB limit.' };
    }

    const supabase = getSupabaseAdmin();

    // 2. Check if admission number already exists
    const { data: existing } = await supabase
      .from('students')
      .select('id')
      .eq('admission_number', admissionNumber)
      .maybeSingle();

    if (existing) {
      return {
        success: false,
        error: `Admission number ${admissionNumber} is already registered.`,
      };
    }

    // 3. Upload compressed WebP photo to Supabase Storage
    const safeFileName = `${admissionNumber.replace(/[^A-Z0-9]/g, '_')}_${Date.now()}.webp`;
    const arrayBuffer = await photo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await supabase.storage
      .from('passports')
      .upload(safeFileName, buffer, {
        contentType: 'image/webp',
        upsert: false,
      });

    if (uploadError) {
      return { success: false, error: `Photo upload failed: ${uploadError.message}` };
    }

    const { data: publicUrlData } = supabase.storage
      .from('passports')
      .getPublicUrl(safeFileName);

    // 4. Generate cryptographic QR token & 5-digit payment reference code
    const qrToken = generateQrToken(admissionNumber);
    const referenceCode = generateReferenceCode();

    // 5. Insert student record
    const { error: insertError } = await supabase.from('students').insert({
      admission_number: admissionNumber,
      full_name: fullName,
      faculty_id: facultyId,
      department_id: departmentId,
      level,
      passport_url: publicUrlData.publicUrl,
      qr_token: qrToken,
      reference_code: referenceCode,
      payment_status: 'Unpaid',
    });

    if (insertError) {
      // Clean up uploaded photo if database insert fails
      await supabase.storage.from('passports').remove([safeFileName]);
      if (insertError.code === '23505') {
        return { success: false, error: 'This admission number is already registered.' };
      }
      return { success: false, error: insertError.message };
    }

    // Fetch department name for confirmation receipt
    const { data: dept } = await supabase
      .from('departments')
      .select('name')
      .eq('id', departmentId)
      .single();

    return {
      success: true,
      data: {
        fullName,
        admissionNumber,
        departmentName: dept?.name || 'FPCS',
        level,
        referenceCode,
        qrToken,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    return { success: false, error: message };
  }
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
