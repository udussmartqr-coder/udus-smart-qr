'use client';

import React, { useState } from 'react';
import { saveSubAdminAccount, deleteSubAdminAccount, toggleClassRepApproval, processRepSubmissionBatch } from '../subAdminActions';
import { resolveSupportComplaint } from '../../register/complaintActions';
import { UserPlus, Trash2, History, Check, X, Users, MessageSquareWarning } from 'lucide-react';

interface Props {
  pin: string;
  isMaster: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  subAdmins: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  auditLogs: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  classReps: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  repSubmissions: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  complaints: any[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: { type: 'ok' | 'err'; text: string }) => void;
}

export function SubAdminsAndLogsTab({ pin, isMaster, subAdmins, auditLogs, classReps, repSubmissions, complaints, onRefresh, onNotify }: Props) {
  const [fullName, setFullName] = useState('');
  const [roleLabel, setRoleLabel] = useState('Print & Batch Operator');
  const [subPin, setSubPin] = useState('');
  const [canApprove, setCanApprove] = useState(true);
  const [canPrint, setCanPrint] = useState(true);
  const [canReissue, setCanReissue] = useState(false);
  const [canEditStudents, setCanEditStudents] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await saveSubAdminAccount(pin, { fullName, roleLabel, subPin, canApprove, canPrint, canReissue, canEditStudents });
    setSaving(false);
    if (!res.success) { onNotify({ type: 'err', text: res.error || 'Failed to save Sub-Admin.' }); return; }
    onNotify({ type: 'ok', text: `Sub-Admin ${fullName.toUpperCase()} saved!` });
    setFullName(''); setSubPin('');
    await onRefresh();
  }

  const openComplaints = complaints.filter((c) => c.status === 'Open');

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
          <MessageSquareWarning className="w-4 h-4 text-amber-600" /> Student &amp; Rep Complaint Inbox ({openComplaints.length} Open / {complaints.length} Total)
        </h2>
        <div className="divide-y max-h-72 overflow-y-auto">
          {complaints.length === 0 ? <p className="text-slate-500 py-3">No complaints submitted yet.</p> : complaints.map((c) => (
            <div key={c.id} className="py-2.5 flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-0.5 max-w-2xl">
                <p className="font-bold text-slate-900">{c.sender_name} <span className="font-mono text-emerald-700">({c.admission_or_staff_id})</span> • <span className="text-amber-700">{c.category}</span> • WhatsApp: <span className="font-mono">{c.phone}</span></p>
                <p className="text-slate-700">{c.message}</p>
                <p className="text-[10px] text-slate-400 font-mono">{new Date(c.created_at).toLocaleString()}</p>
              </div>
              {c.status === 'Open' ? (
                <button type="button" onClick={async () => { const r = await resolveSupportComplaint(pin, c.id, 'Resolved'); onNotify(r.success ? { type: 'ok', text: 'Complaint marked Resolved!' } : { type: 'err', text: r.error || 'Failed' }); await onRefresh(); }} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold shrink-0">
                  Mark Resolved
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-600 font-bold shrink-0">Resolved</span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Users className="w-4 h-4 text-emerald-700" /> Class Rep Payment Submissions ({repSubmissions.length})</h2>
          <div className="divide-y max-h-64 overflow-y-auto">
            {repSubmissions.length === 0 ? <p className="text-slate-500 py-3">No Class Rep submissions yet.</p> : repSubmissions.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{s.rep_name} • {s.departments?.code} ({s.level}L)</p>
                  <p className="text-slate-600">{s.student_count} students • Net: <strong className="text-emerald-700">₦{Number(s.net_remitted_ngn).toLocaleString()}</strong> • Tx: <span className="font-mono">{s.bank_transfer_ref}</span></p>
                </div>
                {s.status === 'Pending' ? (
                  <div className="flex gap-1">
                    <button type="button" onClick={async () => { const r = await processRepSubmissionBatch(pin, s.id, 'Approved'); onNotify(r.success ? { type: 'ok', text: 'Rep batch approved & cards activated!' } : { type: 'err', text: r.error || 'Failed' }); await onRefresh(); }} className="px-2.5 py-1.5 rounded bg-emerald-700 text-white font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Approve</button>
                    <button type="button" onClick={async () => { await processRepSubmissionBatch(pin, s.id, 'Rejected'); await onRefresh(); }} className="px-2.5 py-1.5 rounded bg-red-100 text-red-700 font-bold"><X className="w-3 h-3" /></button>
                  </div>
                ) : <span className="px-2 py-0.5 rounded font-bold bg-slate-100 text-slate-700">{s.status}</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
          <h2 className="font-bold text-sm text-slate-900">Class Rep Applications ({classReps.length})</h2>
          <div className="divide-y max-h-64 overflow-y-auto">
            {classReps.length === 0 ? <p className="text-slate-500 py-3">No Class Rep applications yet.</p> : classReps.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{r.full_name} • {r.departments?.code} ({r.level}L)</p>
                  <p className="font-mono text-slate-500">{r.admission_number} • {r.phone} • PIN: {r.rep_pin}</p>
                </div>
                <button type="button" onClick={async () => { await toggleClassRepApproval(pin, r.id, !r.is_approved, r.full_name); await onRefresh(); }} className={`px-2.5 py-1.5 rounded font-bold ${r.is_approved ? 'bg-amber-100 text-amber-800' : 'bg-emerald-700 text-white'}`}>
                  {r.is_approved ? 'Suspend' : 'Approve Rep'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {isMaster && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleCreate} className="bg-white p-5 rounded-xl border space-y-3 text-xs">
              <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><UserPlus className="w-4 h-4 text-emerald-700" /> Issue Sub-Admin / Operator PIN</h2>
              <input type="text" required placeholder="Operator Full Name" value={fullName} onChange={(e) => setFullName(e.target.value.toUpperCase())} className="w-full p-2.5 border rounded-lg bg-white text-slate-900" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required placeholder="Role (e.g. Print Operator)" value={roleLabel} onChange={(e) => setRoleLabel(e.target.value)} className="p-2.5 border rounded-lg bg-white text-slate-900" />
                <input type="text" required maxLength={6} pattern="\d{6}" placeholder="6-Digit PIN" value={subPin} onChange={(e) => setSubPin(e.target.value)} className="p-2.5 border rounded-lg font-mono bg-white text-slate-900" />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-slate-700 font-semibold">
                <label className="flex items-center gap-2"><input type="checkbox" checked={canApprove} onChange={(e) => setCanApprove(e.target.checked)} /> Approve Paid Batches</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={canPrint} onChange={(e) => setCanPrint(e.target.checked)} /> Print &amp; Bundle Cards</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={canReissue} onChange={(e) => setCanReissue(e.target.checked)} /> Reissue Lost Cards</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={canEditStudents} onChange={(e) => setCanEditStudents(e.target.checked)} /> Edit / Delete Students</label>
              </div>
              <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold">{saving ? 'Saving...' : 'Create / Update Sub-Admin'}</button>
            </form>

            <div className="bg-white p-5 rounded-xl border space-y-2 text-xs">
              <h3 className="font-bold text-sm text-slate-900">Active Sub-Admins ({subAdmins.length})</h3>
              <div className="divide-y max-h-64 overflow-y-auto">
                {subAdmins.length === 0 ? <p className="text-slate-500 py-4">No Sub-Admins added yet.</p> : subAdmins.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{s.full_name} <span className="font-mono text-emerald-700">({s.pin})</span></p>
                      <p className="text-slate-500">{s.role_label} • {[s.can_approve && 'Approve', s.can_print && 'Print', s.can_reissue && 'Reissue', s.can_edit_students && 'Edit'].filter(Boolean).join(', ')}</p>
                    </div>
                    <button type="button" onClick={async () => { if (confirm(`Revoke ${s.full_name}?`)) { await deleteSubAdminAccount(pin, s.id, s.full_name); await onRefresh(); } }} className="px-2.5 py-1.5 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1"><Trash2 className="w-3 h-3" /> Revoke</button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><History className="w-4 h-4 text-emerald-700" /> Admin &amp; Sub-Admin Audit Trail ({auditLogs.length})</h3>
            <div className="divide-y max-h-80 overflow-y-auto">
              {auditLogs.length === 0 ? <p className="text-slate-500 py-3">No audit events recorded yet.</p> : auditLogs.map((log) => (
                <div key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{log.actor_name} <span className="font-normal text-slate-500">({log.actor_role})</span> • <span className="font-mono text-emerald-700">{log.action_type}</span></p>
                    <p className="text-slate-600">{log.details}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">{new Date(log.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
