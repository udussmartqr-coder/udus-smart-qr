'use client';

import React, { useEffect, useState } from 'react';
import {
  downloadOfflineRoster, createLectureSession, joinSessionWithPin,
  syncOfflineScans, verifyLecturerForScanner,
} from './actions';
import { offlineDb, getOrCreateDeviceId } from '@/lib/offlineDb';
import { CameraScanner } from './components/CameraScanner';
import { ScanLine, Wifi, WifiOff, RefreshCw, KeyRound, GraduationCap } from 'lucide-react';

export default function OfflineScannerPage() {
  const [online, setOnline] = useState(true);
  const [deviceId, setDeviceId] = useState('DEV-INIT');
  const [rosterCount, setRosterCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const [staffId, setStaffId] = useState('');
  const [lecPin, setLecPin] = useState('');
  const [lecVerified, setLecVerified] = useState(false);
  const [lecName, setLecName] = useState('');
  const [myCourses, setMyCourses] = useState<{ id: string; course_code: string; course_title: string }[]>([]);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');

  const [assistantCode, setAssistantCode] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [session, setSession] = useState<any>(null);
  const [scannerRole, setScannerRole] = useState<'Lecturer' | 'Course Rep'>('Lecturer');
  const [err, setErr] = useState('');

  async function refreshLocalCounts() {
    const [rCnt, pCnt] = await Promise.all([
      offlineDb.students.count(),
      offlineDb.scanQueue.where('synced').equals(0).count(),
    ]);
    setRosterCount(rCnt);
    setPendingCount(pCnt);
  }

  async function handleSyncAll() {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const pending = await offlineDb.scanQueue.where('synced').equals(0).toArray();
      if (pending.length > 0) {
        const res = await syncOfflineScans(pending.map((p) => ({
          session_id: p.session_id,
          student_id: p.student_id,
          scanned_at: p.scanned_at,
          scanner_role: p.scanner_role,
          scanner_device_id: p.scanner_device_id,
        })));
        if (res.success) {
          await offlineDb.scanQueue.where('synced').equals(0).modify({ synced: 1 });
        }
      }
      const roster = await downloadOfflineRoster();
      if (roster.success) {
        await offlineDb.students.clear();
        await offlineDb.students.bulkPut(roster.students);
        await offlineDb.revokedTokens.clear();
        await offlineDb.revokedTokens.bulkPut(roster.revokedTokens);
      }
    } finally {
      await refreshLocalCounts();
      setSyncing(false);
    }
  }
  useEffect(() => {
    setOnline(navigator.onLine);
    setDeviceId(getOrCreateDeviceId());
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    refreshLocalCounts();
    handleSyncAll();
    const onOn = () => { setOnline(true); handleSyncAll(); };
    const onOff = () => setOnline(false);
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    return () => { window.removeEventListener('online', onOn); window.removeEventListener('offline', onOff); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleVerifyLecturer(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const res = await verifyLecturerForScanner(staffId, lecPin);
    if (!res.success) { setErr(res.error || 'Verification failed.'); return; }
    setLecVerified(true);
    setLecName(res.lecturer.full_name);
    setMyCourses(res.courses);
    if (res.courses.length > 0) {
      setCourseCode(res.courses[0].course_code);
      setCourseTitle(res.courses[0].course_title);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white pb-12">
      <div className="bg-emerald-950 border-b border-emerald-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-bold">
          {online ? <span className="text-emerald-400 flex items-center gap-1"><Wifi className="w-4 h-4" /> Online</span> : <span className="text-amber-400 flex items-center gap-1"><WifiOff className="w-4 h-4" /> Offline Mode</span>}
          <span className="text-slate-400">• Cached Cards: <strong>{rosterCount}</strong> • Pending Sync: <strong>{pendingCount}</strong></span>
        </div>
        <button type="button" onClick={handleSyncAll} disabled={syncing || !online} className="px-3 py-1.5 rounded-lg bg-emerald-700 font-bold flex items-center gap-1"><RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> Sync Now</button>
      </div>

      <div className="max-w-lg mx-auto px-4 mt-6 space-y-6">
        {err && <div className="p-3 rounded-xl bg-red-950 border border-red-700 text-red-200 text-xs font-bold">{err}</div>}

        {!session ? (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
              <h1 className="font-bold text-base flex items-center gap-2 text-emerald-400"><GraduationCap className="w-5 h-5" /> Course Lecturer: Start Attendance</h1>
              {!lecVerified ? (
                <form onSubmit={handleVerifyLecturer} className="space-y-3 text-xs">
                  <input type="text" required placeholder="Staff ID (e.g. 001)" value={staffId} onChange={(e) => setStaffId(e.target.value.toUpperCase())} className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 font-mono uppercase text-white" />
                  <input type="password" inputMode="numeric" required maxLength={6} placeholder="6-Digit Lecturer PIN" value={lecPin} onChange={(e) => setLecPin(e.target.value)} className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 font-mono text-white" />
                  <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 font-bold">Load My Registered Courses</button>
                </form>
              ) : (
                <form onSubmit={async (e) => { e.preventDefault(); const r = await createLectureSession({ staffId, lecturerPin: lecPin, courseCode, courseTitle }); if (!r.success) { setErr(r.error || 'Failed'); return; } setScannerRole('Lecturer'); setSession(r.session); }} className="space-y-3 text-xs">
                  <p className="text-emerald-300 font-bold">Welcome, {lecName}</p>
                  {myCourses.length > 0 ? (
                    <select value={courseCode} onChange={(e) => { setCourseCode(e.target.value); const c = myCourses.find((x) => x.course_code === e.target.value); if (c) setCourseTitle(c.course_title); }} className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 text-white font-bold">
                      {myCourses.map((c) => <option key={c.id} value={c.course_code}>{c.course_code} — {c.course_title}</option>)}
                    </select>
                  ) : (
                    <>
                      <input type="text" required placeholder="Course Code (e.g. SEN 301)" value={courseCode} onChange={(e) => setCourseCode(e.target.value.toUpperCase())} className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 font-mono uppercase text-white" />
                      <input type="text" required placeholder="Course Title" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value.toUpperCase())} className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 uppercase text-white" />
                    </>
                  )}
                  <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 font-bold flex items-center justify-center gap-1.5"><ScanLine className="w-4 h-4" /> Start QR Session &amp; Generate Assistant Code</button>
                </form>
              )}
            </div>

            <form onSubmit={async (e) => { e.preventDefault(); const r = await joinSessionWithPin(assistantCode); if (!r.success) { setErr(r.error || 'Invalid Assistant Code.'); return; } setScannerRole('Course Rep'); setSession(r.session); }} className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-3 text-xs">
              <h2 className="font-bold text-sm flex items-center gap-2 text-amber-400"><KeyRound className="w-4 h-4" /> Class Rep: Enter 6-Digit Session Assistant Code</h2>
              <input type="text" inputMode="numeric" required maxLength={6} placeholder="6-Digit Assistant Code" value={assistantCode} onChange={(e) => setAssistantCode(e.target.value)} className="w-full p-3 rounded-xl bg-slate-800 border border-slate-700 font-mono text-center text-lg tracking-widest text-white" />
              <button type="submit" className="w-full py-3 rounded-xl bg-amber-600 text-slate-950 font-extrabold">Join Lecture Hall Scan</button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-emerald-900/60 border border-emerald-700 p-4 rounded-2xl flex items-center justify-between text-xs">
              <div><p className="font-extrabold text-sm">{session.course_code} • {session.course_title}</p><p className="text-emerald-300 font-mono">Session Assistant Code: <strong className="text-base">{session.session_pin}</strong></p></div>
              <button type="button" onClick={async () => { await handleSyncAll(); setSession(null); }} className="px-3 py-2 rounded-xl bg-slate-800 font-bold">Sync &amp; Exit</button>
            </div>
            <CameraScanner sessionId={session.id} deviceId={deviceId} role={scannerRole} onScanRecorded={refreshLocalCounts} />
          </div>
        )}
      </div>
    </main>
  );
}
