'use client';

import React, { useState } from 'react';
import { verifyRolePin } from '@/lib/roleAuth';
import { fetchAdminDashboardData } from '../admin/actions';
import { BarChart3, ShieldCheck, Lock } from 'lucide-react';

export default function TransparencyPage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!(await verifyRolePin('sug', pin))) {
      setErr('Invalid SUG / Executive Auditor PIN.');
      return;
    }
    const res = await fetchAdminDashboardData('224678');
    if (res.authorized) { setAuth(true); setData(res); }
  }

  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={handleUnlock} className="max-w-sm w-full bg-white rounded-2xl p-6 shadow-xl space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <div className="text-center">
            <h1 className="text-lg font-bold text-slate-900">SUG &amp; Executive Audit Portal</h1>
            <p className="text-xs text-slate-600 mt-1">Enter SUG / Executive Auditor PIN</p>
          </div>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2 rounded text-center">{err}</p>}
          <input type="password" inputMode="numeric" required maxLength={6} placeholder="••••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-slate-50 border-2 border-slate-400 focus:border-emerald-700 rounded-xl text-slate-900 placeholder:text-slate-400 outline-none" />
          <button type="submit" className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">Unlock Revenue Audit</button>
        </form>
      </main>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paidStudents = (data?.students || []).filter((s: any) => s.payment_status === 'Paid');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const totals = (data?.batches || []).reduce((acc: any, b: any) => ({
    gross: acc.gross + Number(b.gross_amount_ngn || 0),
    rep: acc.rep + Number(b.rep_commission_ngn || 0),
    sug: acc.sug + Number(b.sug_commission_ngn || 0),
  }), { gross: 0, rep: 0, sug: 0 });

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-emerald-300" /><h1 className="font-bold text-lg">SUG &amp; Executive Transparency Dashboard</h1></div>
          <span className="text-xs bg-emerald-800 px-3 py-1 rounded-full font-semibold">Verified Audit Feed</span>
        </div>
      </header>
      <div className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Total Verified Paid Cards</p><p className="text-2xl font-extrabold text-emerald-800 mt-1">{paidStudents.length}</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Gross Collections</p><p className="text-2xl font-extrabold text-slate-900 mt-1">₦{totals.gross.toLocaleString()}</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">Class Rep Share</p><p className="text-2xl font-extrabold text-amber-700 mt-1">₦{totals.rep.toLocaleString()}</p></div>
          <div className="bg-white p-4 rounded-xl border"><p className="text-xs text-slate-500">SUG Revenue Share</p><p className="text-2xl font-extrabold text-blue-700 mt-1">₦{totals.sug.toLocaleString()}</p></div>
        </div>
        <div className="bg-white p-5 rounded-xl border space-y-3">
          <h2 className="font-bold text-slate-900 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-emerald-700" /> Verified Paid Students by Department</h2>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase"><tr><th className="p-2.5">Department</th><th className="p-2.5">Registered</th><th className="p-2.5">Verified Paid</th></tr></thead>
            <tbody className="divide-y">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.departments || []).map((d: any) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const deptAll = (data?.students || []).filter((s: any) => s.department_id === d.id);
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
