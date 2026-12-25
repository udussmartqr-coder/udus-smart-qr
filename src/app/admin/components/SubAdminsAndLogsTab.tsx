'use client';

import React, { useState } from 'react';
import { saveSubAdminAccount, deleteSubAdminAccount } from '../subAdminActions';
import { UserPlus, Trash2, History } from 'lucide-react';

interface Props {
  pin: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  subAdmins: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  auditLogs: any[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: { type: 'ok' | 'err'; text: string }) => void;
}

export function SubAdminsAndLogsTab({ pin, subAdmins, auditLogs, onRefresh, onNotify }: Props) {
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
    const res = await saveSubAdminAccount(pin, {
      fullName, roleLabel, subPin, canApprove, canPrint, canReissue, canEditStudents,
    });
    setSaving(false);
    if (!res.success) {
      onNotify({ type: 'err', text: res.error || 'Failed to save Sub-Admin.' });
      return;
    }
    onNotify({ type: 'ok', text: `Sub-Admin ${fullName.toUpperCase()} saved!` });
    setFullName('');
    setSubPin('');
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreate} className="bg-white p-5 rounded-xl border space-y-3 text-xs">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-emerald-700" /> Issue Sub-Admin / Operator PIN
          </h2>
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
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold">
            {saving ? 'Saving...' : 'Create / Update Sub-Admin'}
          </button>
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
                <button type="button" onClick={async () => { if (confirm(`Revoke ${s.full_name}?`)) { await deleteSubAdminAccount(pin, s.id, s.full_name); await onRefresh(); } }} className="px-2.5 py-1.5 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1">
                  <Trash2 className="w-3 h-3" /> Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
          <History className="w-4 h-4 text-emerald-700" /> Admin &amp; Sub-Admin Audit Trail ({auditLogs.length})
        </h3>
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
    </div>
  );
}
