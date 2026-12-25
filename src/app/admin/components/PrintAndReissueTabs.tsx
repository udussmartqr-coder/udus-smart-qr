'use client';

import React, { useState } from 'react';
import { Printer, Pencil, Trash2 } from 'lucide-react';

interface Props {
  activeTab: 'print' | 'ledger' | 'reissue' | 'lecturers';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  paidFiltered: any[];
  filterDept: string;
  filterLevel: string;
  pin: string;
  loading: boolean;
  onStatusChange: (ids: string[], next: 'Printed & Bundled' | 'Handed to Class Rep') => void;
  onReissue: (adm: string, fee: number) => void;
  onAddLecturer: (staffId: string, fullName: string, deptId: string, personalPin: string) => void;
  onDeleteLecturer: (id: string, name: string) => void;
}

export function PrintAndReissueTabs({
  activeTab, data, paidFiltered, filterDept, filterLevel, pin, loading, onStatusChange, onReissue, onAddLecturer, onDeleteLecturer,
}: Props) {
  const [reissueAdm, setReissueAdm] = useState('');
  const [reissueFee, setReissueFee] = useState('0');
  const [staffId, setStaffId] = useState('');
  const [lecName, setLecName] = useState('');
  const [lecDept, setLecDept] = useState(filterDept);
  const [lecPin, setLecPin] = useState('');

  if (activeTab === 'lecturers') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={(e) => { e.preventDefault(); onAddLecturer(staffId, lecName, lecDept || filterDept, lecPin); setStaffId(''); setLecName(''); setLecPin(''); }} className="bg-white p-5 rounded-xl border space-y-3">
          <h2 className="font-bold text-slate-900">Issue / Edit Lecturer Staff ID &amp; PIN</h2>
          <input type="text" required placeholder="Staff ID (e.g. UDUS-LEC-02)" value={staffId} onChange={(e) => setStaffId(e.target.value.toUpperCase())} className="w-full px-3 py-2 border rounded-lg font-mono text-sm uppercase text-slate-900" />
          <input type="text" required placeholder="Lecturer Full Name" value={lecName} onChange={(e) => setLecName(e.target.value.toUpperCase())} className="w-full px-3 py-2 border rounded-lg text-sm uppercase text-slate-900" />
          <select value={lecDept || filterDept} onChange={(e) => setLecDept(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm text-slate-900">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {data?.departments.map((d: any) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
          </select>
          <input type="text" required maxLength={6} pattern="\d{6}" placeholder="6-Digit Personal PIN" value={lecPin} onChange={(e) => setLecPin(e.target.value)} className="w-full px-3 py-2 border rounded-lg font-mono text-sm text-slate-900" />
          <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold text-sm">Save / Update Lecturer PIN</button>
        </form>
        <div className="bg-white p-5 rounded-xl border space-y-2">
          <h3 className="font-bold text-slate-900">Authorized Lecturers ({data?.lecturers?.length || 0})</h3>
          <div className="divide-y max-h-72 overflow-y-auto text-xs">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data?.lecturers || []).map((l: any) => (
              <div key={l.id} className="py-2 flex justify-between items-center gap-2">
                <div><p className="font-bold text-slate-900">{l.full_name}</p><p className="font-mono text-slate-500">{l.staff_id} • PIN: {l.personal_pin}</p></div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => { setStaffId(l.staff_id); setLecName(l.full_name); setLecDept(l.department_id || filterDept); setLecPin(l.personal_pin); }} className="px-2 py-1 rounded bg-slate-100 text-slate-800 font-bold flex items-center gap-1"><Pencil className="w-3 h-3" /> Edit</button>
                  <button type="button" onClick={() => { if (confirm(`Remove lecturer ${l.full_name}?`)) onDeleteLecturer(l.id, l.full_name); }} className="px-2 py-1 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1"><Trash2 className="w-3 h-3" /> Remove</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (activeTab === 'print') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unprintedIds = paidFiltered.filter((s: any) => s.print_status === 'Unprinted').map((s: any) => s.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bundledIds = paidFiltered.filter((s: any) => s.print_status === 'Printed & Bundled').map((s: any) => s.id);

    return (
      <div className="bg-white p-5 rounded-xl border space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-bold text-slate-900">Verified Paid Print Queue ({paidFiltered.length})</h2></div>
          <div className="flex flex-wrap gap-2">
            <a href={`/admin/print?dept=${filterDept}&level=${filterLevel}&pin=${encodeURIComponent(pin)}`} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5">
              <Printer className="w-4 h-4" /> Open A4 Print Sheet
            </a>
            <button type="button" onClick={() => onStatusChange(unprintedIds, 'Printed & Bundled')} className="px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold">Mark Printed &amp; Bundled</button>
            <button type="button" onClick={() => onStatusChange(bundledIds, 'Handed to Class Rep')} className="px-3 py-2 rounded-lg bg-slate-800 text-white text-xs font-bold">Mark Handed to Rep</button>
          </div>
        </div>
        <div className="divide-y">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {paidFiltered.map((s: any) => (
            <div key={s.id} className="py-2 flex items-center justify-between text-sm">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.passport_url} alt="" className="w-8 h-9 object-cover rounded border" />
                <div><p className="font-semibold text-slate-900">{s.full_name} (v{s.card_version})</p><p className="text-xs font-mono text-slate-500">{s.admission_number}</p></div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800">{s.print_status}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'ledger') {
    return (
      <div className="bg-white p-5 rounded-xl border overflow-x-auto">
        <h2 className="font-bold text-slate-900 mb-3">Batch Financial Reconciliation Ledger</h2>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b"><tr><th className="p-2">Batch</th><th className="p-2">Class Rep</th><th className="p-2">Dept</th><th className="p-2">Cards</th><th className="p-2">Net Remitted</th></tr></thead>
          <tbody className="divide-y">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {data?.batches.map((b: any) => (
              <tr key={b.id}><td className="p-2 font-mono font-bold">{b.batch_code}</td><td className="p-2">{b.class_rep_name}</td><td className="p-2">{b.departments?.code} • {b.level}L</td><td className="p-2 font-bold">{b.student_count}</td><td className="p-2 font-bold text-emerald-700">₦{Number(b.net_remitted_ngn).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <form onSubmit={(e) => { e.preventDefault(); onReissue(reissueAdm, Number(reissueFee) || 0); setReissueAdm(''); }} className="bg-white p-5 rounded-xl border space-y-3">
        <h2 className="font-bold text-slate-900">Lost / Damaged Card Replacement</h2>
        <input type="text" required placeholder="Admission Number" value={reissueAdm} onChange={(e) => setReissueAdm(e.target.value.toUpperCase())} className="w-full px-3 py-2 border rounded-xl font-mono text-sm uppercase text-slate-900" />
        <input type="number" min="0" placeholder="Replacement Fee (₦)" value={reissueFee} onChange={(e) => setReissueFee(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-sm text-slate-900" />
        <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-red-700 text-white font-bold text-sm">Revoke Old QR &amp; Reissue</button>
      </form>
      <div className="bg-white p-5 rounded-xl border space-y-2">
        <h3 className="font-bold text-slate-900">Blacklisted QR Tokens ({data?.revokedTokens.length || 0})</h3>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {data?.revokedTokens.map((r: any) => (
          <div key={r.id} className="py-1.5 border-b text-xs"><p className="font-mono font-bold text-red-700">{r.revoked_qr_token}</p><p className="text-slate-500">Adm: {r.admission_number}</p></div>
        ))}
      </div>
    </div>
  );
}
