'use client';

import React, { useState } from 'react';
import { Printer } from 'lucide-react';

interface Props {
  activeTab: 'print' | 'ledger' | 'reissue';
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
}

export function PrintAndReissueTabs({
  activeTab, data, paidFiltered, filterDept, filterLevel, pin, loading, onStatusChange, onReissue,
}: Props) {
  const [reissueAdm, setReissueAdm] = useState('');
  const [reissueFee, setReissueFee] = useState('0');

  if (activeTab === 'print') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unprintedIds = paidFiltered.filter((s: any) => s.print_status === 'Unprinted').map((s: any) => s.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bundledIds = paidFiltered.filter((s: any) => s.print_status === 'Printed & Bundled').map((s: any) => s.id);

    return (
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">Verified Paid Print Queue ({paidFiltered.length})</h2>
            <p className="text-xs text-slate-500">Grouped strictly by selected Department &amp; Level (8–10 cards per A4 page)</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/admin/print?dept=${filterDept}&level=${filterLevel}&pin=${encodeURIComponent(pin)}`} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5">
              <Printer className="w-4 h-4" /> Open A4 Print Sheet
            </a>
            <button type="button" onClick={() => onStatusChange(unprintedIds, 'Printed & Bundled')} className="px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold">
              Mark Printed &amp; Bundled
            </button>
            <button type="button" onClick={() => onStatusChange(bundledIds, 'Handed to Class Rep')} className="px-3 py-2 rounded-lg bg-slate-800 text-white text-xs font-bold">
              Mark Handed to Rep
            </button>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {paidFiltered.map((s: any) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.passport_url} alt="" className="w-8 h-9 object-cover rounded border" />
                <div>
                  <p className="font-semibold text-slate-900">{s.full_name} <span className="text-xs text-slate-400">(v{s.card_version})</span></p>
                  <p className="text-xs font-mono text-slate-500">{s.admission_number} • {s.qr_token}</p>
                </div>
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
      <div className="bg-white p-5 rounded-xl border border-slate-200 overflow-x-auto">
        <h2 className="font-bold text-slate-900 mb-4">Batch Financial Reconciliation Ledger</h2>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase border-b">
            <tr>
              <th className="p-2.5">Batch ID</th><th className="p-2.5">Class Rep</th><th className="p-2.5">Dept/Lvl</th>
              <th className="p-2.5">Cards</th><th className="p-2.5">Gross</th><th className="p-2.5">Rep Cut</th>
              <th className="p-2.5">SUG Cut</th><th className="p-2.5">Net Remitted</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {data?.batches.map((b: any) => (
              <tr key={b.id}>
                <td className="p-2.5 font-mono font-bold">{b.batch_code}</td>
                <td className="p-2.5">{b.class_rep_name}</td>
                <td className="p-2.5">{b.departments?.code} • {b.level}L</td>
                <td className="p-2.5 font-bold">{b.student_count}</td>
                <td className="p-2.5">₦{Number(b.gross_amount_ngn).toLocaleString()}</td>
                <td className="p-2.5">₦{Number(b.rep_commission_ngn).toLocaleString()}</td>
                <td className="p-2.5">₦{Number(b.sug_commission_ngn).toLocaleString()}</td>
                <td className="p-2.5 font-bold text-emerald-700">₦{Number(b.net_remitted_ngn).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <form onSubmit={(e) => { e.preventDefault(); onReissue(reissueAdm, Number(reissueFee) || 0); setReissueAdm(''); }} className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <h2 className="font-bold text-slate-900">Lost / Damaged Card Replacement</h2>
        <input type="text" required placeholder="Admission Number (e.g. 2512106084)" value={reissueAdm} onChange={(e) => setReissueAdm(e.target.value.toUpperCase())} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono text-sm uppercase text-slate-900" />
        <input type="number" min="0" placeholder="Replacement Fee (₦)" value={reissueFee} onChange={(e) => setReissueFee(e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-900" />
        <button type="submit" disabled={loading} className="w-full py-3 rounded-xl bg-red-700 text-white font-bold text-sm">Revoke Old QR &amp; Reissue Card</button>
      </form>
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
        <h3 className="font-bold text-slate-900">Blacklisted QR Tokens ({data?.revokedTokens.length || 0})</h3>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {data?.revokedTokens.map((r: any) => (
          <div key={r.id} className="py-1.5 border-b text-xs">
            <p className="font-mono font-bold text-red-700">{r.revoked_qr_token}</p>
            <p className="text-slate-500">Adm: {r.admission_number} • Fee: ₦{Number(r.replacement_fee_ngn).toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
