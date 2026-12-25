'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  authenticateLecturer,
  fetchMyLecturerSessions,
  fetchSessionAttendees,
  closeMyLectureSession,
} from './actions';
import { GraduationCap, QrCode, Users, Lock, Eye, LogOut } from 'lucide-react';

export default function LecturerDashboardPage() {
  const [staffId, setStaffId] = useState('');
  const [pin, setPin] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [lecturer, setLecturer] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sessions, setSessions] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedSession, setSelectedSession] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [attendees, setAttendees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const auth = await authenticateLecturer(staffId, pin);
    if (!auth.success) {
      setErr(auth.error);
      setLoading(false);
      return;
    }
    setLecturer(auth.lecturer);
    const res = await fetchMyLecturerSessions(auth.lecturer.id, staffId, pin);
    if (res.success) setSessions(res.sessions);
    setLoading(false);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function handleInspect(sess: any) {
    setSelectedSession(sess);
    const res = await fetchSessionAttendees(sess.id);
    if (res.success) setAttendees(res.attendees);
  }

  async function handleClosePin(sessionId: string) {
    if (!lecturer) return;
    await closeMyLectureSession(sessionId, lecturer.id);
    const res = await fetchMyLecturerSessions(lecturer.id, staffId, pin);
    if (res.success) setSessions(res.sessions);
    if (selectedSession?.id === sessionId) {
      setSelectedSession({ ...selectedSession, is_active: false });
    }
  }
  if (!lecturer) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="max-w-sm w-full bg-white rounded-2xl p-6 shadow-xl space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <div className="text-center">
            <h1 className="text-lg font-bold text-slate-900">Lecturer Personal Portal</h1>
            <p className="text-xs text-slate-500 mt-1">Sign in with your Staff ID &amp; 6-Digit Personal PIN</p>
          </div>
          {err && <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg text-center font-medium">{err}</p>}
          <input type="text" required placeholder="Staff ID (e.g. UDUS-LEC-01)" value={staffId} onChange={(e) => setStaffId(e.target.value.toUpperCase())} className="w-full px-3.5 py-2.5 border rounded-xl font-mono text-sm uppercase text-slate-900" />
          <input type="password" required maxLength={6} placeholder="Personal 6-Digit PIN" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-xl tracking-widest font-mono py-2.5 border rounded-xl text-slate-900" />
          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm">
            {loading ? 'Verifying...' : 'Access My Attendance'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-emerald-300" />
            <div>
              <h1 className="font-bold text-lg leading-tight">{lecturer.full_name}</h1>
              <p className="text-xs text-emerald-200 font-mono">{lecturer.staff_id} • Personal Attendance Ledger</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/scan" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center gap-1.5">
              <QrCode className="w-4 h-4" /> Start QR Session
            </Link>
            <button type="button" onClick={() => { setLecturer(null); setPin(''); }} className="px-3 py-2 rounded-lg bg-emerald-950 text-xs font-semibold flex items-center gap-1">
              <LogOut className="w-3.5 h-3.5" /> Lock
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border space-y-3">
          <h2 className="font-bold text-slate-900">My Recorded Lecture Sessions ({sessions.length})</h2>
          <p className="text-xs text-slate-500">Co-taught courses automatically merge into the Exam Officer&apos;s 75% Clearance calculation.</p>
          <div className="divide-y">
            {sessions.map((s) => (
              <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-bold text-slate-900">{s.course_code} <span className="font-normal text-slate-500">• {s.course_title}</span></p>
                  <p className="text-xs text-slate-500 font-mono">
                    Class PIN: {s.session_pin} • {new Date(s.created_at).toLocaleDateString()} •{' '}
                    <span className={s.is_active ? 'text-emerald-700 font-bold' : 'text-slate-400'}>{s.is_active ? 'OPEN' : 'CLOSED'}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {s.attendeeCount}
                  </span>
                  <button type="button" onClick={() => handleInspect(s)} className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" /> View
                  </button>
                  {s.is_active && (
                    <button type="button" onClick={() => handleClosePin(s.id)} className="px-2.5 py-1.5 rounded-lg bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Close PIN
                    </button>
                  )}
                </div>
              </div>
            ))}
            {sessions.length === 0 && <p className="text-sm text-slate-500 py-6 text-center">No lecture sessions started under your Staff ID yet.</p>}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3 h-fit">
          <h3 className="font-bold text-slate-900">
            {selectedSession ? `${selectedSession.course_code} Attendees (${attendees.length})` : 'Session Attendee List'}
          </h3>
          {!selectedSession ? (
            <p className="text-xs text-slate-500 py-8 text-center">Click &ldquo;View&rdquo; on any of your sessions to inspect scanned students.</p>
          ) : (
            <div className="divide-y max-h-96 overflow-y-auto text-xs">
              {attendees.map((a, idx) => (
                <div key={a.id} className="py-2 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-900">{idx + 1}. {a.students?.full_name}</p>
                    <p className="font-mono text-slate-500">{a.students?.admission_number} • {a.students?.departments?.code}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">{new Date(a.scanned_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              ))}
              {attendees.length === 0 && <p className="text-slate-500 py-4 text-center">No synced scans for this session yet.</p>}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
