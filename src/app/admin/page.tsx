'use client';

import React, { useState } from 'react';
import {
  verifyAdminPin, fetchAdminDashboardData, approveClassRepBatch,
  updatePrintStatus, reissueLostCard, registerLecturerAccount,
  deleteLecturerAccount, updateStudentRecord, deleteStudentRecord,
  updateSystemPricing, createPayoutTransfer, updateRolePins,
  startNewAcademicSession, rotateExecutiveTenurePins,
} from './actions';
import { PrintAndReissueTabs } from './components/PrintAndReissueTabs';
import { AdminOversightTabs } from './components/AdminOversightTabs';
import { SubAdminsAndLogsTab } from './components/SubAdminsAndLogsTab';
import { Shield, Users, Printer, Receipt, RefreshCw, CheckSquare, Lock, Search, GraduationCap, UserCog, Eye, ShieldAlert, EyeOff, LogOut } from 'lucide-react';

export default function AdminHubPage() {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'approve' | 'print' | 'lecturers' | 'students' | 'oversight' | 'ledger' | 'reissue' | 'subadmins'>('approve');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [filterDept, setFilterDept] = useState('');
  const [filterLevel, setFilterLevel] = useState('100');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pasteBox, setPasteBox] = useState('');
  const [classRepName, setClassRepName] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadAll(adminPin: string) {
    setLoading(true);
    const res = await fetchAdminDashboardData(adminPin);
    if (res.authorized) {
      setAuthenticated(true);
      setData(res);
      if (!filterDept && res.departments.length > 0) setFilterDept(res.departments[0].id);
      const perms = res.actor.permissions;
      if (!perms.approve && perms.print) setActiveTab('print');
      else if (!perms.approve && perms.reissue) setActiveTab('reissue');
      else if (!perms.approve && perms.editStudents) setActiveTab('students');
    } else setBanner({ type: 'err', text: 'Invalid Admin or Operator PIN.' });
    setLoading(false);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (await verifyAdminPin(pin)) await loadAll(pin);
    else setBanner({ type: 'err', text: 'Access Denied: Incorrect PIN (5 failed attempts triggers a 15-min lockout).' });
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={handleLogin} className="max-w-sm w-full bg-white rounded-2xl p-6 shadow-xl space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <h1 className="text-lg font-bold text-center text-slate-900">UDUS Authorized Admin Hub</h1>
          {banner && <p className="text-xs text-red-600 bg-red-50 p-2 rounded text-center">{banner.text}</p>}
          <div className="relative">
            <input type={showPin ? 'text' : 'password'} inputMode="numeric" required placeholder="••••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-slate-50 border-2 border-slate-400 focus:border-emerald-700 rounded-xl text-slate-900 placeholder:text-slate-400 outline-none" />
            <button type="button" onClick={() => setShowPin((v) => !v)} className="absolute right-3 top-3.5 text-slate-500 hover:text-slate-800">{showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>
          </div>
          <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm">Unlock Admin Hub</button>
        </form>
      </main>
    );
  }

  const actor = data?.actor;
  const perms = actor?.permissions || {};
  const q = searchQuery.trim().toUpperCase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const unpaid = (data?.students || []).filter((s: any) => s.payment_status === 'Unpaid' && s.department_id === filterDept && String(s.level) === filterLevel && (!q || s.full_name.includes(q) || s.admission_number.includes(q) || (s.reference_code || '').includes(q)));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paid = (data?.students || []).filter((s: any) => s.payment_status === 'Paid' && s.department_id === filterDept && String(s.level) === filterLevel && (!q || s.full_name.includes(q) || s.admission_number.includes(q)));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const openTickets = (data?.complaints || []).filter((c: any) => c.status === 'Open').length;

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    const deptObj = data.departments.find((d: { id: string }) => d.id === filterDept);
    setLoading(true);
    const res = await approveClassRepBatch({ pin, studentIds: selectedIds, classRepName, facultyId: deptObj.faculty_id, departmentId: filterDept, level: Number(filterLevel) });
    setBanner(res.success ? { type: 'ok', text: `Batch ${res.batchCode} approved (${res.newCount} new cards queued, ${res.renewalCount} renewals reactivated)!` } : { type: 'err', text: res.error || 'Failed' });
    if (res.success) { setSelectedIds([]); setPasteBox(''); await loadAll(pin); }
    setLoading(false);
  }
  return (
    <main className="min-h-screen bg-slate-100 pb-12">
      <header className="bg-emerald-900 text-white px-6 py-4 shadow">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-emerald-300" />
            <div>
              <h1 className="font-bold text-lg leading-tight">UDUS Admin Hub • <span className="text-emerald-300 text-sm">{actor?.name}</span></h1>
              <p className="text-[11px] text-emerald-200 font-mono">Session: {data?.pricing?.active_session} • {actor?.role}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            {perms.approve && <button onClick={() => setActiveTab('approve')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'approve' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><Users className="w-3.5 h-3.5" /> Approval</button>}
            {perms.print && <button onClick={() => setActiveTab('print')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'print' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><Printer className="w-3.5 h-3.5" /> Print</button>}
            {actor?.isMaster && <button onClick={() => setActiveTab('lecturers')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'lecturers' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><GraduationCap className="w-3.5 h-3.5" /> Lecturers</button>}
            {perms.editStudents && <button onClick={() => setActiveTab('students')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'students' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><UserCog className="w-3.5 h-3.5" /> Students</button>}
            {actor?.isMaster && <button onClick={() => setActiveTab('oversight')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'oversight' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><Eye className="w-3.5 h-3.5" /> All Attendance</button>}
            {actor?.isMaster && <button onClick={() => setActiveTab('ledger')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'ledger' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><Receipt className="w-3.5 h-3.5" /> PINs &amp; Pricing</button>}
            {perms.reissue && <button onClick={() => setActiveTab('reissue')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'reissue' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><RefreshCw className="w-3.5 h-3.5" /> Reissue</button>}
            {(actor?.isMaster || perms.approve) && <button onClick={() => setActiveTab('subadmins')} className={`px-2.5 py-2 rounded-lg flex items-center gap-1 ${activeTab === 'subadmins' ? 'bg-white text-emerald-900' : 'bg-emerald-800'}`}><ShieldAlert className="w-3.5 h-3.5" /> Tickets &amp; Reps {openTickets > 0 && <span className="ml-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-extrabold">{openTickets}</span>}</button>}
            <button onClick={() => { setAuthenticated(false); setPin(''); setData(null); }} className="px-2.5 py-2 rounded-lg bg-red-800 hover:bg-red-700 text-white flex items-center gap-1"><LogOut className="w-3.5 h-3.5" /> Lock</button>
          </div>
        </div>
      </header>
      <div className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
        {banner && <div className={`p-3.5 rounded-xl text-sm font-medium border ${banner.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>{banner.text}</div>}
        {(activeTab === 'approve' || activeTab === 'print') && (
          <div className="bg-white p-4 rounded-xl border flex flex-wrap gap-3">
            <select value={filterDept} onChange={(e) => { setFilterDept(e.target.value); setSelectedIds([]); }} className="flex-1 px-3 py-2 border rounded-lg text-sm bg-white text-slate-900">{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}{data?.departments.map((d: any) => <option key={d.id} value={d.id} className="bg-white text-slate-900">{d.name} ({d.code})</option>)}</select>
            <select value={filterLevel} onChange={(e) => { setFilterLevel(e.target.value); setSelectedIds([]); }} className="w-36 px-3 py-2 border rounded-lg text-sm bg-white text-slate-900">{[100, 200, 300, 400, 500].map((l) => <option key={l} value={l} className="bg-white text-slate-900">{l} Level</option>)}</select>
            <input type="text" placeholder="Filter Name, Adm No, or Ref..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-60 px-3 py-2 border rounded-lg text-sm bg-white text-slate-900" />
          </div>
        )}
        {activeTab === 'approve' && perms.approve ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white p-5 rounded-xl border space-y-4">
              <div className="flex justify-between"><h2 className="font-bold text-slate-900">Unpaid ({unpaid.length})</h2>{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}<button type="button" onClick={() => setSelectedIds(unpaid.map((s: any) => s.id))} className="text-xs text-emerald-700 font-bold">Select All</button></div>
              <div className="flex gap-2">
                <textarea rows={2} placeholder="Paste Admission Numbers..." value={pasteBox} onChange={(e) => setPasteBox(e.target.value)} className="flex-1 text-xs font-mono p-2 border rounded-lg bg-white text-slate-900" />
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <button type="button" onClick={() => { const t = pasteBox.toUpperCase().split(/[\s,;\n]+/); setSelectedIds(unpaid.filter((s: any) => t.includes(s.admission_number)).map((s: any) => s.id)); }} className="px-3 bg-slate-800 text-white text-xs rounded-lg flex items-center gap-1"><Search className="w-3.5 h-3.5" /> Match</button>
              </div>
              <div className="divide-y max-h-80 overflow-y-auto">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {unpaid.map((s: any) => (
                  <label key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm cursor-pointer">
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => setSelectedIds((p) => p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id])} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.passport_url} alt="" className="w-8 h-9 object-cover rounded border" />
                      <div><p className="font-semibold text-slate-900">{s.full_name}</p><p className="text-xs font-mono text-slate-500">{s.admission_number} • Ref: {s.reference_code}</p></div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.is_returning ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'}`}>
                      {s.is_returning ? `RENEWAL ₦${Number(data?.pricing?.renewal_fee_ngn ?? 1000).toLocaleString()}` : `NEW ₦${Number(data?.pricing?.card_fee_ngn ?? 1500).toLocaleString()}`}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <form onSubmit={handleApprove} className="bg-white p-5 rounded-xl border space-y-3 h-fit">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5"><CheckSquare className="w-4 h-4 text-emerald-700" /> Batch ({selectedIds.length})</h3>
              <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded border">New: <strong>₦{Number(data?.pricing?.card_fee_ngn ?? 1500).toLocaleString()}</strong> • Renewal (No Print): <strong>₦{Number(data?.pricing?.renewal_fee_ngn ?? 1000).toLocaleString()}</strong></p>
              <input type="text" required placeholder="Class Rep Full Name *" value={classRepName} onChange={(e) => setClassRepName(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900" />
              <button type="submit" disabled={loading || selectedIds.length === 0} className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold text-sm">Approve &amp; Activate ({selectedIds.length})</button>
            </form>
          </div>
        ) : activeTab === 'subadmins' && (actor?.isMaster || perms.approve) ? (
          <SubAdminsAndLogsTab
            pin={pin}
            isMaster={Boolean(actor?.isMaster)}
            subAdmins={data?.subAdmins || []}
            auditLogs={data?.auditLogs || []}
            classReps={data?.classReps || []}
            repSubmissions={data?.repSubmissions || []}
            complaints={data?.complaints || []}
            departments={data?.departments || []}
            onRefresh={() => loadAll(pin)}
            onNotify={setBanner}
          />
        ) : activeTab === 'students' || activeTab === 'oversight' ? (
          <AdminOversightTabs
            activeTab={activeTab} pin={pin} data={data}
            onUpdateStudent={async (id, upd) => { const r = await updateStudentRecord(pin, id, upd); setBanner(r.success ? { type: 'ok', text: 'Student updated!' } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onDeleteStudent={async (id, name) => { const r = await deleteStudentRecord(pin, id); setBanner(r.success ? { type: 'ok', text: `Deleted ${name}` } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
          />
        ) : (
          <PrintAndReissueTabs
            activeTab={activeTab as 'print' | 'ledger' | 'reissue' | 'lecturers'} data={data} paidFiltered={paid} filterDept={filterDept} filterLevel={filterLevel} pin={pin} loading={loading}
            onStatusChange={async (ids, next) => { await updatePrintStatus(pin, ids, next); await loadAll(pin); }}
            onReissue={async (adm) => { const r = await reissueLostCard(pin, adm); setBanner(r.success ? { type: 'ok', text: `Issued V${r.version} (${r.newToken})` } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onAddLecturer={async (sId, name, dId, pPin) => { const r = await registerLecturerAccount(pin, sId, name, dId, pPin); setBanner(r.success ? { type: 'ok', text: `Lecturer ${sId} saved!` } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onDeleteLecturer={async (id, name) => { const r = await deleteLecturerAccount(pin, id); setBanner(r.success ? { type: 'ok', text: `Removed ${name}` } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onSavePricing={async (c, ren, rFee, sPct, repP, aId, aPct) => { const r = await updateSystemPricing(pin, c, ren, rFee, sPct, repP, aId, aPct); setBanner(r.success ? { type: 'ok', text: 'SUG-approved prices & splits updated!' } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onSaveRolePins={async (sP, eP, aId, aP) => { const r = await updateRolePins(pin, sP, eP, aId, aP); setBanner(r.success ? { type: 'ok', text: 'SUG & Exam Officer PINs updated!' } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onSaveSubaccounts={async () => {}}
            onNewSession={async (sess, promote) => { const r = await startNewAcademicSession(pin, sess, promote); setBanner(r.success ? { type: 'ok', text: `Session ${sess} started! Cards frozen${promote ? ' & levels promoted (+100L)' : ''}.` } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onRotateTenure={async (ten) => { const r = await rotateExecutiveTenurePins(pin, ten); setBanner(r.success ? { type: 'ok', text: `Tenure rotated to ${ten}! New SUG PIN: ${r.newSugPin}` } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
            onSendPayout={async (p) => { const r = await createPayoutTransfer(pin, p); setBanner(r.success ? { type: 'ok', text: 'Disbursement recorded as Pending Confirmation!' } : { type: 'err', text: r.error || 'Failed' }); await loadAll(pin); }}
          />
        )}
      </div>
    </main>
  );
}
