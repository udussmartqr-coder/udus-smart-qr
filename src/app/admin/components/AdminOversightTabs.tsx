'use client';

import React, { useEffect, useState } from 'react';
import { fetchAllSessionsAdmin, adminForceCloseSession } from '../actions';
import { fetchSessionAttendees } from '../../lecturer/actions';
import { Pencil, Trash2, Eye, Lock, Search } from 'lucide-react';

interface Props {
  activeTab: 'students' | 'oversight';
  pin: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  onUpdateStudent: (id: string, updates: { full_name: string; admission_number: string; department_id: string; level: number; payment_status: 'Paid' | 'Unpaid' }) => void;
  onDeleteStudent: (id: string, name: string) => void;
}

export function AdminOversightTabs({ activeTab, pin, data, onUpdateStudent, onDeleteStudent }: Props) {
  const [query, setQuery] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editing, setEditing] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sessions, setSessions] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [inspectSess, setInspectSess] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [attendees, setAttendees] = useState<any[]>([]);

  useEffect(() => {
    if (activeTab === 'oversight') {
      fetchAllSessionsAdmin(pin).then((r) => { if (r.success) setSessions(r.sessions); });
    }
  }, [activeTab, pin]);

  if (activeTab === 'students') {
    const q = query.trim().toUpperCase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filtered = (data?.students || []).filter((s: any) =>
      !q || s.full_name.includes(q) || s.admission_number.includes(q) || s.reference_code.includes(q)
    );

    return (
      <div className="space-y-4">
        {editing && (
          <form onSubmit={(e) => { e.preventDefault(); onUpdateStudent(editing.id, editing); setEditing(null); }} className="bg-amber-50 border border-amber-300 p-4 rounded-xl grid grid-cols-1 md:grid-cols-6 gap-2 items-end text-xs">
            <div className="md:col-span-2"><label className="font-bold">Full Name</label><input required value={editing.full_name} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} className="w-full mt-1 p-2 border rounded bg-white text-slate-900" /></div>
            <div><label className="font-bold">Admission No</label><input required value={editing.admission_number} onChange={(e) => setEditing({ ...editing, admission_number: e.target.value })} className="w-full mt-1 p-2 border rounded bg-white font-mono text-slate-900" /></div>
            <div><label className="font-bold">Department</label><select value={editing.department_id} onChange={(e) => setEditing({ ...editing, department_id: e.target.value })} className="w-full mt-1 p-2 border rounded bg-white text-slate-900">{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}{data?.departments.map((d: any) => <option key={d.id} value={d.id}>{d.code}</option>)}</select></div>
            <div><label className="font-bold">Level / Status</label><div className="flex gap-1 mt-1"><select value={editing.level} onChange={(e) => setEditing({ ...editing, level: Number(e.target.value) })} className="p-2 border rounded bg-white text-slate-900">{[100, 200, 300, 400, 500].map((l) => <option key={l} value={l}>{l}</option>)}</select><select value={editing.payment_status} onChange={(e) => setEditing({ ...editing, payment_status: e.target.value })} className="p-2 border rounded bg-white text-slate-900"><option value="Paid">Paid</option><option value="Unpaid">Unpaid</option></select></div></div>
            <div className="flex gap-1"><button type="submit" className="flex-1 py-2 bg-emerald-700 text-white font-bold rounded">Save</button><button type="button" onClick={() => setEditing(null)} className="px-2.5 py-2 bg-slate-300 text-slate-800 font-bold rounded">Cancel</button></div>
          </form>
        )}

        <div className="bg-white p-5 rounded-xl border space-y-3">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input type="text" placeholder="Search Student Name, Admission No, or Ref Code..." value={query} onChange={(e) => setQuery(e.target.value)} className="flex-1 px-3 py-2 border rounded-lg text-sm text-slate-900" />
          </div>
          <div className="divide-y max-h-96 overflow-y-auto text-xs">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {filtered.map((s: any) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.passport_url} alt="" className="w-8 h-9 object-cover rounded border" />
                  <div><p className="font-bold text-slate-900">{s.full_name}</p><p className="font-mono text-slate-500">{s.admission_number} • {s.departments?.code} ({s.level}L) • {s.payment_status}</p></div>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => setEditing({ id: s.id, full_name: s.full_name, admission_number: s.admission_number, department_id: s.department_id, level: s.level, payment_status: s.payment_status })} className="px-2.5 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1"><Pencil className="w-3 h-3" /> Edit</button>
                  <button type="button" onClick={() => { if (confirm(`Delete ${s.full_name} (${s.admission_number}) permanently?`)) onDeleteStudent(s.id, s.full_name); }} className="px-2.5 py-1.5 rounded bg-red-100 hover:bg-red-200 text-red-700 font-bold flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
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
        <h2 className="font-bold text-slate-900">Master Attendance Oversight — All Lecturers ({sessions.length})</h2>
        <div className="divide-y max-h-96 overflow-y-auto text-xs">
          {sessions.map((s) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
              <div><p className="font-bold text-slate-900">{s.course_code} • {s.lecturer_name} <span className="font-mono text-slate-400">({s.lecturers?.staff_id || 'LEGACY'})</span></p><p className="font-mono text-slate-500">Class PIN: {s.session_pin} • {new Date(s.created_at).toLocaleString()} • {s.is_active ? 'OPEN' : 'CLOSED'}</p></div>
              <div className="flex gap-1.5">
                <button type="button" onClick={async () => { setInspectSess(s); const r = await fetchSessionAttendees(s.id); if (r.success) setAttendees(r.attendees); }} className="px-2.5 py-1.5 rounded bg-slate-800 text-white font-bold flex items-center gap-1"><Eye className="w-3 h-3" /> Inspect</button>
                {s.is_active && <button type="button" onClick={async () => { await adminForceCloseSession(pin, s.id); const r = await fetchAllSessionsAdmin(pin); if (r.success) setSessions(r.sessions); }} className="px-2.5 py-1.5 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1"><Lock className="w-3 h-3" /> Close</button>}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white p-5 rounded-xl border space-y-2 h-fit text-xs">
        <h3 className="font-bold text-slate-900">{inspectSess ? `${inspectSess.course_code} Logs (${attendees.length})` : 'Inspect Session Logs'}</h3>
        {attendees.map((a, i) => <div key={a.id} className="py-1.5 border-b"><p className="font-semibold text-slate-900">{i + 1}. {a.students?.full_name}</p><p className="font-mono text-slate-500">{a.students?.admission_number} • {a.scanner_role}</p></div>)}
      </div>
    </div>
  );
}
