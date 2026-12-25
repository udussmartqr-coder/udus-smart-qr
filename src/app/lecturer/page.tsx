'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { searchLecturerSessions, fetchSessionAttendees, closeLectureSession } from './actions';
import { GraduationCap, Search, QrCode, Users, Lock, Eye } from 'lucide-react';

export default function LecturerDashboardPage() {
  const [query, setQuery] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sessions, setSessions] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedSession, setSelectedSession] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [attendees, setAttendees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadSessions(q = '') {
    setLoading(true);
    const res = await searchLecturerSessions(q);
    if (res.success) setSessions(res.sessions);
    setLoading(false);
  }

  useEffect(() => {
    loadSessions();
  }, []);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function handleInspect(sess: any) {
    setSelectedSession(sess);
    const res = await fetchSessionAttendees(sess.id);
    if (res.success) setAttendees(res.attendees);
  }

  async function handleClosePin(sessionId: string) {
    await closeLectureSession(sessionId);
    await loadSessions(query);
    if (selectedSession?.id === sessionId) {
      setSelectedSession({ ...selectedSession, is_active: false });
    }
  }
  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-emerald-300" />
            <div>
              <h1 className="font-bold text-lg leading-tight">Lecturer Attendance Portal</h1>
              <p className="text-xs text-emerald-200">Manage lecture sessions, PINs &amp; student attendance logs</p>
            </div>
          </div>
          <Link href="/scan" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center gap-1.5">
            <QrCode className="w-4 h-4" /> Start New QR Scan Session
          </Link>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        <form onSubmit={(e) => { e.preventDefault(); loadSessions(query); }} className="bg-white p-4 rounded-xl border flex gap-2">
          <input type="text" placeholder="Search by Course Code (e.g. GST201) or Lecturer Name..." value={query} onChange={(e) => setQuery(e.target.value)} className="flex-1 px-3.5 py-2 border rounded-lg text-sm text-slate-900" />
          <button type="submit" disabled={loading} className="px-4 py-2 bg-emerald-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5">
            <Search className="w-4 h-4" /> Filter Sessions
          </button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border space-y-3">
            <h2 className="font-bold text-slate-900">Recorded Lecture Sessions ({sessions.length})</h2>
            <div className="divide-y">
              {sessions.map((s) => (
                <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">{s.course_code} <span className="font-normal text-slate-500">• {s.lecturer_name}</span></p>
                    <p className="text-xs text-slate-500 font-mono">
                      PIN: {s.session_pin} • {new Date(s.created_at).toLocaleDateString()} •{' '}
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
              {sessions.length === 0 && <p className="text-sm text-slate-500 py-6 text-center">No lecture sessions found.</p>}
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border space-y-3 h-fit">
            <h3 className="font-bold text-slate-900">
              {selectedSession ? `${selectedSession.course_code} Attendees (${attendees.length})` : 'Session Attendee List'}
            </h3>
            {!selectedSession ? (
              <p className="text-xs text-slate-500 py-8 text-center">Click &ldquo;View&rdquo; on any session to inspect scanned students.</p>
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
      </div>
    </main>
  );
}
