'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { lookupStudentStatus } from './actions';
import { Search, CheckCircle2, AlertTriangle, CreditCard, BookOpen } from 'lucide-react';

export default function StudentStatusPage() {
  const [adm, setAdm] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [resData, setResData] = useState<any>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await lookupStudentStatus(adm);
    setLoading(false);
    if (!res.success) {
      setErr(res.error);
      setResData(null);
      return;
    }
    setResData(res);
  }

  const st = resData?.student;

  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-3">
          <h1 className="text-lg font-bold text-slate-900">Student Card &amp; 75% Attendance Status</h1>
          <p className="text-xs text-slate-500">Check payment verification, physical card print progress, and exam clearance eligibility.</p>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input type="text" required placeholder="Admission Number (e.g. 2210204015)" value={adm} onChange={(e) => setAdm(e.target.value.toUpperCase())} className="flex-1 px-3.5 py-2.5 border rounded-xl font-mono text-sm uppercase bg-white text-slate-900" />
            <button type="submit" disabled={loading} className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5">
              <Search className="w-4 h-4" /> {loading ? 'Checking...' : 'Check'}
            </button>
          </form>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg font-medium">{err}</p>}
        </div>

        {st && (
          <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-5">
            <div className="flex items-center gap-4 border-b pb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={st.passport_url} alt="" className="w-16 h-20 object-cover rounded-lg border" />
              <div>
                <h2 className="font-extrabold text-slate-900">{st.full_name}</h2>
                <p className="text-xs font-mono text-slate-600">{st.admission_number} • {st.departments?.code} ({st.level}L) • V{st.card_version}</p>
                <p className="text-xs font-mono text-slate-500 mt-0.5">Ref Code: <strong>{st.reference_code}</strong></p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${st.payment_status === 'Paid' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                <p className="font-semibold">Payment Status</p>
                <p className="text-base font-extrabold mt-0.5 flex items-center gap-1">
                  {st.payment_status === 'Paid' ? <CheckCircle2 className="w-4 h-4 text-emerald-700" /> : <AlertTriangle className="w-4 h-4 text-amber-700" />} {st.payment_status}
                </p>
              </div>
              <div className="p-3 rounded-xl border bg-slate-50 text-slate-900">
                <p className="font-semibold text-slate-500">Card Print Stage</p>
                <p className="text-sm font-extrabold mt-1">{st.print_status}</p>
              </div>
            </div>

            {st.payment_status !== 'Paid' && (
              <Link href="/register" className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5">
                <CreditCard className="w-4 h-4" /> Pay Online / Renew Now
              </Link>
            )}

            <div className="space-y-2 text-xs">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-emerald-700" /> My Course Attendance ({resData.courses.length})</h3>
              {resData.courses.length === 0 ? <p className="text-slate-500">No lecture scans recorded yet.</p> : (
                <div className="divide-y border rounded-xl">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {resData.courses.map((c: any) => (
                    <div key={c.code} className="p-3 flex items-center justify-between">
                      <div><p className="font-bold text-slate-900">{c.code} <span className="font-normal text-slate-500">• {c.title}</span></p><p className="text-slate-500">{c.attended} of {c.total} classes attended</p></div>
                      <span className={`px-2.5 py-1 rounded-full font-bold ${c.cleared ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>{c.pct}% {c.cleared ? '• CLEARED' : '• <75%'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
