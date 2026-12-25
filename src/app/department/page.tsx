'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { verifyRolePin, fetchStakeholderDashboardData } from '@/lib/roleAuth';
import { respondToPayout } from '../admin/actions';
import { Building2, Users, FileSpreadsheet, Lock, Wallet, Check, X } from 'lucide-react';

export default function DepartmentPortalPage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [denyId, setDenyId] = useState<string | null>(null);
  const [denyNote, setDenyNote] = useState('');

  async function refresh(activePin = pin) {
    const res = await fetchStakeholderDashboardData('hod', activePin);
    if (res.authorized) {
      setData(res);
      if (!selectedDeptId && res.departments.length > 0) {
        setSelectedDeptId(res.departments[0].id);
      }
    }
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!(await verifyRolePin('hod', pin))) {
      setErr('Invalid HOD / Association President PIN.');
      return;
    }
    setAuth(true);
    await refresh(pin);
  }

  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={handleUnlock} className="max-w-sm w-full bg-white rounded-2xl p-6 shadow-xl space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <div className="text-center">
            <h1 className="text-lg font-bold text-slate-900">HOD &amp; Association President Portal</h1>
            <p className="text-xs text-slate-600 mt-1">Enter HOD / Departmental Chapter PIN</p>
          </div>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2 rounded text-center">{err}</p>}
          <input type="password" inputMode="numeric" required maxLength={6} placeholder="••••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-slate-50 border-2 border-slate-400 focus:border-emerald-700 rounded-xl text-slate-900 placeholder:text-slate-400 outline-none" />
          <button type="submit" className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">Unlock Chapter Portal</button>
        </form>
      </main>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const activeDept = (data?.departments ?? []).find((d: any) => d.id === selectedDeptId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const all = (data?.students ?? []).filter((s: any) => s.department_id === selectedDeptId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paid = all.filter((s: any) => s.payment_status === 'Paid');
  const cardPrice = Number(data?.pricing?.card_fee_ngn || 0);
  const deptPct = Number(activeDept?.association_percentage || 0);
  const deptGross = paid.length * cardPrice;
  const deptEarned = Math.round((deptGross * deptPct) / 100);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const deptPayouts = (data?.payouts ?? []).filter((p: any) => p.recipient_type === 'DEPARTMENT' && p.department_id === selectedDeptId);
  const levels = Array.from({ length: 5 }, (_, i) => (i + 1) * 100);
  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Building2 className="w-6 h-6 text-emerald-300" /><div><h1 className="font-bold text-lg">HOD &amp; Departmental President Portal</h1><p className="text-xs text-emerald-200">NACOS • NIMELSSA • LAWSA • All UDUS Chapters</p></div></div>
          <Link href="/clearance" className="px-4 py-2 rounded-lg bg-emerald-600 text-xs font-bold flex items-center gap-1.5"><FileSpreadsheet className="w-4 h-4" /> Exam Officer Export</Link>
        </div>
      </header>
      <div className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        <div className="bg-white p-4 rounded-xl border">
          <label className="block text-xs font-bold text-slate-600 mb-1">Select Department / Association Chapter</label>
          <select value={selectedDeptId} onChange={(e) => setSelectedDeptId(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm text-slate-900">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data?.departments ?? []).map((d: any) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Chapter Paid Students</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{paid.length} / {all.length}</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Card Fee / Chapter Share</p><p className="text-2xl font-extrabold text-blue-700 mt-1">₦{cardPrice.toLocaleString()} • {deptPct}%</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Chapter Gross ({activeDept?.code})</p><p className="text-2xl font-extrabold text-slate-800 mt-1">₦{deptGross.toLocaleString()}</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Chapter Earned ({deptPct}%)</p><p className="text-2xl font-extrabold text-emerald-700 mt-1">₦{deptEarned.toLocaleString()}</p></div>
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Wallet className="w-4 h-4 text-emerald-700" /> Admin Payout Transfers to {activeDept?.code} ({deptPayouts.length})</h2>
          {deptPayouts.length === 0 ? <p className="text-slate-500 py-3">No payout transfers recorded for this chapter yet.</p> : (
            <div className="divide-y">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {deptPayouts.map((p: any) => (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 text-sm">₦{Number(p.amount_ngn).toLocaleString()} <span className="font-normal text-xs text-slate-500">via {p.bank_name} ({p.account_number})</span></p>
                    <p className="font-mono text-slate-500">Tx Ref: {p.transaction_ref} • {new Date(p.created_at).toLocaleDateString()}</p>
                  </div>
                  {p.status === 'Pending' ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" onClick={async () => { await respondToPayout(p.id, 'Confirmed'); await refresh(pin); }} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Confirm Received</button>
                      {denyId === p.id ? (
                        <div className="flex gap-1"><input placeholder="Reason..." value={denyNote} onChange={(e) => setDenyNote(e.target.value)} className="px-2 py-1 border rounded text-slate-900" /><button type="button" onClick={async () => { await respondToPayout(p.id, 'Denied', denyNote); setDenyId(null); setDenyNote(''); await refresh(pin); }} className="px-2 py-1 bg-red-700 text-white rounded font-bold">Submit</button></div>
                      ) : (
                        <button type="button" onClick={() => setDenyId(p.id)} className="px-3 py-1.5 rounded-lg bg-red-100 text-red-700 font-bold flex items-center gap-1"><X className="w-3.5 h-3.5" /> Deny</button>
                      )}
                    </div>
                  ) : (
                    <span className={`px-2.5 py-1 rounded-full font-bold ${p.status === 'Confirmed' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>{p.status}{p.dispute_note ? `: ${p.dispute_note}` : ''}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3">
          <h2 className="font-bold text-slate-900 flex items-center gap-1.5"><Users className="w-4 h-4 text-emerald-700" /> {activeDept?.name} — Breakdown by Level</h2>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase"><tr><th className="p-2.5">Level</th><th className="p-2.5">Registered</th><th className="p-2.5">Paid</th><th className="p-2.5">Unpaid</th><th className="p-2.5">Delivered</th></tr></thead>
            <tbody className="divide-y">
              {levels.map((lvl) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const lvlAll = all.filter((s: any) => s.level === lvl);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const lvlPaid = lvlAll.filter((s: any) => s.payment_status === 'Paid');
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const lvlDeliv = lvlPaid.filter((s: any) => s.print_status === 'Handed to Class Rep');
                return <tr key={lvl} className="text-slate-800"><td className="p-2.5 font-bold">{lvl} Level</td><td className="p-2.5">{lvlAll.length}</td><td className="p-2.5 font-bold text-emerald-700">{lvlPaid.length}</td><td className="p-2.5 text-amber-700">{lvlAll.length - lvlPaid.length}</td><td className="p-2.5 font-semibold text-blue-700">{lvlDeliv.length}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
