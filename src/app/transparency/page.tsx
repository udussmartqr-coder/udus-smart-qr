import React from 'react';
import { getSupabaseAdmin } from '@/lib/supabase';
import { BarChart3, ShieldCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function TransparencyPage() {
  const supabase = getSupabaseAdmin();

  const [{ data: departments }, { data: students }, { data: batches }] = await Promise.all([
    supabase.from('departments').select('id, code, name, faculties(code, name)').order('name'),
    supabase.from('students').select('department_id, payment_status'),
    supabase.from('remittance_batches').select('student_count, gross_amount_ngn, rep_commission_ngn, sug_commission_ngn, net_remitted_ngn'),
  ]);

  const paidStudents = (students || []).filter((s) => s.payment_status === 'Paid');
  const totals = (batches || []).reduce(
    (acc, b) => ({
      cards: acc.cards + Number(b.student_count || 0),
      gross: acc.gross + Number(b.gross_amount_ngn || 0),
      rep: acc.rep + Number(b.rep_commission_ngn || 0),
      sug: acc.sug + Number(b.sug_commission_ngn || 0),
      net: acc.net + Number(b.net_remitted_ngn || 0),
    }),
    { cards: 0, gross: 0, rep: 0, sug: 0, net: 0 }
  );

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-emerald-300" /><h1 className="font-bold text-lg">SUG &amp; Executive Transparency Dashboard</h1></div>
          <span className="text-xs bg-emerald-800 px-3 py-1 rounded-full font-semibold">Live Audit Feed</span>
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
            <thead className="bg-slate-50 border-b text-slate-600 uppercase">
              <tr><th className="p-2.5">Faculty</th><th className="p-2.5">Department</th><th className="p-2.5">Registered</th><th className="p-2.5">Verified Paid</th></tr>
            </thead>
            <tbody className="divide-y">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(departments || []).map((d: any) => {
                const deptAll = (students || []).filter((s) => s.department_id === d.id);
                const deptPaid = deptAll.filter((s) => s.payment_status === 'Paid');
                return (
                  <tr key={d.id} className="text-slate-800">
                    <td className="p-2.5 font-mono">{d.faculties?.code}</td>
                    <td className="p-2.5 font-semibold">{d.name} ({d.code})</td>
                    <td className="p-2.5">{deptAll.length}</td>
                    <td className="p-2.5 font-bold text-emerald-700">{deptPaid.length}</td>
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
