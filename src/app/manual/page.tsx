'use client';

import React, { useState } from 'react';
import { verifyAdminPin } from '../admin/actions';
import { Printer, ShieldCheck, Lock, Unlock } from 'lucide-react';

export default function SystemManualPage() {
  const [pin, setPin] = useState('');
  const [masterUnlocked, setMasterUnlocked] = useState(false);
  const [err, setErr] = useState(false);

  async function handleUnlockMaster(e: React.FormEvent) {
    e.preventDefault();
    if (await verifyAdminPin(pin)) {
      setMasterUnlocked(true);
      setErr(false);
    } else {
      setErr(true);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 py-8 px-4 print:bg-white print:py-0 print:px-0">
      <div className="max-w-4xl mx-auto bg-white p-8 rounded-2xl border shadow-sm space-y-6 print:shadow-none print:border-none">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-emerald-800 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Usmanu Danfodiyo University, Sokoto (UDUS)</p>
            <h1 className="text-2xl font-extrabold text-slate-900">Smart QR Attendance &amp; ID System — Master Architecture</h1>
            <p className="text-xs text-slate-500 font-mono mt-1">Edge Compute: Cloudflare Workers (OpenNext) • DB/Storage: Supabase PostgreSQL • Offline PWA: Dexie IndexedDB</p>
          </div>
          <button type="button" onClick={() => window.print()} className="print:hidden px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5">
            <Printer className="w-4 h-4" /> Print / Save as PDF
          </button>
        </div>

        {!masterUnlocked ? (
          <form onSubmit={handleUnlockMaster} className="print:hidden bg-slate-900 text-white p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" />
              <span><strong>Master Admin Technical Blueprint:</strong> Enter Master PIN to reveal full DB schema, cryptography &amp; sync diagrams.</span>
            </div>
            <div className="flex items-center gap-2">
              <input type="password" inputMode="numeric" maxLength={6} placeholder="Admin PIN" value={pin} onChange={(e) => setPin(e.target.value)} className="px-3 py-1.5 rounded bg-slate-800 border border-slate-600 font-mono text-white w-28 text-center" />
              <button type="submit" className="px-3 py-1.5 rounded bg-emerald-600 font-bold">Unlock</button>
              {err && <span className="text-red-400 font-bold">Invalid PIN</span>}
            </div>
          </form>
        ) : (
          <div className="print:hidden bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
            <Unlock className="w-4 h-4 text-emerald-700" /> Master Technical Blueprint Unlocked — Click &ldquo;Print / Save as PDF&rdquo; above to export the complete architecture.
          </div>
        )}

        <section className="space-y-2 text-xs">
          <h2 className="text-sm font-extrabold text-emerald-900 uppercase border-b pb-1">1. Portal Routes &amp; Role-Based Access Control (RBAC)</h2>
          <table className="w-full text-left border border-slate-200">
            <thead className="bg-emerald-900 text-white">
              <tr><th className="p-2">Route</th><th className="p-2">Stakeholder</th><th className="p-2">Auth Gate</th><th className="p-2">Scope &amp; Permissions</th></tr>
            </thead>
            <tbody className="divide-y text-slate-800">
              <tr><td className="p-2 font-mono font-bold">/register</td><td className="p-2">Students</td><td className="p-2">Public</td><td className="p-2">300×350px WebP photo compression (&lt;45KB), HMAC QR token, 5-digit ref code.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/status</td><td className="p-2">Students</td><td className="p-2">Public (Adm No)</td><td className="p-2">Live payment verification, card print status &amp; 75% course attendance tracker.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/rep</td><td className="p-2">Class Reps</td><td className="p-2">Approved Rep PIN</td><td className="p-2">Class payment selector, 95% net remittance calculator &amp; transfer submission.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/scan</td><td className="p-2">Lecturers &amp; Reps</td><td className="p-2">Staff PIN / Class PIN</td><td className="p-2">100% offline BarcodeDetector + jsQR loop, 0.8s cooldown, IndexedDB batch sync.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/lecturer</td><td className="p-2">Course Lecturers</td><td className="p-2">Staff ID + 6-Digit PIN</td><td className="p-2">Private session ledger, attendee logs, close active Class Session PINs.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/department</td><td className="p-2">20 Associations</td><td className="p-2">Chapter 6-Digit PIN</td><td className="p-2">Scoped revenue share (NACOS, NIMELSSA, LAWSAN, etc.), Confirm/Deny payouts.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/clearance</td><td className="p-2">Exam Officers</td><td className="p-2">Exam Officer PIN</td><td className="p-2">Co-taught session merge, 75% eligibility math, carryover tags, .xlsx export.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/transparency</td><td className="p-2">SUG Auditors</td><td className="p-2">SUG Audit PIN</td><td className="p-2">School-wide Paid count, SUG % share, two-step payout confirmation.</td></tr>
              <tr><td className="p-2 font-mono font-bold">/admin</td><td className="p-2">Master &amp; Sub-Admins</td><td className="p-2">Scoped 6-Digit PIN</td><td className="p-2">Batch &amp; Rep approval, A4 CR80 print, WhatsApp pickup list, CRUD, pricing &amp; audit logs.</td></tr>
            </tbody>
          </table>
        </section>
        {masterUnlocked && (
          <div className="space-y-6 pt-2">
            <section className="space-y-2 text-xs text-slate-800">
              <h2 className="text-sm font-extrabold text-emerald-900 uppercase border-b pb-1">2. Master Infrastructure &amp; Data Flow Diagram</h2>
              <pre className="bg-slate-950 text-emerald-300 p-4 rounded-xl font-mono text-[10.5px] overflow-x-auto leading-relaxed">{`[Student Phone (/register)] ---> Canvas 300x350 WebP (<45KB) ---> [Cloudflare Workers Edge]
[Class Rep Portal (/rep)]   ---> Net Remittance Batch Submit --------+
                                                                     |
  +------------------------------------------------------------------+
  | (Server Actions via Supabase service_role — Zero Public DB Writes)
  v
[Supabase PostgreSQL + RLS] <---> [Supabase Storage: student-passports (Public CDN)]
  |-- system_pricing (New/Renewal/Reissue Fees, SUG/Rep %, Role PINs, Active Session)
  |-- faculties & departments <--- association_departments ---> associations (20 Chapters)
  |-- students (HMAC QR Token, Payment Status, Print Status, is_returning, Card Version)
  |-- class_reps & pending_rep_submissions (1-Click Admin Verification Queue)
  |-- sub_admins & admin_audit_logs (Scoped Operator PINs + Immutable Audit Trail)
  |-- remittance_batches & payout_transfers (Pending -> Confirmed / Denied Escrow Trail)
  |-- revoked_tokens (Instant Lost-Card Blacklist synced to Offline Scanners)
  |-- lecturers & lecture_sessions (Co-Teaching Course Merge + 6-Digit Class PINs)
  +-- attendance_logs <=== bulk_sync_attendance() RPC (ON CONFLICT DO NOTHING)
                                   ^
                                   | (Batch Sync when Online)
[Lecturer / Rep Phone (/scan)] <---+--- [Dexie IndexedDB + Service Worker (/sw.js)]`}</pre>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
              <div className="p-4 rounded-xl bg-slate-50 border space-y-1.5">
                <h3 className="font-bold text-slate-900">3. Cryptographic Anti-Counterfeit &amp; Print Engine</h3>
                <p>• <strong>Signed QR Payload:</strong> <code>UDUS-&lt;ADM_NO&gt;-&lt;HMAC_SHA256_6HEX&gt;</code> generated server-side using <code>QR_HMAC_SECRET</code> and card version (<code>V1</code>, <code>V2</code>...).</p>
                <p>• <strong>No Photo = No Print Lock:</strong> Server blocks batch approval and A4 print rendering if <code>passport_url</code> is empty.</p>
                <p>• <strong>CR80 Print Sheet (/admin/print):</strong> Renders 8 cards per A4 page (2×4 grid, 85.6mm×54mm) with SVG vector QR codes, crop marks, and slot-punch guides.</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border space-y-1.5">
                <h3 className="font-bold text-slate-900">4. Multi-Phone Offline Sync &amp; Co-Teaching</h3>
                <p>• <strong>Storage Persistence:</strong> Calls <code>navigator.storage.persist()</code> so mobile OSs never purge cached student rosters during offline lectures.</p>
                <p>• <strong>Parallel Deduplication:</strong> Up to 6 Course Reps scan simultaneously using the Lecturer&apos;s 6-digit Class PIN; PostgreSQL deduplicates via <code>UNIQUE(session_id, student_id)</code>.</p>
                <p>• <strong>Co-Teaching Merge:</strong> Multiple lecturers teaching the same normalized <code>course_code</code> contribute to one combined 75% denominator.</p>
              </div>
            </section>

            <section className="space-y-2 text-xs text-slate-700">
              <h2 className="text-sm font-extrabold text-emerald-900 uppercase border-b pb-1">5. Financial Governance &amp; Two-Tier Annual Lifecycle</h2>
              <p>• <strong>Two-Tier Card Lifecycle:</strong> New students pay the New Card fee and enter the Print Queue; clicking <strong>Start Session</strong> freezes all cards (<code>Unpaid</code>, <code>is_returning = true</code>), and returning students reactivate immediately upon renewal with <strong>zero reprinting</strong>.</p>
              <p>• <strong>Scoped Revenue Isolation:</strong> Each of the 20 UDUS student associations earns its negotiated percentage strictly from Paid students in its linked departments, while SUG earns its percentage across all Paid students university-wide.</p>
              <p>• <strong>Two-Step Payout Escrow Trail:</strong> Admin transfers stay <code>Pending</code> until SUG or the Association President verifies the bank session ID and clicks <strong>Confirm Received</strong>.</p>
            </section>
          </div>
        )}

        <footer className="text-[11px] text-slate-400 border-t pt-3 flex items-center justify-between">
          <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-emerald-700" /> UDUS Smart QR Master Governance Blueprint</span>
          <span>Save via Print → Save as PDF</span>
        </footer>
      </div>
    </main>
  );
}
