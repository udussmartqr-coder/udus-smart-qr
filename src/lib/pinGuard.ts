'use server';

import crypto from 'crypto';
import { headers } from 'next/headers';
import { getSupabaseAdmin } from './supabase';

export async function safeComparePin(inputPin: string, expectedPin: string): Promise<boolean> {
  const a = Buffer.from((inputPin || '').trim(), 'utf8');
  const b = Buffer.from((expectedPin || '').trim(), 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function getClientLockKey(scope: string): Promise<string> {
  const hdrs = await headers();
  const ip = hdrs.get('cf-connecting-ip') || hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  return `${scope}:${ip}`;
}

export async function checkPinRateLimit(scope: string): Promise<{ allowed: boolean; waitMinutes?: number }> {
  const key = await getClientLockKey(scope);
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.from('pin_lockouts').select('*').eq('lock_key', key).maybeSingle();

  if (data?.locked_until) {
    const until = new Date(data.locked_until).getTime();
    if (until > Date.now()) {
      return { allowed: false, waitMinutes: Math.ceil((until - Date.now()) / 60000) };
    }
  }
  return { allowed: true };
}

export async function recordPinAttempt(scope: string, success: boolean): Promise<void> {
  const key = await getClientLockKey(scope);
  const supabase = getSupabaseAdmin();

  if (success) {
    await supabase.from('pin_lockouts').delete().eq('lock_key', key);
    return;
  }

  const { data } = await supabase.from('pin_lockouts').select('failed_attempts').eq('lock_key', key).maybeSingle();
  const nextCount = (data?.failed_attempts || 0) + 1;
  const lockedUntil = nextCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;

  await supabase.from('pin_lockouts').upsert({
    lock_key: key,
    failed_attempts: nextCount,
    locked_until: lockedUntil,
    updated_at: new Date().toISOString(),
  });
}
