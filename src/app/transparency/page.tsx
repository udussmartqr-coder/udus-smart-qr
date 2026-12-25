'use client';

import React, { useState } from 'react';
import { fetchStakeholderDashboardData } from '@/lib/roleAuth';
import { respondToPayout } from '../admin/actions';
import { BarChart3, ShieldCheck, Lock, Wallet, Check, X } from 'lucide-react';

export default function TransparencyPage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [denyId, setDenyId] = useState<string | null>(null);
  const [denyNote, setDenyNote] = useState('');

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await fetchStakeholderDashboardData('sug', pin);
    if (!res.authorized) {
      setErr('Invalid SUG / Executive Auditor PIN.');
      setLoading(false);
      return;
    }
    setData(res);
    setAuth(true);
    setLoading(false);
  }

  async function refresh() {
    const res = await fetchStakeholderDashboardData('sug', pin);
    if (res.authorized) setData(res);
  }

  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={handleUnlock} className="max-w-sm w-full bg-white rounded-2xl p-6 shadow-xl space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <div className="text-center"><h1 className="text-lg font-bold text-slate-900">SUG &amp; Executive Audit Portal</h1><p className="text-xs text-slate-600 mt-1">Enter SUG / Executive Auditor PIN</p></div>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2 rounded text-center">{err}</p>}
          <input type="password" inputMode="numeric" required maxLength={6} placeholder="••••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-slate-50 border-2 border-slate-400 focus:border-emerald-700 rounded-xl text-slate-900 placeholder:text-slate-400 outline-none" />
          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">{loading ? 'Verifying...' : 'Unlock Revenue Audit'}</button>
        </form>
      </main>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paidStudents = (data?.students ?? []).filter((s: any) => s.payment_status === 'Paid');
  const cardPrice = Number(data?.pricing?.card_fee_ngn || 0);
  const sugPct = Number(data?.pricing?.sug_percentage || 0);
  const schoolGross = paidStudents.length * cardPrice;
  const sugEarned = Math.round((schoolGross * sugPct) / 100);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sugPayouts = (data?.payouts ?? []).filter((p: any) => p.recipient_type === 'SUG');

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-emerald-300" /><h1 className="font-bold text-lg">SUG &amp; Executive Transparency Dashboard</h1></div>
          <span className="text-xs bg-emerald-800 px-3 py-1 rounded-full font-semibold">School-Wide Audit</span>
        </div>
      </header>
      <div className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">School-Wide Paid Cards</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{paidStudents.length}</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Card Price / SUG Share</p><p className="text-2xl font-extrabold text-blue-700 mt-1">₦{cardPrice.toLocaleString()} • {sugPct}%</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">School-Wide Gross</p><p className="text-2xl font-extrabold text-slate-800 mt-1">₦{schoolGross.toLocaleString()}</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">SUG Earned ({sugPct}%)</p><p className="text-2xl font-extrabold text-emerald-700 mt-1">₦{sugEarned.toLocaleString()}</p></div>
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Wallet className="w-4 h-4 text-emerald-700" /> Admin Payout Transfers to SUG ({sugPayouts.length})</h2>
          {sugPayouts.length === 0 ? <p className="text-slate-500 py-3">No payout transfers recorded for SUG yet.</p> : (
            <div className="divide-y">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {sugPayouts.map((p: any) => (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900 text-sm">₦{Number(p.amount_ngn).toLocaleString()} <span className="font-normal text-xs text-slate-500">via {p.bank_name} ({p.account_number})</span></p>
                    <p className="font-mono text-slate-500">Tx Ref: {p.transaction_ref} • {new Date(p.created_at).toLocaleDateString()}</p>
                  </div>
                  {p.status === 'Pending' ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" onClick={async () => { await respondToPayout(p.id, 'Confirmed'); await refresh(); }} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Confirm Received</button>
                      {denyId === p.id ? (
                        <div className="flex gap-1"><input placeholder="Reason..." value={denyNote} onChange={(e) => setDenyNote(e.target.value)} className="px-2 py-1 border rounded text-slate-900" /><button type="button" onClick={async () => { await respondToPayout(p.id, 'Denied', denyNote); setDenyId(null); setDenyNote(''); await refresh(); }} className="px-2 py-1 bg-red-700 text-white rounded font-bold">Submit</button></div>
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
          <h2 className="font-bold text-slate-900 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-emerald-700" /> Verified Paid Students by Department</h2>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase"><tr><th className="p-2.5">Department</th><th className="p-2.5">Registered</th><th className="p-2.5">Verified Paid</th></tr></thead>
            <tbody className="divide-y">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.departments ?? []).map((d: any) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const deptAll = (data?.students ?? []).filter((s: any) => s.department_id === d.id);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const deptPaid = deptAll.filter((s: any) => s.payment_status === 'Paid');
                return <tr key={d.id} className="text-slate-800"><td className="p-2.5 font-semibold">{d.name} ({d.code})</td><td className="p-2.5">{deptAll.length}</td><td className="p-2.5 font-bold text-emerald-700">{deptPaid.length}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
