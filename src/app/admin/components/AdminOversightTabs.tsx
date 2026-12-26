'use client';

import React, { useState } from 'react';
import { fetchAllSessionsAdmin, adminForceCloseSession, fetchSessionAttendeesAdmin } from '../actions';
import { Pencil, Trash2, Lock, RefreshCw } from 'lucide-react';

interface Props {
  activeTab: 'students' | 'oversight';
  pin: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onUpdateStudent: (id: string, updates: any) => void;
  onDeleteStudent: (id: string, name: string) => void;
}

export function AdminOversightTabs({ activeTab, pin, data, onUpdateStudent, onDeleteStudent }: Props) {
  const [search, setSearch] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editing, setEditing] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sessions, setSessions] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [attendees, setAttendees] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState('');

  async function loadSessions() {
    const r = await fetchAllSessionsAdmin(pin);
    if (r.success) setSessions(r.sessions);
  }

  if (activeTab === 'students') {
    const q = search.trim().toUpperCase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filtered = (data?.students || []).filter((s: any) => !q || s.admission_number.includes(q) || s.full_name.includes(q));
    return (
      <div className="space-y-4">
        {editing && (
          <form onSubmit={(e) => { e.preventDefault(); onUpdateStudent(editing.id, editing); setEditing(null); }} className="bg-amber-50 border border-amber-300 p-4 rounded-xl grid grid-cols-1 md:grid-cols-6 gap-2 text-xs">
            <input value={editing.full_name} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} className="p-2 border rounded bg-white text-slate-900" placeholder="Full Name" />
            <input value={editing.admission_number} onChange={(e) => setEditing({ ...editing, admission_number: e.target.value })} className="p-2 border rounded font-mono bg-white text-slate-900" placeholder="Admission No" />
            <select value={editing.department_id} onChange={(e) => setEditing({ ...editing, department_id: e.target.value })} className="p-2 border rounded bg-white text-slate-900">{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}{data?.departments.map((d: any) => <option key={d.id} value={d.id} className="bg-white text-slate-900">{d.code}</option>)}</select>
            <select value={editing.level} onChange={(e) => setEditing({ ...editing, level: Number(e.target.value) })} className="p-2 border rounded bg-white text-slate-900">{[100, 200, 300, 400, 500].map((l) => <option key={l} value={l} className="bg-white text-slate-900">{l}L</option>)}</select>
            <select value={editing.payment_status} onChange={(e) => setEditing({ ...editing, payment_status: e.target.value })} className="p-2 border rounded bg-white text-slate-900"><option value="Paid" className="bg-white text-slate-900">Paid</option><option value="Unpaid" className="bg-white text-slate-900">Unpaid</option></select>
            <button type="submit" className="bg-emerald-700 text-white font-bold rounded py-2">Save Changes</button>
          </form>
        )}
        <div className="bg-white p-5 rounded-xl border space-y-3">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-bold text-slate-900">Student Directory ({filtered.length})</h2>
            <input type="text" placeholder="Search Name or Adm No..." value={search} onChange={(e) => setSearch(e.target.value)} className="px-3 py-1.5 border rounded-lg text-xs w-64 bg-white text-slate-900" />
          </div>
          <div className="divide-y max-h-96 overflow-y-auto text-xs">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {filtered.slice(0, 80).map((s: any) => (
              <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                <div><p className="font-bold text-slate-900">{s.full_name} <span className="font-mono text-emerald-700">({s.admission_number})</span></p><p className="text-slate-500">{s.departments?.code} • {s.level}L • <strong>{s.payment_status}</strong></p></div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => setEditing(s)} className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1"><Pencil className="w-3 h-3" /> Edit</button>
                  <button type="button" onClick={() => { if (confirm(`Delete ${s.full_name}?`)) onDeleteStudent(s.id, s.full_name); }} className="px-2.5 py-1 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white p-5 rounded-xl border space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="font-bold text-slate-900">All University Lecture Sessions ({sessions.length})</h2>
          <button type="button" onClick={loadSessions} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> Load / Refresh</button>
        </div>
        <div className="divide-y max-h-96 overflow-y-auto text-xs">
          {sessions.map((s) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
              <div><p className="font-bold text-slate-900">{s.course_code} • {s.lecturer_name}</p><p className="font-mono text-slate-500">Assistant Code: {s.session_pin} • {new Date(s.created_at).toLocaleDateString()} • {s.is_active ? 'OPEN' : 'CLOSED'}</p></div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-emerald-700">{s.attendeeCount} scanned</span>
                <button type="button" onClick={async () => { setSelectedSession(s.id); const r = await fetchSessionAttendeesAdmin(pin, s.id); setAttendees(r.attendees); }} className="px-2.5 py-1 rounded bg-slate-800 text-white font-bold">View</button>
                {s.is_active && <button type="button" onClick={async () => { await adminForceCloseSession(pin, s.id); await loadSessions(); }} className="px-2 py-1 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1"><Lock className="w-3 h-3" /> Close</button>}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white p-5 rounded-xl border h-fit space-y-2 text-xs">
        <h3 className="font-bold text-slate-900">Attendees ({attendees.length})</h3>
        {!selectedSession ? <p className="text-slate-500">Load sessions and click View to inspect.</p> : attendees.map((a, i) => (
          <div key={i} className="py-1.5 border-b flex justify-between"><span>{a.students?.full_name} ({a.students?.admission_number})</span><span className="font-mono text-slate-400">{new Date(a.scanned_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
        ))}
      </div>
    </div>
  );
}
