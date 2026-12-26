'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { fetchSugAuditData } from '@/lib/roleAuth';
import { respondToPayout } from '../admin/actions';
import { BarChart3, Lock, CheckCircle2, XCircle, Building2, Download, TrendingUp, Layers, RefreshCw } from 'lucide-react';

export default function SugTransparencyPage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [deptSearch, setDeptSearch] = useState('');

  async function load(p: string) {
    const res = await fetchSugAuditData(p);
    if (!res.authorized) { setErr('Invalid SUG Audit PIN.'); return; }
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
  const confirmedDisbursed = (data?.payouts || []).filter((p: any) => p.status === 'Confirmed').reduce((sum: number, p: any) => sum + Number(p.amount_ngn || 0), 0);
  const netPayableBalance = Math.max(0, sugSurplus - confirmedDisbursed);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const byDept: Record<string, { dept: string; newCards: number; renewals: number; gross: number; surplus: number }> = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  paid.forEach((s: any) => {
    const key = `${s.faculties?.code || ''} — ${s.departments?.name || 'Unknown'} (${s.departments?.code || ''})`;
    if (!byDept[key]) byDept[key] = { dept: key, newCards: 0, renewals: 0, gross: 0, surplus: 0 };
    if (s.is_returning) { byDept[key].renewals += 1; byDept[key].gross += renewalFee; byDept[key].surplus += Math.max(0, renewalFee - 700); }
    else { byDept[key].newCards += 1; byDept[key].gross += newFee; byDept[key].surplus += Math.max(0, newFee - 1050); }
  });

  const deptList = Object.values(byDept).sort((a, b) => b.gross - a.gross);
  const filteredDepts = deptList.filter((d) => !deptSearch.trim() || d.dept.toLowerCase().includes(deptSearch.toLowerCase()));
  function exportSugAuditExcel() {
    const wb = XLSX.utils.book_new();
    const deptRows = deptList.map((d) => ({
      Faculty_and_Department: d.dept,
      New_Cards: d.newCards,
      Renewals: d.renewals,
      Gross_Paid_NGN: d.gross,
      SUG_Surplus_NGN: d.surplus,
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const batchRows = (data?.batches || []).map((b: any) => ({
      Batch_Code: b.batch_code,
      Class_Rep: b.class_rep_name,
      Department: b.departments?.code || '',
      Level: b.level,
      Students: b.student_count,
      Gross_NGN: b.gross_amount_ngn,
      SUG_Surplus_NGN: b.sug_commission_ngn,
      Date: new Date(b.created_at).toLocaleDateString('en-GB'),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(deptRows), 'SUG_Department_Breakdown');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(batchRows), 'Verified_Batches');
    XLSX.writeFile(wb, `UDUS_SUG_Audit_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  const adoptionPct = Math.min(100, Math.round((paid.length / 23500) * 1000) / 10);

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-950 text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-400" />
            <div>
              <h1 className="font-bold text-lg">SUG Real-Time Audit &amp; Surplus Ledger</h1>
              <p className="text-xs text-emerald-300">Joint Account: UDUS SUG – SMART QR ID SOLUTIONS • Session: {data?.pricing?.active_session}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <button type="button" onClick={() => load(pin)} className="px-3 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-700 flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
            <button type="button" onClick={exportSugAuditExcel} className="px-3.5 py-2 rounded-xl bg-white text-emerald-950 flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Export Audit (.xlsx)</button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border space-y-1">
            <p className="text-xs text-slate-500 flex items-center justify-between"><span>Verified Paid Students</span><TrendingUp className="w-4 h-4 text-emerald-600" /></p>
            <p className="text-2xl font-extrabold text-slate-900">{paid.length.toLocaleString()} <span className="text-xs font-normal text-slate-500">/ 23,500</span></p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden"><div className="bg-emerald-600 h-full" style={{ width: `${Math.max(2, adoptionPct)}%` }} /></div>
            <p className="text-[11px] text-slate-500">{newCount} New • {renewalCount} Renewals ({adoptionPct}% Campus)</p>
          </div>
          <div className="bg-white p-5 rounded-xl border space-y-1">
            <p className="text-xs text-slate-500">Total Gross Collections</p>
            <p className="text-2xl font-extrabold text-slate-900">₦{totalGross.toLocaleString()}</p>
            <p className="text-[11px] text-slate-500">Tech Baseline: ₦{techBaseline.toLocaleString()}</p>
          </div>
          <div className="bg-white p-5 rounded-xl border space-y-1">
            <p className="text-xs text-slate-500">Total SUG Surplus Earned</p>
            <p className="text-2xl font-extrabold text-emerald-700">₦{sugSurplus.toLocaleString()}</p>
            <p className="text-[11px] text-slate-500">Disbursed: ₦{confirmedDisbursed.toLocaleString()}</p>
          </div>
          <div className="bg-emerald-900 text-white p-5 rounded-xl border border-emerald-700 space-y-1">
            <p className="text-xs text-emerald-300 font-semibold">Net SUG Balance Available</p>
            <p className="text-2xl font-extrabold">₦{netPayableBalance.toLocaleString()}</p>
            <p className="text-[11px] text-emerald-200">Disbursed on SUG Schedule</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Building2 className="w-4 h-4 text-emerald-700" /> Revenue Origin by Faculty &amp; Department ({filteredDepts.length})</h2>
              <input type="text" placeholder="Search department..." value={deptSearch} onChange={(e) => setDeptSearch(e.target.value)} className="px-3 py-1.5 border rounded-lg bg-white text-slate-900 w-52" />
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {filteredDepts.map((row) => {
                const sharePct = totalGross > 0 ? Math.round((row.gross / totalGross) * 100) : 0;
                return (
                  <div key={row.dept} className="p-3 rounded-xl bg-slate-50 border space-y-1.5">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <p className="font-bold text-slate-900">{row.dept}</p>
                      <span className="font-extrabold text-emerald-700">SUG Surplus: ₦{row.surplus.toLocaleString()}</span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden"><div className="bg-emerald-600 h-full" style={{ width: `${Math.max(4, sharePct)}%` }} /></div>
                    <p className="text-[11px] text-slate-600 flex justify-between"><span>{row.newCards} New • {row.renewals} Renewals</span><span>Gross: ₦{row.gross.toLocaleString()} ({sharePct}% of campus)</span></p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border space-y-3 text-xs h-fit">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Layers className="w-4 h-4 text-emerald-700" /> Recent Verified Batches</h2>
            <div className="divide-y max-h-96 overflow-y-auto">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.batches || []).map((b: any) => (
                <div key={b.id} className="py-2.5 space-y-0.5">
                  <div className="flex justify-between font-bold text-slate-900"><span>{b.departments?.code} ({b.level}L) • {b.student_count} Cards</span><span className="text-emerald-700">+₦{Number(b.sug_commission_ngn || 0).toLocaleString()}</span></div>
                  <p className="text-slate-500">Rep: {b.class_rep_name} • {new Date(b.created_at).toLocaleDateString('en-GB')}</p>
                </div>
              ))}
            </div>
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
