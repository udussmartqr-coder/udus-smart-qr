'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { offlineDb, getOrCreateDeviceId } from '@/lib/offlineDb';
import { downloadOfflineRoster, createLectureSession, joinSessionWithPin, syncOfflineScans } from './actions';
import { CameraScanner } from './components/CameraScanner';
import { DownloadCloud, Wifi, WifiOff, UploadCloud, QrCode, Users, GraduationCap, AlertTriangle, ShieldCheck } from 'lucide-react';

interface ActiveSession {
  id: string;
  course_code: string;
  course_title: string;
  lecturer_name: string;
  session_pin: string;
}

export default function ScannerPage() {
  const [deviceId, setDeviceId] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [persisted, setPersisted] = useState(false);
  const [rosterCount, setRosterCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [sessionCount, setSessionCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [role, setRole] = useState<'Lecturer' | 'Course Rep'>('Lecturer');
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [staffId, setStaffId] = useState('');
  const [personalPin, setPersonalPin] = useState('');
  const [joinPin, setJoinPin] = useState('');

  const refreshCounts = useCallback(async (activeSessId?: string) => {
    setRosterCount(await offlineDb.students.count());
    setPendingCount(await offlineDb.scanQueue.where('synced').equals(0).count());
    if (activeSessId) {
      setSessionCount(await offlineDb.scanQueue.where('session_id').equals(activeSessId).count());
    }
  }, []);

  useEffect(() => {
    setDeviceId(getOrCreateDeviceId());
    setIsOnline(navigator.onLine);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then((granted) => setPersisted(granted)).catch(() => {});
    }
    const onNet = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    refreshCounts();
    return () => { window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); };
  }, [refreshCounts]);

  async function handleDownloadRoster() {
    setSyncing(true);
    setMsg(null);
    const res = await downloadOfflineRoster();
    if (!res.success) setMsg(`Roster sync failed: ${res.error}`);
    else {
      await offlineDb.transaction('rw', offlineDb.students, offlineDb.revokedTokens, async () => {
        await offlineDb.students.clear();
        await offlineDb.students.bulkPut(res.students);
        await offlineDb.revokedTokens.clear();
        await offlineDb.revokedTokens.bulkPut(res.revokedTokens);
      });
      await refreshCounts(session?.id);
      setMsg(`Offline Cache Ready: ${res.students.length} Paid students & ${res.revokedTokens.length} revoked tokens stored.`);
    }
    setSyncing(false);
  }
  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault();
    setSyncing(true);
    setMsg(null);
    const res = await createLectureSession({ courseCode, courseTitle, staffId, personalPin });
    if (!res.success) setMsg(res.error);
    else { setSession(res.session); await refreshCounts(res.session.id); }
    setSyncing(false);
  }

  async function handleJoinSession(e: React.FormEvent) {
    e.preventDefault();
    setSyncing(true);
    setMsg(null);
    const res = await joinSessionWithPin(joinPin);
    if (!res.success) setMsg(res.error);
    else { setSession(res.session); await refreshCounts(res.session.id); }
    setSyncing(false);
  }

  async function handleBatchSync() {
    setSyncing(true);
    const unsynced = await offlineDb.scanQueue.where('synced').equals(0).toArray();
    const payload = unsynced.map((u) => ({
      session_id: u.session_id, student_id: u.student_id, scanned_at: u.scanned_at,
      scanner_device_id: u.scanner_device_id, scanner_role: u.scanner_role,
    }));
    const res = await syncOfflineScans(payload);
    if (!res.success) setMsg(`Sync failed: ${res.error}`);
    else {
      const ids = unsynced.map((u) => u.id!).filter(Boolean);
      await offlineDb.scanQueue.where('id').anyOf(ids).modify({ synced: 1 });
      await refreshCounts(session?.id);
      setMsg(`Synced ${unsynced.length} scan(s) (${res.syncedCount} unique attendance rows saved).`);
    }
    setSyncing(false);
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white pb-10">
      <header className="bg-emerald-900 px-4 py-3.5 flex items-center justify-between shadow">
        <div className="flex items-center gap-2"><QrCode className="w-5 h-5 text-emerald-300" /><span className="font-bold text-sm">UDUS Offline Scanner</span></div>
        <div className="flex items-center gap-2 text-xs">
          {persisted && <span title="Storage Locked" className="text-emerald-300 flex items-center gap-0.5"><ShieldCheck className="w-3.5 h-3.5" /> Locked</span>}
          <span className="font-mono bg-emerald-950 px-2 py-1 rounded">{rosterCount} Cached</span>
          {isOnline ? <Wifi className="w-4 h-4 text-emerald-300" /> : <WifiOff className="w-4 h-4 text-amber-400" />}
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 mt-4 space-y-4">
        {pendingCount > 0 && (
          <div className="p-3 rounded-xl bg-amber-950/90 border border-amber-500 text-amber-200 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span><strong>{pendingCount} unsynced scan(s)</strong> waiting on this phone. Upload before closing!</span>
            </div>
            {isOnline && <button type="button" onClick={handleBatchSync} disabled={syncing} className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-bold shrink-0">Sync Now</button>}
          </div>
        )}

        {msg && <div className="p-3 rounded-xl bg-slate-800 border border-slate-700 text-xs text-emerald-300">{msg}</div>}

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={handleDownloadRoster} disabled={syncing || !isOnline} className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-1.5">
            <DownloadCloud className="w-4 h-4 text-emerald-400" /> Sync Roster ({rosterCount})
          </button>
          <button type="button" onClick={handleBatchSync} disabled={syncing || !isOnline || pendingCount === 0} className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-1.5">
            <UploadCloud className="w-4 h-4" /> Push Scans ({pendingCount})
          </button>
        </div>

        {!session ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-xl text-xs font-bold">
              <button type="button" onClick={() => setRole('Lecturer')} className={`py-2 rounded-lg flex items-center justify-center gap-1 ${role === 'Lecturer' ? 'bg-emerald-700 text-white' : 'text-slate-400'}`}><GraduationCap className="w-4 h-4" /> Lecturer</button>
              <button type="button" onClick={() => setRole('Course Rep')} className={`py-2 rounded-lg flex items-center justify-center gap-1 ${role === 'Course Rep' ? 'bg-emerald-700 text-white' : 'text-slate-400'}`}><Users className="w-4 h-4" /> Course Rep</button>
            </div>
            {role === 'Lecturer' ? (
              <form onSubmit={handleStartSession} className="space-y-3">
                <input type="text" required placeholder="Course Code (e.g. GST102)" value={courseCode} onChange={(e) => setCourseCode(e.target.value.toUpperCase())} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm uppercase" />
                <input type="text" placeholder="Course Title (Optional)" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm" />
                <input type="text" required placeholder="Lecturer Staff ID (e.g. UDUS-LEC-01)" value={staffId} onChange={(e) => setStaffId(e.target.value.toUpperCase())} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono uppercase" />
                <input type="password" required maxLength={6} placeholder="Personal 6-Digit PIN" value={personalPin} onChange={(e) => setPersonalPin(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono" />
                <button type="submit" disabled={syncing} className="w-full py-3 rounded-xl bg-emerald-600 font-bold text-sm">Authenticate &amp; Open Session PIN</button>
              </form>
            ) : (
              <form onSubmit={handleJoinSession} className="space-y-3">
                <p className="text-xs text-slate-400">Enter the 6-digit Class Session PIN shared by the Lecturer:</p>
                <input type="text" required maxLength={6} placeholder="000000" value={joinPin} onChange={(e) => setJoinPin(e.target.value)} className="w-full text-center text-2xl font-mono tracking-widest py-3 rounded-xl bg-slate-950 border border-slate-700" />
                <button type="submit" disabled={syncing} className="w-full py-3 rounded-xl bg-emerald-600 font-bold text-sm">Unlock Course Rep Scanner</button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-emerald-400">{session.course_code} • {session.lecturer_name}</p>
                <p className="text-slate-400">Class PIN: <span className="font-mono font-bold text-white">{session.session_pin}</span> • Role: {role}</p>
              </div>
              <div className="text-right">
                <p className="text-xl font-extrabold text-white">{sessionCount}</p>
                <p className="text-[10px] text-slate-400">SCANNED</p>
              </div>
            </div>
            <CameraScanner sessionId={session.id} deviceId={deviceId} role={role} onScanRecorded={() => refreshCounts(session.id)} />
            <button type="button" onClick={() => setSession(null)} className="w-full py-2.5 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300">Close / Switch Session</button>
          </div>
        )}
      </div>
    </main>
  );
}
