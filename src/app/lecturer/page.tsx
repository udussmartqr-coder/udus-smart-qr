'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  authenticateAndLoadLecturer, addLecturerCourse, deleteLecturerCourse,
  startRegisteredCourseSession, closeMyLectureSession, fetchSessionAttendees,
  buildCourseMatrixRegister,
} from './actions';
import { GraduationCap, Lock, Plus, Trash2, Download, ScanLine, Eye, EyeOff, LogOut, KeyRound } from 'lucide-react';

export default function LecturerPortalPage() {
  const [staffId, setStaffId] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [auth, setAuth] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [banner, setBanner] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);

  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [activeSessionId, setActiveSessionId] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [attendees, setAttendees] = useState<any[]>([]);

  async function refreshDashboard(sId = staffId, p = pin) {
    setLoading(true);
    const res = await authenticateAndLoadLecturer(sId, p);
    setLoading(false);
    if (!res.authorized) {
      setErr(res.error || 'Access denied.');
      return;
    }
    setAuth(true);
    setData(res);
    setErr('');
  }

  async function handleAddCourse(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await addLecturerCourse(staffId, pin, newCode, newTitle);
    setLoading(false);
    if (!res.success) { setErr(res.error || 'Failed'); return; }
    setBanner(`Course ${newCode.toUpperCase()} added to your profile!`);
    setNewCode('');
    setNewTitle('');
    await refreshDashboard();
  }

  async function handleDownloadMatrix(courseCode: string) {
    setLoading(true);
    const res = await buildCourseMatrixRegister(staffId, pin, courseCode);
    setLoading(false);
    if (!res.success) { setErr(res.error || 'Export failed'); return; }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(res.rows);
    XLSX.utils.book_append_sheet(wb, ws, courseCode.replace(/[^A-Z0-9]/gi, '_').slice(0, 30));
    XLSX.writeFile(wb, `${courseCode.replace(/\s+/g, '_')}_Attendance_Register.xlsx`);
  }
  if (!auth) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={(e) => { e.preventDefault(); refreshDashboard(); }} className="max-w-sm w-full bg-white p-6 rounded-2xl shadow-xl space-y-4">
          <GraduationCap className="w-9 h-9 text-emerald-700 mx-auto" />
          <div className="text-center"><h1 className="text-lg font-bold text-slate-900">Course Lecturer Portal</h1><p className="text-xs text-slate-500">Manage registered courses, assistant codes &amp; attendance registers</p></div>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg text-center font-medium">{err}</p>}
          <input type="text" required placeholder="Staff ID (e.g. 001)" value={staffId} onChange={(e) => setStaffId(e.target.value.toUpperCase())} className="w-full px-3.5 py-2.5 border rounded-xl font-mono text-sm uppercase bg-white text-slate-900" />
          <div className="relative">
            <input type={showPin ? 'text' : 'password'} inputMode="numeric" required maxLength={6} placeholder="6-Digit Lecturer PIN" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl font-mono text-sm bg-white text-slate-900" />
            <button type="button" onClick={() => setShowPin((v) => !v)} className="absolute right-3 top-2.5 text-slate-500">{showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
          </div>
          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">{loading ? 'Verifying...' : 'Unlock Lecturer Portal'}</button>
        </form>
      </main>
    );
  }

  // Group all sessions by normalized course_code
  const courseGroups = new Map<string, { code: string; title: string; courseId?: string; sessions: typeof data.sessions }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (data?.courses || []).forEach((c: any) => {
    courseGroups.set(c.course_code, { code: c.course_code, title: c.course_title, courseId: c.id, sessions: [] });
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (data?.sessions || []).forEach((s: any) => {
    if (!courseGroups.has(s.course_code)) {
      courseGroups.set(s.course_code, { code: s.course_code, title: s.course_title, sessions: [] });
    }
    courseGroups.get(s.course_code)!.sessions.push(s);
  });

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-950 text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-emerald-400" />
            <div><h1 className="font-bold text-lg">{data?.lecturer?.full_name}</h1><p className="text-xs text-emerald-300 font-mono">{data?.lecturer?.staff_id} • {data?.lecturer?.departments?.name || 'UDUS Faculty'}</p></div>
          </div>
          <div className="flex gap-2 text-xs font-bold">
            <Link href="/scan" className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5"><ScanLine className="w-4 h-4" /> Open QR Scanner</Link>
            <button onClick={() => { setAuth(false); setPin(''); setData(null); }} className="px-3 py-2 rounded-xl bg-slate-800 text-slate-200 flex items-center gap-1"><LogOut className="w-3.5 h-3.5" /> Lock</button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        {banner && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold">{banner}</div>}
        {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">{err}</div>}

        <form onSubmit={handleAddCourse} className="bg-white p-5 rounded-xl border flex flex-wrap items-end gap-3 text-xs">
          <div className="w-44"><label className="font-bold text-slate-700">Course Code</label><input type="text" required placeholder="e.g. SEN 301" value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} className="w-full mt-1 p-2.5 border rounded-lg font-mono uppercase bg-white text-slate-900" /></div>
          <div className="flex-1 min-w-[200px]"><label className="font-bold text-slate-700">Course Title</label><input type="text" required placeholder="e.g. OBJECT-ORIENTED PROGRAMMING" value={newTitle} onChange={(e) => setNewTitle(e.target.value.toUpperCase())} className="w-full mt-1 p-2.5 border rounded-lg uppercase bg-white text-slate-900" /></div>
          <button type="submit" disabled={loading} className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-bold flex items-center gap-1.5"><Plus className="w-4 h-4" /> Add My Course</button>
        </form>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {Array.from(courseGroups.values()).length === 0 ? (
              <div className="bg-white p-8 rounded-xl border text-center text-xs text-slate-500">Add your first course above (e.g. SEN 301) to start taking attendance.</div>
            ) : Array.from(courseGroups.values()).map((grp) => (
              <div key={grp.code} className="bg-white p-5 rounded-xl border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <h2 className="font-extrabold text-sm text-slate-900">{grp.code} • <span className="font-semibold text-slate-600">{grp.title}</span></h2>
                    <p className="text-[11px] text-slate-500">{grp.sessions.length} Lecture Class(es) Recorded</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                    <button type="button" onClick={async () => { const r = await startRegisteredCourseSession(staffId, pin, grp.code, grp.title); if (r.success) { setBanner(`Started ${grp.code} session! Assistant Code: ${r.session.session_pin}`); await refreshDashboard(); } }} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" /> Start Session</button>
                    {grp.sessions.length > 0 && (
                      <button type="button" onClick={() => handleDownloadMatrix(grp.code)} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white flex items-center gap-1"><Download className="w-3.5 h-3.5" /> Download Register (.xlsx)</button>
                    )}
                    {grp.courseId && grp.sessions.length === 0 && (
                      <button type="button" onClick={async () => { await deleteLecturerCourse(staffId, pin, grp.courseId!); await refreshDashboard(); }} className="px-2 py-1.5 rounded-lg bg-red-100 text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                </div>

                <div className="divide-y text-xs">
                  {grp.sessions.length === 0 ? <p className="text-slate-400 py-2">No lectures held yet. Click &ldquo;Start Session&rdquo; above.</p> : [...grp.sessions].reverse().map((s) => (
                    <div key={s.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-800">{new Date(s.created_at).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })} • <span className="font-mono text-slate-500">{new Date(s.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></p>
                        <p className="font-mono text-[11px] text-slate-500">Assistant Code: <strong>{s.session_pin}</strong> • {s.is_active ? <span className="text-emerald-700 font-bold">OPEN</span> : <span className="text-slate-400">EXPIRED</span>}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-1 rounded">{s.attendeeCount} Present</span>
                        <button type="button" onClick={async () => { setActiveSessionId(s.id); const r = await fetchSessionAttendees(staffId, pin, s.id); setAttendees(r.attendees); }} className="px-2.5 py-1 rounded bg-slate-800 text-white font-bold">View</button>
                        {s.is_active && <button type="button" onClick={async () => { await closeMyLectureSession(staffId, pin, s.id); await refreshDashboard(); }} className="px-2.5 py-1 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1"><Lock className="w-3 h-3" /> End Session</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white p-5 rounded-xl border h-fit space-y-3 text-xs">
            <h3 className="font-bold text-sm text-slate-900">Session Attendees ({attendees.length})</h3>
            {!activeSessionId ? <p className="text-slate-500">Click &ldquo;View&rdquo; on any lecture date to inspect scanned students.</p> : (
              <div className="divide-y max-h-96 overflow-y-auto">
                {attendees.map((a, i) => (
                  <div key={i} className="py-2 flex justify-between">
                    <div><p className="font-bold text-slate-900">{a.students?.full_name}</p><p className="font-mono text-slate-500">{a.students?.admission_number}</p></div>
                    <span className="font-mono text-slate-400">{new Date(a.scanned_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
