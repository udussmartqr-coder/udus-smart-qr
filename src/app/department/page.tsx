import React from 'react';
import Link from 'next/link';
import { getSupabaseAdmin } from '@/lib/supabase';
import { Building2, Users, CheckCircle2, Printer, FileSpreadsheet } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface DeptPageProps {
  searchParams: Promise<{ dept?: string }>;
}

export default async function DepartmentPortalPage({ searchParams }: DeptPageProps) {
  const params = await searchParams;
  const supabase = getSupabaseAdmin();

  const { data: departments } = await supabase
    .from('departments')
    .select('id, code, name, faculties(code, name)')
    .order('name');

  const selectedDeptId = params.dept || departments?.[0]?.id || '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const activeDept: any = (departments || []).find((d) => d.id === selectedDeptId);

  const { data: students } = selectedDeptId
    ? await supabase
        .from('students')
        .select('id, admission_number, full_name, level, payment_status, print_status')
        .eq('department_id', selectedDeptId)
        .order('level', { ascending: true })
    : { data: [] };

  const all = students || [];
  const paid = all.filter((s) => s.payment_status === 'Paid');
  const distributed = paid.filter((s) => s.print_status === 'Handed to Class Rep');
  const levels = Array.from({ length: 5 }, (_, i) => (i + 1) * 100);

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-6 h-6 text-emerald-300" />
            <div>
              <h1 className="font-bold text-lg leading-tight">HOD &amp; Departmental President Portal</h1>
              <p className="text-xs text-emerald-200">NACOS • NIMELSSA • LAWSA • All UDUS Departmental Chapters</p>
            </div>
          </div>
          <Link href="/clearance" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4" /> Exam Officer 75% Export
          </Link>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        <form method="GET" className="bg-white p-4 rounded-xl border flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-xs font-bold text-slate-600 mb-1">Select Department / Association Chapter</label>
            <select name="dept" defaultValue={selectedDeptId} className="w-full px-3 py-2 border rounded-lg text-sm text-slate-900">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(departments || []).map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code}) — {d.faculties?.code}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-bold">Load Chapter Data</button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-4 rounded-xl border flex items-center gap-3">
            <Users className="w-8 h-8 text-slate-700" />
            <div><p className="text-xs text-slate-500">Total Enrolled ({activeDept?.code})</p><p className="text-2xl font-extrabold text-slate-900">{all.length}</p></div>
          </div>
          <div className="bg-white p-4 rounded-xl border flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-700" />
            <div><p className="text-xs text-slate-500">Verified Paid Cards</p><p className="text-2xl font-extrabold text-emerald-800">{paid.length}</p></div>
          </div>
          <div className="bg-white p-4 rounded-xl border flex items-center gap-3">
            <Printer className="w-8 h-8 text-blue-700" />
            <div><p className="text-xs text-slate-500">Handed to Class Reps</p><p className="text-2xl font-extrabold text-blue-800">{distributed.length}</p></div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3">
          <h2 className="font-bold text-slate-900">{activeDept?.name} — Breakdown by Level</h2>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600 uppercase">
              <tr><th className="p-2.5">Level</th><th className="p-2.5">Registered</th><th className="p-2.5">Paid</th><th className="p-2.5">Unpaid</th><th className="p-2.5">Delivered to Rep</th></tr>
            </thead>
            <tbody className="divide-y">
              {levels.map((lvl) => {
                const lvlAll = all.filter((s) => s.level === lvl);
                const lvlPaid = lvlAll.filter((s) => s.payment_status === 'Paid');
                const lvlDeliv = lvlPaid.filter((s) => s.print_status === 'Handed to Class Rep');
                return (
                  <tr key={lvl} className="text-slate-800">
                    <td className="p-2.5 font-bold">{lvl} Level</td>
                    <td className="p-2.5">{lvlAll.length}</td>
                    <td className="p-2.5 font-bold text-emerald-700">{lvlPaid.length}</td>
                    <td className="p-2.5 text-amber-700">{lvlAll.length - lvlPaid.length}</td>
                    <td className="p-2.5 font-semibold text-blue-700">{lvlDeliv.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
