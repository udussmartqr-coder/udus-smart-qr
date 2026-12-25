'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { fetchClearanceCourses, computeCourseEligibility } from './actions';
import { FileSpreadsheet, Lock, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';

export default function ExamClearancePage() {
  const [pin, setPin] = useState('');
  const [auth, setAuth] = useState(false);
  const [loading, setLoading] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [meta, setMeta] = useState<{ courses: any[]; departments: any[] }>({ courses: [], departments: [] });
  const [selectedCourse, setSelectedCourse] = useState('');
  const [homeDept, setHomeDept] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [report, setReport] = useState<{ totalSessions: number; rows: any[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetchClearanceCourses(pin);
    if (!res.authorized) setErr('Access Denied: Invalid Exam Officer / Admin PIN.');
    else {
      setAuth(true);
      setMeta({ courses: res.courses, departments: res.departments });
      if (res.courses.length > 0) setSelectedCourse(res.courses[0].course_code);
      if (res.departments.length > 0) setHomeDept(res.departments[0].id);
    }
    setLoading(false);
  }

  async function handleGenerate() {
    if (!selectedCourse) return;
    setLoading(true);
    setErr(null);
    const res = await computeCourseEligibility(pin, selectedCourse, homeDept);
    if (!res.success) setErr(res.error);
    else setReport({ totalSessions: res.totalSessions, rows: res.rows });
    setLoading(false);
  }

  function handleExportExcel() {
    if (!report) return;
    const sheetRows = report.rows.map((r, idx) => ({
      'S/N': idx + 1,
      'ADMISSION NUMBER': r.admission_number,
      'FULL NAME': r.full_name,
      DEPARTMENT: r.department_code,
      LEVEL: r.level,
      CATEGORY: r.is_carryover ? 'CARRYOVER / BORROWED' : 'HOME DEPT',
      'SESSIONS ATTENDED': r.attended,
      'TOTAL SESSIONS HELD': r.total_sessions,
      'ATTENDANCE (%)': `${r.percentage}%`,
      'EXAM CLEARANCE STATUS': r.status,
    }));

    const ws = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `${selectedCourse}_Eligibility`);
    XLSX.writeFile(wb, `UDUS_${selectedCourse}_Exam_Clearance.xlsx`);
  }
  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={handleUnlock} className="max-w-sm w-full bg-white rounded-2xl p-6 shadow-xl space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <h1 className="text-lg font-bold text-center text-slate-900">HOD &amp; Exam Officer Portal</h1>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2 rounded text-center">{err}</p>}
          <input type="password" required placeholder="••••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest font-mono py-3 border rounded-xl text-slate-900" />
          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">Unlock Clearance Portal</button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-emerald-300" /><h1 className="font-bold text-lg">Exam Officer 75% Clearance Portal</h1></div>
          <a href="/transparency" className="text-xs bg-emerald-800 px-3 py-1.5 rounded-lg font-semibold">SUG &amp; Revenue Audit →</a>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
        <div className="bg-white p-5 rounded-xl border flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-bold text-slate-600 mb-1">Course Code</label>
            <select value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm text-slate-900 font-mono">
              {meta.courses.map((c) => <option key={c.course_code} value={c.course_code}>{c.course_code} ({c.sessionCount} sessions)</option>)}
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-bold text-slate-600 mb-1">Host Department (Tags Carryover/Borrowed)</label>
            <select value={homeDept} onChange={(e) => setHomeDept(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm text-slate-900">
              {meta.departments.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
            </select>
          </div>
          <button type="button" onClick={handleGenerate} disabled={loading} className="px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-bold">Compute 75% Eligibility</button>
        </div>

        {err && <p className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{err}</p>}

        {report && (
          <div className="bg-white p-5 rounded-xl border space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">{selectedCourse} — Attendance &amp; Exam Eligibility ({report.rows.length} Students)</h2>
                <p className="text-xs text-slate-500">Total Lecture Sessions Held: <strong>{report.totalSessions}</strong> • Cutoff: <strong>75.0%</strong></p>
              </div>
              <button type="button" onClick={handleExportExcel} className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4" /> Export Excel (.xlsx)
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-600 uppercase">
                  <tr>
                    <th className="p-2.5">Admission No</th><th className="p-2.5">Full Name</th><th className="p-2.5">Dept / Tag</th>
                    <th className="p-2.5">Attended</th><th className="p-2.5">Percentage</th><th className="p-2.5">Clearance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {report.rows.map((r) => (
                    <tr key={r.admission_number} className="text-slate-800">
                      <td className="p-2.5 font-mono font-bold">{r.admission_number}</td>
                      <td className="p-2.5 font-semibold">{r.full_name}</td>
                      <td className="p-2.5">
                        {r.department_code} ({r.level}L){' '}
                        {r.is_carryover && <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">CARRYOVER/BORROWED</span>}
                      </td>
                      <td className="p-2.5 font-mono">{r.attended} / {r.total_sessions}</td>
                      <td className="p-2.5 font-bold">{r.percentage}%</td>
                      <td className="p-2.5">
                        {r.percentage >= 75 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold"><CheckCircle2 className="w-3.5 h-3.5" /> CLEARED (&gt;=75%)</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-700 font-bold"><XCircle className="w-3.5 h-3.5" /> NOT CLEARED (&lt;75%)</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
