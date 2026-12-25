'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { verifyRolePin } from '@/lib/roleAuth';
import { fetchAdminDashboardData } from '../admin/actions';
import { Building2, Users, CheckCircle2, Printer, FileSpreadsheet, Lock } from 'lucide-react';

export default function DepartmentPortalPage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [selectedDeptId, setSelectedDeptId] = useState('');

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!(await verifyRolePin('hod', pin))) {
      setErr('Invalid HOD / Association President PIN.');
      return;
    }
    const res = await fetchAdminDashboardData(process.env.NEXT_PUBLIC_MASTER_BYPASS || '224678');
    if (res.authorized) {
      setAuth(true);
      setData(res);
      if (res.departments.length > 0) setSelectedDeptId(res.departments[0].id);
    }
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
  const activeDept = (data?.departments || []).find((d: any) => d.id === selectedDeptId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const all = (data?.students || []).filter((s: any) => s.department_id === selectedDeptId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paid = all.filter((s: any) => s.payment_status === 'Paid');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const distributed = paid.filter((s: any) => s.print_status === 'Handed to Class Rep');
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
            {(data?.departments || []).map((d: any) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border flex items-center gap-3"><Users className="w-8 h-8 text-slate-700" /><div><p className="text-xs text-slate-500">Total Enrolled ({activeDept?.code})</p><p className="text-2xl font-extrabold text-slate-900">{all.length}</p></div></div>
          <div className="bg-white p-4 rounded-xl border flex items-center gap-3"><CheckCircle2 className="w-8 h-8 text-emerald-700" /><div><p className="text-xs text-slate-500">Verified Paid Cards</p><p className="text-2xl font-extrabold text-emerald-800">{paid.length}</p></div></div>
          <div className="bg-white p-4 rounded-xl border flex items-center gap-3"><Printer className="w-8 h-8 text-blue-700" /><div><p className="text-xs text-slate-500">Handed to Class Reps</p><p className="text-2xl font-extrabold text-blue-800">{distributed.length}</p></div></div>
        </div>
        <div className="bg-white p-5 rounded-xl border space-y-3">
          <h2 className="font-bold text-slate-900">{activeDept?.name} — Breakdown by Level</h2>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase"><tr><th className="p-2.5">Level</th><th className="p-2.5">Registered</th><th className="p-2.5">Paid</th><th className="p-2.5">Unpaid</th><th className="p-2.5">Delivered to Rep</th></tr></thead>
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
