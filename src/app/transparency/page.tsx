'use client';

import React, { useState } from 'react';
import { fetchSugAuditData } from '@/lib/roleAuth';
import { respondToPayout } from '../admin/actions';
import { BarChart3, Lock, CheckCircle2, XCircle, Building2 } from 'lucide-react';

export default function SugTransparencyPage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  async function load(p: string) {
    const res = await fetchSugAuditData(p);
    if (!res.authorized) {
      setErr('Invalid SUG Audit PIN.');
      return;
    }
    setAuth(true);
    setData(res);
    setErr('');
  }

  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={(e) => { e.preventDefault(); load(pin); }} className="max-w-sm w-full bg-white p-6 rounded-2xl space-y-4 shadow-xl">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <div className="text-center">
            <h1 className="text-lg font-bold text-slate-900">SUG Real-Time Audit Portal</h1>
            <p className="text-xs text-slate-500">UDUS SUG – SMART QR ID SOLUTIONS (Dual-Signatory Ledger)</p>
          </div>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2 rounded text-center">{err}</p>}
          <input type="password" inputMode="numeric" required placeholder="••••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-slate-50 border-2 border-slate-400 focus:border-emerald-700 rounded-xl text-slate-900 outline-none" />
          <button type="submit" className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">Unlock SUG Audit Ledger</button>
        </form>
      </main>
    );
  }

  const paid = data?.paidStudents || [];
  const newFee = Number(data?.pricing?.card_fee_ngn ?? 1500);
  const renewalFee = Number(data?.pricing?.renewal_fee_ngn ?? 1000);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const newCount = paid.filter((s: any) => !s.is_returning).length;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renewalCount = paid.filter((s: any) => s.is_returning).length;

  const totalGross = newCount * newFee + renewalCount * renewalFee;
  const techBaseline = newCount * 1050 + renewalCount * 700;
  const sugSurplus = Math.max(0, totalGross - techBaseline);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const byDept: Record<string, { faculty: string; dept: string; newCards: number; renewals: number; gross: number; surplus: number }> = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  paid.forEach((s: any) => {
    const key = `${s.faculties?.code || ''} — ${s.departments?.name || 'Unknown'} (${s.departments?.code || ''})`;
    if (!byDept[key]) byDept[key] = { faculty: s.faculties?.name || '', dept: key, newCards: 0, renewals: 0, gross: 0, surplus: 0 };
    if (s.is_returning) {
      byDept[key].renewals += 1;
      byDept[key].gross += renewalFee;
      byDept[key].surplus += Math.max(0, renewalFee - 700);
    } else {
      byDept[key].newCards += 1;
      byDept[key].gross += newFee;
      byDept[key].surplus += Math.max(0, newFee - 1050);
    }
  });
  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-950 text-white px-6 py-4 shadow">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-400" />
            <div>
              <h1 className="font-bold text-lg">SUG Real-Time Audit &amp; Surplus Ledger</h1>
              <p className="text-xs text-emerald-300">Joint Account: UDUS SUG – SMART QR ID SOLUTIONS • Session: {data?.pricing?.active_session}</p>
            </div>
          </div>
          <span className="text-xs bg-emerald-800 px-3 py-1.5 rounded-full font-mono">New: ₦{newFee.toLocaleString()} • Renewal: ₦{renewalFee.toLocaleString()}</span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border"><p className="text-xs text-slate-500">Total Verified Paid Students</p><p className="text-2xl font-extrabold text-slate-900">{paid.length.toLocaleString()}</p><p className="text-[11px] text-slate-500 mt-0.5">{newCount} New • {renewalCount} Renewals</p></div>
          <div className="bg-white p-5 rounded-xl border"><p className="text-xs text-slate-500">Total Gross Collections</p><p className="text-2xl font-extrabold text-slate-900">₦{totalGross.toLocaleString()}</p></div>
          <div className="bg-white p-5 rounded-xl border"><p className="text-xs text-slate-500">Technical Baseline (₦1,050 / ₦700)</p><p className="text-2xl font-extrabold text-slate-700">₦{techBaseline.toLocaleString()}</p></div>
          <div className="bg-emerald-900 text-white p-5 rounded-xl border border-emerald-700"><p className="text-xs text-emerald-300 font-semibold">100% SUG Surplus Allocation</p><p className="text-2xl font-extrabold">₦{sugSurplus.toLocaleString()}</p><p className="text-[11px] text-emerald-200 mt-0.5">Controlled by SUG Executive Council</p></div>
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Building2 className="w-4 h-4 text-emerald-700" /> Revenue &amp; Surplus Origin Breakdown (Every Faculty &amp; Department)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b text-slate-700">
                <tr><th className="p-2">Faculty &amp; Department</th><th className="p-2">New Cards</th><th className="p-2">Renewals</th><th className="p-2">Gross Paid</th><th className="p-2">SUG Surplus</th></tr>
              </thead>
              <tbody className="divide-y text-slate-800">
                {Object.values(byDept).map((row) => (
                  <tr key={row.dept}>
                    <td className="p-2 font-bold">{row.dept}</td>
                    <td className="p-2">{row.newCards}</td>
                    <td className="p-2">{row.renewals}</td>
                    <td className="p-2 font-semibold">₦{row.gross.toLocaleString()}</td>
                    <td className="p-2 font-extrabold text-emerald-700">₦{row.surplus.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
          <h2 className="font-bold text-sm text-slate-900">Disbursements from Joint Account (Confirm / Deny Receipt)</h2>
          <input type="text" placeholder="Optional dispute/audit note if denying..." value={note} onChange={(e) => setNote(e.target.value)} className="w-full p-2 border rounded bg-white text-slate-900" />
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {(data?.payouts || []).map((p: any) => (
            <div key={p.id} className="p-3 border rounded-xl flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-bold text-slate-900">₦{Number(p.amount_ngn).toLocaleString()} → {p.bank_name} ({p.account_number})</p><p className="font-mono text-slate-500">Ref: {p.transaction_ref} • Status: <strong>{p.status}</strong></p></div>
              {p.status === 'Pending' && (
                <div className="flex gap-2">
                  <button onClick={async () => { await respondToPayout(p.id, 'Confirmed'); await load(pin); }} className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Confirm Received</button>
                  <button onClick={async () => { await respondToPayout(p.id, 'Denied', note); await load(pin); }} className="px-3 py-1.5 bg-red-600 text-white rounded-lg font-bold flex items-center gap-1"><XCircle className="w-3.5 h-3.5" /> Deny</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
