'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { registerClassRep, fetchClassRepDashboard, submitRepPaymentBatch } from './actions';
import { Users, Lock, CheckSquare, Send, UserPlus, CheckCircle2 } from 'lucide-react';

const supabaseClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

export default function ClassRepPortalPage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [dash, setDash] = useState<any>(null);

  const [departments, setDepartments] = useState<{ id: string; code: string; name: string }[]>([]);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAdm, setRegAdm] = useState('');
  const [regDept, setRegDept] = useState('');
  const [regLevel, setRegLevel] = useState('100');
  const [issuedPin, setIssuedPin] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bankRef, setBankRef] = useState('');

  useEffect(() => {
    supabaseClient.from('departments').select('id, code, name').order('name').then((r) => setDepartments(r.data || []));
  }, []);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await fetchClassRepDashboard(pin);
    setLoading(false);
    if (!res.authorized) {
      setErr(res.error || 'Access denied.');
      return;
    }
    setDash(res);
    setAuth(true);
  }

  async function handleRegisterRep(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await registerClassRep({ fullName: regName, phone: regPhone, admissionNumber: regAdm, departmentId: regDept, level: Number(regLevel) });
    setLoading(false);
    if (!res.success) {
      setErr(res.error || 'Registration failed.');
      return;
    }
    setIssuedPin(res.repPin);
  }
  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-100 py-10 px-4">
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          <form onSubmit={handleUnlock} className="bg-white p-6 rounded-2xl border shadow-sm space-y-4 h-fit">
            <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
            <div className="text-center"><h1 className="text-lg font-bold text-slate-900">Class Rep Remittance Portal</h1><p className="text-xs text-slate-500">Enter your approved 6-digit Class Rep PIN</p></div>
            {err && <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg text-center font-medium">{err}</p>}
            <input type="password" inputMode="numeric" required maxLength={6} placeholder="••••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-slate-50 border-2 border-slate-400 focus:border-emerald-700 rounded-xl text-slate-900 outline-none" />
            <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">{loading ? 'Verifying...' : 'Unlock Class Rep Portal'}</button>
            <p className="text-[11px] text-slate-500 text-center">Support Desk: <strong>07063883341 / 09069189457</strong></p>
          </form>

          <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5"><UserPlus className="w-4 h-4 text-emerald-700" /> Apply as Official Class Rep</h2>
            {issuedPin ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
                <p className="text-xs font-bold text-emerald-900">Application Submitted! Save Your Rep PIN:</p>
                <p className="text-3xl font-mono font-extrabold text-emerald-950 tracking-widest">{issuedPin}</p>
                <p className="text-[11px] text-slate-600">Contact Ops (07063883341 / 09069189457) to approve your Class Rep account.</p>
              </div>
            ) : (
              <form onSubmit={handleRegisterRep} className="space-y-3 text-xs">
                <input type="text" required placeholder="Full Name" value={regName} onChange={(e) => setRegName(e.target.value.toUpperCase())} className="w-full p-2.5 border rounded-xl bg-white text-slate-900" />
                <input type="text" required placeholder="Admission Number" value={regAdm} onChange={(e) => setRegAdm(e.target.value.toUpperCase())} className="w-full p-2.5 border rounded-xl font-mono bg-white text-slate-900" />
                <input type="tel" required placeholder="WhatsApp Phone Number" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} className="w-full p-2.5 border rounded-xl bg-white text-slate-900" />
                <select required value={regDept} onChange={(e) => setRegDept(e.target.value)} className="w-full p-2.5 border rounded-xl bg-white text-slate-900">
                  <option value="">-- Select Department --</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
                </select>
                <select value={regLevel} onChange={(e) => setRegLevel(e.target.value)} className="w-full p-2.5 border rounded-xl bg-white text-slate-900">
                  {[100, 200, 300, 400, 500].map((l) => <option key={l} value={l}>{l} Level</option>)}
                </select>
                <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold">Request Class Rep PIN</button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const unpaid = (dash?.students || []).filter((s: any) => s.payment_status === 'Unpaid');
  const newFee = Number(dash?.pricing?.card_fee_ngn ?? 1500);
  const renewalFee = Number(dash?.pricing?.renewal_fee_ngn ?? 1000);
  const repPct = Number(dash?.pricing?.class_rep_percentage ?? 0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const selectedStudents = unpaid.filter((s: any) => selectedIds.includes(s.id));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const gross = selectedStudents.reduce((sum: number, s: any) => sum + (s.is_returning ? renewalFee : newFee), 0);
  const repBonus = Math.round((gross * repPct) / 100);

  async function handleBatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setLoading(true);
    const res = await submitRepPaymentBatch(pin, selectedIds, bankRef);
    setLoading(false);
    if (!res.success) {
      setErr(res.error || 'Submission failed.');
      return;
    }
    setMsg(`Submitted ${res.count} student(s) (₦${res.netRemitted.toLocaleString()})! Verified new PVC cards will be delivered within 48 hours.`);
    setSelectedIds([]);
    setBankRef('');
    const refreshed = await fetchClassRepDashboard(pin);
    if (refreshed.authorized) setDash(refreshed);
  }

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2"><Users className="w-5 h-5 text-emerald-300" /><div><h1 className="font-bold text-base">{dash?.rep?.full_name} • Class Rep Portal</h1><p className="text-xs text-emerald-200">{dash?.rep?.departments?.name} ({dash?.rep?.level} Level)</p></div></div>
          <span className="text-xs bg-emerald-800 px-3 py-1 rounded-full font-semibold">Min. Batch: 6 Students • 48-Hr PVC Delivery</span>
        </div>
      </header>
      <div className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
        {msg && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold">{msg}</div>}
        {err && <p className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">{err}</p>}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border space-y-3">
            <div className="flex justify-between items-center"><h2 className="font-bold text-sm text-slate-900">Unpaid Classmates ({unpaid.length})</h2>{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}<button type="button" onClick={() => setSelectedIds(unpaid.map((s: any) => s.id))} className="text-xs text-emerald-700 font-bold">Select All</button></div>
            <div className="divide-y max-h-80 overflow-y-auto">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {unpaid.map((s: any) => (
                <label key={s.id} className="flex items-center justify-between py-2 text-xs cursor-pointer">
                  <div className="flex items-center gap-2.5"><input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => setSelectedIds((p) => p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id])} /><div><p className="font-bold text-slate-900">{s.full_name}</p><p className="font-mono text-slate-500">{s.admission_number} • Ref: {s.reference_code}</p></div></div>
                  <span className="font-bold text-slate-700">₦{(s.is_returning ? renewalFee : newFee).toLocaleString()}</span>
                </label>
              ))}
            </div>
          </div>
          <form onSubmit={handleBatchSubmit} className="bg-white p-5 rounded-xl border space-y-3 text-xs h-fit">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><CheckSquare className="w-4 h-4 text-emerald-700" /> Batch Remittance (Min. 6 Students)</h3>
            <div className="bg-slate-50 p-3 rounded-lg border space-y-1">
              <p>Selected Students: <strong>{selectedStudents.length}</strong> {selectedStudents.length < 6 && <span className="text-red-600 font-bold">(Need {6 - selectedStudents.length} more)</span>}</p>
              <p className="text-sm font-extrabold text-slate-900 pt-1 border-t">Transfer to Joint Account: ₦{gross.toLocaleString()}</p>
              <p className="text-[11px] text-slate-500">Account: <strong>UDUS SUG – SMART QR ID SOLUTIONS</strong></p>
              {repPct > 0 && <p className="text-emerald-700">SUG-Approved Rep Incentive ({repPct}%): <strong>₦{repBonus.toLocaleString()}</strong></p>}
            </div>
            <input type="text" required placeholder="Bank Transfer Session / Teller Ref *" value={bankRef} onChange={(e) => setBankRef(e.target.value)} className="w-full p-2.5 border rounded-lg font-mono bg-white text-slate-900" />
            <button type="submit" disabled={loading || selectedIds.length < 6} className="w-full py-2.5 rounded-xl bg-emerald-700 disabled:bg-slate-300 text-white font-bold flex items-center justify-center gap-1.5"><Send className="w-3.5 h-3.5" /> Submit Batch (48-Hr Delivery)</button>
            <p className="text-[11px] text-slate-500 text-center">Support Desk: <strong>07063883341 / 09069189457</strong></p>
          </form>
        </div>
      </div>
    </main>
  );
}
