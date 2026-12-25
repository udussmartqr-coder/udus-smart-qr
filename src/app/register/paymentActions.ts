'use server';

import { getSupabaseAdmin } from '@/lib/supabase';

const FLW_BASE = 'https://' + 'https://flutterwave.com' + '/v3';

export async function initializeStudentFlutterwavePayment(admissionNumber: string, redirectUrl: string) {
  try {
    const cleanAdm = (admissionNumber || '').trim().toUpperCase();
    if (!cleanAdm) return { success: false as const, error: 'Admission Number is missing.' };

    const secretKey = process.env.FLW_SECRET_KEY;
    if (!secretKey) return { success: false as const, error: 'Online payment gateway not configured yet.' };

    const supabase = getSupabaseAdmin();
    const [{ data: pricing }, { data: student }] = await Promise.all([
      supabase.from('system_pricing').select('*').eq('id', 1).single(),
      supabase.from('students').select('*').eq('admission_number', cleanAdm).maybeSingle(),
    ]);

    if (!student) return { success: false as const, error: `Student ${cleanAdm} not found.` };
    if (student.payment_status === 'Paid') return { success: false as const, error: 'Your card is already Paid & Active!' };

    const amount = student.is_returning ? Number(pricing?.renewal_fee_ngn ?? 1000) : Number(pricing?.card_fee_ngn ?? 1500);
    const sugPct = Number(pricing?.sug_percentage ?? 15);
    const repPct = Number(pricing?.class_rep_percentage ?? 5);

    const { data: assocLinks } = await supabase
      .from('association_departments')
      .select('associations(id, code, percentage, flw_subaccount_id)')
      .eq('department_id', student.department_id);

    const subaccounts: { id: string; transaction_split_ratio: number }[] = [];
    if (pricing?.flw_sug_subaccount && sugPct > 0) {
      subaccounts.push({ id: pricing.flw_sug_subaccount, transaction_split_ratio: sugPct });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (assocLinks || []).forEach((link: any, idx: number) => {
      const a = link.associations;
      if (a?.flw_subaccount_id) {
        const share = Number(a.percentage || 0) + (idx === 0 ? repPct : 0);
        if (share > 0) subaccounts.push({ id: a.flw_subaccount_id, transaction_split_ratio: share });
      }
    });

    const usedPct = subaccounts.reduce((s, x) => s + x.transaction_split_ratio, 0);
    const txRef = `UDUS-FLW-${cleanAdm}-${Date.now()}`;

    const payload: Record<string, unknown> = {
      tx_ref: txRef,
      amount,
      currency: 'NGN',
      redirect_url: redirectUrl,
      customer: { email: `${cleanAdm.toLowerCase()}@udusok.edu.ng`, name: student.full_name },
      customizations: {
        title: 'UDUS Smart QR ID & Attendance',
        description: student.is_returning ? 'Returning Student Session Activation' : 'New Smart QR ID Card Issuance',
      },
    };
    if (subaccounts.length > 0 && usedPct < 100) payload.subaccounts = subaccounts;

    const res = await fetch(`${FLW_BASE}/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'UDUS-Smart-QR/1.0',
      },
      body: JSON.stringify(payload),
    });

    const rawText = await res.text();
    let json;
    try {
      json = JSON.parse(rawText);
    } catch {
      return { success: false as const, error: `Gateway error (${res.status}): Invalid response` };
    }

    if (json.status !== 'success' || !json.data?.link) {
      return { success: false as const, error: json.message || 'Could not initialize Flutterwave checkout.' };
    }

    await supabase.from('students').update({ online_tx_ref: txRef }).eq('id', student.id);
    return { success: true as const, paymentLink: json.data.link as string, amount };
  } catch (err) {
    return { success: false as const, error: err instanceof Error ? err.message : 'Flutterwave connection error.' };
  }
}

export async function verifyFlutterwaveTransaction(transactionId: string, txRef: string) {
  try {
    const secretKey = process.env.FLW_SECRET_KEY;
    if (!secretKey) return { success: false as const, error: 'Gateway key missing.' };

    const res = await fetch(`${FLW_BASE}/transactions/${encodeURIComponent(transactionId)}/verify`, {
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: 'application/json',
        'User-Agent': 'UDUS-Smart-QR/1.0',
      },
    });
    const json = await res.json();

    if (json.status !== 'success' || json.data?.status !== 'successful' || json.data?.tx_ref !== txRef) {
      return { success: false as const, error: 'Payment not verified.' };
    }

    const supabase = getSupabaseAdmin();
    const { data: student } = await supabase.from('students').select('*').eq('online_tx_ref', txRef).maybeSingle();
    if (!student) return { success: false as const, error: 'Matching student record not found.' };

    await supabase.from('students').update({
      payment_status: 'Paid',
      print_status: student.is_returning ? 'Handed to Class Rep' : 'Unprinted',
    }).eq('id', student.id);

    return { success: true as const, studentName: student.full_name, admissionNumber: student.admission_number, isReturning: student.is_returning };
  } catch (err) {
    return { success: false as const, error: err instanceof Error ? err.message : 'Verification error.' };
  }
}
