'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Printer, Pencil, Trash2, Send, KeyRound, RotateCcw, Download } from 'lucide-react';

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
  onReissue: (adm: string) => void;
  onAddLecturer: (staffId: string, fullName: string, deptId: string, personalPin: string) => void;
  onDeleteLecturer: (id: string, name: string) => void;
  onSavePricing: (cardFee: number, renewalFee: number, reissueFee: number, sugPct: number, repPct: number, assocId: string, assocPct: number) => void;
  onSaveRolePins: (sugPin: string, examPin: string, assocId: string, assocPin: string) => void;
  onSaveSubaccounts: (sugSub: string, assocId: string, assocSub: string) => void;
  onNewSession: (nextSession: string, promoteLevels: boolean) => void;
  onRotateTenure: (nextTenure: string) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onSendPayout: (payload: any) => void;
}

export function PrintAndReissueTabs({
  activeTab, data, paidFiltered, filterDept, filterLevel, pin, loading,
  onStatusChange, onReissue, onAddLecturer, onDeleteLecturer, onSavePricing,
  onSaveRolePins, onNewSession, onRotateTenure, onSendPayout,
}: Props) {
  const [printIds, setPrintIds] = useState<string[]>([]);
  const [reissueAdm, setReissueAdm] = useState('');
  const [staffId, setStaffId] = useState('');
  const [lecName, setLecName] = useState('');
  const [lecDept, setLecDept] = useState(filterDept);
  const [lecPin, setLecPin] = useState('');

  const defaultAssoc = data?.associations?.[0];
  const [cardFee, setCardFee] = useState(String(data?.pricing?.card_fee_ngn ?? 1500));
  const [renewalFee, setRenewalFee] = useState(String(data?.pricing?.renewal_fee_ngn ?? 1000));
  const [reissueFee, setReissueFee] = useState(String(data?.pricing?.reissue_fee_ngn ?? 1500));
  const [sugPct, setSugPct] = useState(String(data?.pricing?.sug_percentage ?? 15));
  const [repPct, setRepPct] = useState(String(data?.pricing?.class_rep_percentage ?? 5));
  const [targetAssoc, setTargetAssoc] = useState(defaultAssoc?.id || '');
  const [assocPct, setAssocPct] = useState(String(defaultAssoc?.percentage ?? 15));

  const [sugPin, setSugPin] = useState(String(data?.pricing?.sug_pin ?? '556677'));
  const [examPin, setExamPin] = useState(String(data?.pricing?.exam_officer_pin ?? '224678'));
  const [pinAssoc, setPinAssoc] = useState(defaultAssoc?.id || '');
  const [assocPin, setAssocPin] = useState(String(defaultAssoc?.chapter_pin ?? '334455'));
  const [nextSession, setNextSession] = useState('');
  const [promoteLevels, setPromoteLevels] = useState(true);
  const [nextTenure, setNextTenure] = useState('');

  const [payType, setPayType] = useState<'SUG' | 'ASSOCIATION'>('SUG');
  const [payAssoc, setPayAssoc] = useState(defaultAssoc?.id || '');
  const [payAmount, setPayAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [acctNo, setAcctNo] = useState('');
  const [txRef, setTxRef] = useState('');

  if (activeTab === 'lecturers') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={(e) => { e.preventDefault(); onAddLecturer(staffId, lecName, lecDept || filterDept, lecPin); setStaffId(''); setLecName(''); setLecPin(''); }} className="bg-white p-5 rounded-xl border space-y-3">
          <h2 className="font-bold text-slate-900">Issue / Edit Lecturer Staff ID &amp; PIN</h2>
          <input type="text" required placeholder="Staff ID (e.g. UDUS-LEC-02)" value={staffId} onChange={(e) => setStaffId(e.target.value.toUpperCase())} className="w-full px-3 py-2 border rounded-lg font-mono text-sm uppercase bg-white text-slate-900" />
          <input type="text" required placeholder="Lecturer Full Name" value={lecName} onChange={(e) => setLecName(e.target.value.toUpperCase())} className="w-full px-3 py-2 border rounded-lg text-sm uppercase bg-white text-slate-900" />
          <select value={lecDept || filterDept} onChange={(e) => setLecDept(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm bg-white text-slate-900">{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}{data?.departments.map((d: any) => <option key={d.id} value={d.id} className="bg-white text-slate-900">{d.name} ({d.code})</option>)}</select>
          <input type="text" required maxLength={6} pattern="\d{6}" placeholder="6-Digit Personal PIN" value={lecPin} onChange={(e) => setLecPin(e.target.value)} className="w-full px-3 py-2 border rounded-lg font-mono text-sm bg-white text-slate-900" />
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
                  <button type="button" onClick={() => { if (confirm(`Remove ${l.full_name}?`)) onDeleteLecturer(l.id, l.full_name); }} className="px-2 py-1 rounded bg-red-100 text-red-700 font-bold flex items-center gap-1"><Trash2 className="w-3 h-3" /> Remove</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (activeTab === 'print') {
    const activeIds = printIds.length > 0 ? printIds : paidFiltered.map((s) => s.id);
    const printUrl = `/admin/print?dept=${filterDept}&level=${filterLevel}&pin=${encodeURIComponent(pin)}${printIds.length > 0 ? `&ids=${printIds.join(',')}` : ''}`;

    function copyWhatsAppBroadcast() {
      const targetStudents = paidFiltered.filter((s) => activeIds.includes(s.id));
      const deptObj = data?.departments?.find((d: { id: string }) => d.id === filterDept);
      const lines = targetStudents.map((s, idx) => `${idx + 1}. ${s.full_name} (${s.admission_number})`);
      const msg = [
        `*UDUS SMART QR ID — READY FOR PICKUP*`,
        `Department: *${deptObj?.name || ''} (${filterLevel} Level)*`,
        `Total Cards: *${targetStudents.length}*`,
        ``,
        ...lines,
        ``,
        `Please collect your laminated Smart QR ID card from your Class Rep.`,
      ].join('\n');
      navigator.clipboard.writeText(msg);
      alert(`Copied WhatsApp pickup list for ${targetStudents.length} student(s)! Paste into WhatsApp.`);
    }

    return (
      <div className="bg-white p-5 rounded-xl border space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-bold text-slate-900">Verified Paid Print Queue ({paidFiltered.length})</h2><p className="text-xs text-slate-500">Tick specific Paid students or leave unticked to select all Paid in this group</p></div>
          <div className="flex flex-wrap gap-2">
            <a href={printUrl} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"><Printer className="w-4 h-4" /> Print Selected ({activeIds.length})</a>
            <button type="button" onClick={() => onStatusChange(activeIds, 'Printed & Bundled')} className="px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold">Mark Bundled</button>
            <button type="button" onClick={() => onStatusChange(activeIds, 'Handed to Class Rep')} className="px-3 py-2 rounded-lg bg-slate-800 text-white text-xs font-bold">Mark Handed to Rep</button>
            <button type="button" onClick={copyWhatsAppBroadcast} className="px-3 py-2 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">Copy WhatsApp List</button>
          </div>
        </div>
        <div className="divide-y">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {paidFiltered.map((s: any) => (
            <label key={s.id} className="py-2 flex items-center justify-between text-sm cursor-pointer">
              <div className="flex items-center gap-3">
                <input type="checkbox" checked={printIds.includes(s.id)} onChange={() => setPrintIds((p) => p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id])} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.passport_url} alt="" className="w-8 h-9 object-cover rounded border" />
                <div><p className="font-semibold text-slate-900">{s.full_name} (v{s.card_version})</p><p className="text-xs font-mono text-slate-500">{s.admission_number}</p></div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800">{s.print_status}</span>
            </label>
          ))}
        </div>
      </div>
    );
  }
  if (activeTab === 'ledger') {
    function downloadMasterBackup() {
      const wb = XLSX.utils.book_new();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const studentRows = (data?.students || []).map((s: any) => ({
        Admission_No: s.admission_number, Full_Name: s.full_name, Department: s.departments?.code || '',
        Level: s.level, Status: s.payment_status, Print_Stage: s.print_status,
        Returning_Cardholder: s.is_returning ? 'Yes' : 'No', Card_Version: s.card_version,
        Ref_Code: s.reference_code, QR_Token: s.qr_token,
      }));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const batchRows = (data?.batches || []).map((b: any) => ({
        Batch_Code: b.batch_code, Class_Rep: b.class_rep_name, Department: b.departments?.code || '',
        Level: b.level, Students: b.student_count, Gross_NGN: b.gross_amount_ngn,
        Assoc_Cut_NGN: b.rep_commission_ngn, SUG_Cut_NGN: b.sug_commission_ngn,
        Net_NGN: b.net_remitted_ngn, Session: b.academic_session,
      }));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const payoutRows = (data?.payouts || []).map((p: any) => ({
        Recipient: p.recipient_label, Amount_NGN: p.amount_ngn, Bank: p.bank_name,
        Account: p.account_number, Tx_Ref: p.transaction_ref, Status: p.status, Note: p.dispute_note || '',
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(studentRows), 'Students');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(batchRows), 'Remittance_Batches');
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payoutRows), 'Payout_Transfers');
      XLSX.writeFile(wb, `UDUS_SmartQR_Master_Backup_${new Date().toISOString().slice(0, 10)}.xlsx`);
    }

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={(e) => { e.preventDefault(); onSaveRolePins(sugPin, examPin, pinAssoc || defaultAssoc?.id, assocPin); }} className="bg-white p-5 rounded-xl border space-y-3 text-xs">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><KeyRound className="w-4 h-4 text-emerald-700" /> Executive &amp; Association Chapter PINs</h2>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="font-bold text-slate-700">SUG Audit PIN</label><input type="text" maxLength={6} pattern="\d{6}" required value={sugPin} onChange={(e) => setSugPin(e.target.value)} className="w-full mt-1 p-2 border rounded font-mono bg-white text-slate-900" /></div>
              <div><label className="font-bold text-slate-700">Exam Officer PIN</label><input type="text" maxLength={6} pattern="\d{6}" required value={examPin} onChange={(e) => setExamPin(e.target.value)} className="w-full mt-1 p-2 border rounded font-mono bg-white text-slate-900" /></div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t">
              <div className="col-span-2"><label className="font-bold text-slate-700">Association (NACOS, NIMELSSA...)</label><select value={pinAssoc || defaultAssoc?.id || ''} onChange={(e) => { setPinAssoc(e.target.value); const a = data?.associations?.find((x: { id: string }) => x.id === e.target.value); if (a) setAssocPin(String(a.chapter_pin || '334455')); }} className="w-full mt-1 p-2 border rounded bg-white text-slate-900">{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}{(data?.associations || []).map((a: any) => <option key={a.id} value={a.id} className="bg-white text-slate-900">{a.code} — {a.name} (PIN: {a.chapter_pin})</option>)}</select></div>
              <div><label className="font-bold text-slate-700">Chapter PIN</label><input type="text" maxLength={6} pattern="\d{6}" required value={assocPin} onChange={(e) => setAssocPin(e.target.value)} className="w-full mt-1 p-2 border rounded font-mono bg-white text-slate-900" /></div>
            </div>
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold">Save Role &amp; Chapter PINs</button>
          </form>

          <div className="bg-white p-5 rounded-xl border space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><RotateCcw className="w-4 h-4 text-amber-700" /> Annual Session Freeze &amp; Backup</h2>
              <button type="button" onClick={downloadMasterBackup} className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold flex items-center gap-1"><Download className="w-3.5 h-3.5" /> Backup Excel (.xlsx)</button>
            </div>
            <p className="text-slate-600">Session: <strong>{data?.pricing?.active_session}</strong> • Tenure: <strong>{data?.pricing?.active_tenure}</strong></p>
            <form onSubmit={(e) => { e.preventDefault(); if (confirm(`Freeze all cards for ${nextSession}${promoteLevels ? ' and promote 100L–400L students by +100L' : ''}?`)) { onNewSession(nextSession, promoteLevels); setNextSession(''); } }} className="space-y-2">
              <label className="flex items-center gap-2 text-slate-700 font-semibold"><input type="checkbox" checked={promoteLevels} onChange={(e) => setPromoteLevels(e.target.checked)} /> Automatically promote Paid students by +100 Level (100L → 500L)</label>
              <div className="flex gap-2">
                <input type="text" required placeholder="New Session (e.g. 2026/2027)" value={nextSession} onChange={(e) => setNextSession(e.target.value)} className="flex-1 p-2 border rounded bg-white text-slate-900" />
                <button type="submit" disabled={loading} className="px-3 py-2 bg-amber-600 text-white font-bold rounded-lg">Start Session</button>
              </div>
            </form>
            <form onSubmit={(e) => { e.preventDefault(); if (confirm(`Reset all SUG & Association PINs for ${nextTenure}?`)) { onRotateTenure(nextTenure); setNextTenure(''); } }} className="flex gap-2 pt-2 border-t">
              <input type="text" required placeholder="New Tenure (e.g. 2026/2027 EXCO)" value={nextTenure} onChange={(e) => setNextTenure(e.target.value)} className="flex-1 p-2 border rounded bg-white text-slate-900" />
              <button type="submit" disabled={loading} className="px-3 py-2 bg-slate-900 text-white font-bold rounded-lg">Reset Exco PINs</button>
            </form>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={(e) => { e.preventDefault(); onSavePricing(Number(cardFee), Number(renewalFee), Number(reissueFee), Number(sugPct), Number(repPct), targetAssoc || defaultAssoc?.id, Number(assocPct)); }} className="bg-white p-5 rounded-xl border space-y-3 text-xs">
            <h2 className="font-bold text-sm text-slate-900">Negotiated Fees &amp; Percentage Splits (Editable Anytime)</h2>
            <div className="grid grid-cols-3 gap-2">
              <div><label className="font-bold text-slate-700">New Card (₦)</label><input type="number" required value={cardFee} onChange={(e) => setCardFee(e.target.value)} className="w-full mt-1 p-2 border rounded bg-white text-slate-900" /></div>
              <div><label className="font-bold text-slate-700">Renewal (₦)</label><input type="number" required value={renewalFee} onChange={(e) => setRenewalFee(e.target.value)} className="w-full mt-1 p-2 border rounded bg-white text-slate-900" /></div>
              <div><label className="font-bold text-slate-700">Reissue (₦)</label><input type="number" required value={reissueFee} onChange={(e) => setReissueFee(e.target.value)} className="w-full mt-1 p-2 border rounded bg-white text-slate-900" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t">
              <div><label className="font-bold text-slate-700">SUG Share (%)</label><input type="number" step="0.1" required value={sugPct} onChange={(e) => setSugPct(e.target.value)} className="w-full mt-1 p-2 border rounded bg-white text-slate-900" /></div>
              <div><label className="font-bold text-slate-700">Class Rep % (Bonus)</label><input type="number" step="0.1" required value={repPct} onChange={(e) => setRepPct(e.target.value)} className="w-full mt-1 p-2 border rounded bg-white text-slate-900" /></div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t">
              <div className="col-span-2"><label className="font-bold text-slate-700">Association Chapter</label><select value={targetAssoc || defaultAssoc?.id || ''} onChange={(e) => { setTargetAssoc(e.target.value); const a = data?.associations?.find((x: { id: string }) => x.id === e.target.value); if (a) setAssocPct(String(a.percentage)); }} className="w-full mt-1 p-2 border rounded bg-white text-slate-900">{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}{(data?.associations || []).map((a: any) => <option key={a.id} value={a.id} className="bg-white text-slate-900">{a.code} — {a.name} ({a.percentage}%)</option>)}</select></div>
              <div><label className="font-bold text-slate-700">Chapter %</label><input type="number" step="0.1" required value={assocPct} onChange={(e) => setAssocPct(e.target.value)} className="w-full mt-1 p-2 border rounded bg-white text-slate-900" /></div>
            </div>
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-bold">Update Agreed Prices &amp; Percentages</button>
          </form>

          <form onSubmit={(e) => { e.preventDefault(); const aObj = data?.associations?.find((x: { id: string }) => x.id === (payAssoc || defaultAssoc?.id)); onSendPayout({ recipientType: payType, associationId: payAssoc || defaultAssoc?.id, recipientLabel: payType === 'SUG' ? 'UDUS SUG EXECUTIVE' : `${aObj?.code} (${aObj?.name})`, amount: Number(payAmount), bankName, accountNumber: acctNo, transactionRef: txRef }); setPayAmount(''); setTxRef(''); }} className="bg-white p-5 rounded-xl border space-y-3 text-xs">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5"><Send className="w-4 h-4 text-emerald-700" /> Send Payout &amp; Transaction Details</h2>
            <div className="grid grid-cols-2 gap-2">
              <select value={payType} onChange={(e) => setPayType(e.target.value as 'SUG' | 'ASSOCIATION')} className="p-2 border rounded bg-white text-slate-900"><option value="SUG">SUG (School-Wide Share)</option><option value="ASSOCIATION">Association Chapter Share</option></select>
              {payType === 'ASSOCIATION' && <select value={payAssoc || defaultAssoc?.id || ''} onChange={(e) => setPayAssoc(e.target.value)} className="p-2 border rounded bg-white text-slate-900">{/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}{(data?.associations || []).map((a: any) => <option key={a.id} value={a.id} className="bg-white text-slate-900">{a.code}</option>)}</select>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" required placeholder="Amount Sent (₦)" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="p-2 border rounded bg-white text-slate-900" />
              <input type="text" required placeholder="Bank Name" value={bankName} onChange={(e) => setBankName(e.target.value)} className="p-2 border rounded bg-white text-slate-900" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" required placeholder="Account No" value={acctNo} onChange={(e) => setAcctNo(e.target.value)} className="p-2 border rounded font-mono bg-white text-slate-900" />
              <input type="text" required placeholder="Tx Session / Ref ID" value={txRef} onChange={(e) => setTxRef(e.target.value)} className="p-2 border rounded font-mono bg-white text-slate-900" />
            </div>
            <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold">Record Transfer (Pending Approval)</button>
          </form>
        </div>

        <div className="bg-white p-5 rounded-xl border overflow-x-auto text-xs">
          <h3 className="font-bold text-sm text-slate-900 mb-2">Outgoing Payouts &amp; Confirmation Status</h3>
          <table className="w-full text-left"><thead className="bg-slate-50 border-b text-slate-700"><tr><th className="p-2">Recipient</th><th className="p-2">Amount</th><th className="p-2">Bank &amp; Account</th><th className="p-2">Tx Ref</th><th className="p-2">Status</th></tr></thead>
            <tbody className="divide-y text-slate-800">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data?.payouts || []).map((p: any) => (
                <tr key={p.id}><td className="p-2 font-bold">{p.recipient_label}</td><td className="p-2 font-bold text-emerald-700">₦{Number(p.amount_ngn).toLocaleString()}</td><td className="p-2">{p.bank_name} • {p.account_number}</td><td className="p-2 font-mono">{p.transaction_ref}</td><td className="p-2 font-bold">{p.status}{p.dispute_note ? ` (${p.dispute_note})` : ''}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <form onSubmit={(e) => { e.preventDefault(); onReissue(reissueAdm); setReissueAdm(''); }} className="bg-white p-5 rounded-xl border space-y-3">
        <h2 className="font-bold text-slate-900">Lost / Damaged Card Replacement</h2>
        <p className="text-xs text-slate-500">Billed at current reissue fee: <strong>₦{Number(data?.pricing?.reissue_fee_ngn || 0).toLocaleString()}</strong></p>
        <input type="text" required placeholder="Student Admission Number" value={reissueAdm} onChange={(e) => setReissueAdm(e.target.value.toUpperCase())} className="w-full px-3 py-2 border rounded-xl font-mono text-sm uppercase bg-white text-slate-900" />
        <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl bg-red-700 text-white font-bold text-sm">Revoke Old QR &amp; Reissue Card</button>
      </form>
      <div className="bg-white p-5 rounded-xl border space-y-2">
        <h3 className="font-bold text-slate-900">Blacklisted QR Tokens ({data?.revokedTokens.length || 0})</h3>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {data?.revokedTokens.map((r: any) => <div key={r.id} className="py-1.5 border-b text-xs"><p className="font-mono font-bold text-red-700">{r.revoked_qr_token}</p><p className="text-slate-500">Adm: {r.admission_number}</p></div>)}
      </div>
    </div>
  );
}
