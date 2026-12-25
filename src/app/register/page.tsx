'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { registerStudent, checkExistingStudent } from './actions';
import { submitPublicComplaint } from './complaintActions';
import { CheckCircle2, Loader2, Search, Upload, UserCheck, MessageSquareWarning, Send } from 'lucide-react';

const supabaseClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

async function compressPhoto(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, 300, 350);
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ? new File([blob], 'passport.webp', { type: 'image/webp' }) : file),
      'image/webp',
      0.78
    );
  });
}

export default function RegisterPage() {
  const [faculties, setFaculties] = useState<{ id: string; code: string; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: string; faculty_id: string; code: string; name: string }[]>([]);
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [level, setLevel] = useState('100');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [compressedFile, setCompressedFile] = useState<File | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [existingMatch, setExistingMatch] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [result, setResult] = useState<any>(null);

  const [cName, setCName] = useState('');
  const [cId, setCId] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cCat, setCCat] = useState('Payment / Batch Delay');
  const [cMsg, setCMsg] = useState('');
  const [cSending, setCSending] = useState(false);
  const [cDone, setCDone] = useState(false);

  useEffect(() => {
    Promise.all([
      supabaseClient.from('faculties').select('id, code, name').order('name'),
      supabaseClient.from('departments').select('id, faculty_id, code, name').order('name'),
    ]).then(([fRes, dRes]) => {
      setFaculties(fRes.data || []);
      setDepartments(dRes.data || []);
    });
  }, []);

  async function handleAdmBlur() {
    if (admissionNumber.trim().length < 6) return;
    const check = await checkExistingStudent(admissionNumber);
    setExistingMatch(check.exists ? check.student : null);
  }
  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const processed = await compressPhoto(file);
    setCompressedFile(processed);
    setPhotoPreview(URL.createObjectURL(processed));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!compressedFile) { setError('Passport photo is mandatory before registration.'); return; }
    setSubmitting(true);
    const formData = new FormData();
    formData.append('admissionNumber', admissionNumber);
    formData.append('fullName', fullName);
    formData.append('facultyId', selectedFaculty);
    formData.append('departmentId', departmentId);
    formData.append('level', level);
    formData.append('photo', compressedFile);
    formData.append('passport', compressedFile);
    formData.append('passportPhoto', compressedFile);

    const response = await registerStudent(formData);
    setSubmitting(false);
    if (!response.success) { setError(response.error || 'Registration failed.'); return; }
    setResult(response);
  }

  async function handleComplaintSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCSending(true);
    const res = await submitPublicComplaint({ senderName: cName, admissionOrStaffId: cId, phone: cPhone, category: cCat, message: cMsg });
    setCSending(false);
    if (res.success) { setCDone(true); setCName(''); setCId(''); setCPhone(''); setCMsg(''); }
  }

  const filteredDepts = departments.filter((d) => d.faculty_id === selectedFaculty);

  if (result && result.success) {
    const regAdm = result.admissionNumber || result.data?.admission_number || admissionNumber;
    const regName = result.fullName || result.data?.full_name || fullName;
    const regRef = result.referenceCode || result.data?.reference_code || '';
    return (
      <main className="min-h-screen bg-slate-50 py-10 px-4">
        <div className="max-w-md mx-auto bg-white rounded-2xl shadow-md border border-emerald-200 p-6 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Enrollment Complete</h1>
          <p className="text-xs font-bold text-slate-700">{regName} • {regAdm}</p>
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4">
            <p className="text-xs uppercase tracking-wider text-emerald-800 font-semibold">Class Rep Payment Reference Code</p>
            <p className="text-3xl font-mono font-extrabold text-emerald-950 tracking-widest mt-1">{regRef}</p>
            <p className="text-[11px] text-slate-600 mt-1.5">Give your Admission Number &amp; Ref Code to your Class Rep to complete payment.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/status" className="flex-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold">Check Card Status</Link>
            <button type="button" onClick={() => { setResult(null); setAdmissionNumber(''); setFullName(''); setPhotoPreview(null); setCompressedFile(null); }} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-semibold">Register Another</button>
          </div>
        </div>
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="bg-white rounded-2xl shadow-sm border p-4 flex items-center justify-between gap-3">
          <div><p className="text-xs font-bold text-slate-900">Already Registered or Renewing?</p><p className="text-[11px] text-slate-500">Check payment status, card print stage &amp; 75% attendance</p></div>
          <Link href="/status" className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"><Search className="w-3.5 h-3.5" /> Check Status</Link>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border p-6 space-y-4">
          <div className="border-b pb-3"><h1 className="text-lg font-bold text-slate-900">Student Smart QR ID Enrollment</h1><p className="text-xs text-slate-500">Usmanu Danfodiyo University, Sokoto</p></div>
          {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">{error}</div>}
          {existingMatch && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
              <p className="font-bold">Already Registered: {existingMatch.full_name} ({existingMatch.admission_number})</p>
              <p>Status: <strong>{existingMatch.payment_status}</strong> • Ref Code: <strong className="font-mono">{existingMatch.reference_code}</strong></p>
              <Link href="/status" className="inline-block mt-1 font-bold text-emerald-800 underline">View full status &amp; attendance →</Link>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <input type="text" required placeholder="Admission Number (e.g. 2210204015)" value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value.toUpperCase())} onBlur={handleAdmBlur} className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono uppercase bg-white text-slate-900" />
            <input type="text" required placeholder="Full Name (Surname First)" value={fullName} onChange={(e) => setFullName(e.target.value.toUpperCase())} className="w-full px-3.5 py-2.5 border rounded-xl text-sm uppercase bg-white text-slate-900" />
            <select required value={selectedFaculty} onChange={(e) => { setSelectedFaculty(e.target.value); setDepartmentId(''); }} className="w-full px-3.5 py-2.5 border rounded-xl text-sm bg-white text-slate-900">
              <option value="">-- Choose Faculty --</option>
              {faculties.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.code})</option>)}
            </select>
            <select required disabled={!selectedFaculty} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm bg-white text-slate-900 disabled:bg-slate-100">
              <option value="">-- Choose Department --</option>
              {filteredDepts.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
            </select>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full px-3.5 py-2.5 border rounded-xl text-sm bg-white text-slate-900">
              {[100, 200, 300, 400, 500].map((lvl) => <option key={lvl} value={lvl}>{lvl} Level</option>)}
            </select>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-emerald-400 rounded-xl p-4 cursor-pointer bg-emerald-50/40">
              {photoPreview ? (/* eslint-disable-next-line @next/next/no-img-element */ <img src={photoPreview} alt="Preview" className="w-24 h-28 object-cover rounded-lg border" />) : (<><Upload className="w-6 h-6 text-emerald-700 mb-1" /><span className="text-xs font-medium text-emerald-900">Upload Passport Photo (Mandatory)</span></>)}
              <input type="file" accept="image/*" required onChange={handlePhotoChange} className="hidden" />
            </label>
            <button type="submit" disabled={submitting} className="w-full py-3 rounded-xl bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2">
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</> : <><UserCheck className="w-4 h-4" /> Complete Enrollment</>}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><MessageSquareWarning className="w-4 h-4 text-amber-600" /> Helpdesk &amp; Complaint Box</h2>
          <p className="text-xs text-slate-500">Report wrong name/department spelling, payment batch delays, or lost card issues directly to the Admin team.</p>
          {cDone ? (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 font-bold flex items-center justify-between">
              <span>Complaint submitted! An Admin Officer will review it shortly.</span>
              <button type="button" onClick={() => setCDone(false)} className="underline ml-2">New</button>
            </div>
          ) : (
            <form onSubmit={handleComplaintSubmit} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <input type="text" required placeholder="Your Full Name" value={cName} onChange={(e) => setCName(e.target.value)} className="p-2.5 border rounded-xl bg-white text-slate-900" />
                <input type="text" required placeholder="Admission No / Staff ID" value={cId} onChange={(e) => setCId(e.target.value.toUpperCase())} className="p-2.5 border rounded-xl font-mono bg-white text-slate-900" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="tel" required placeholder="WhatsApp Phone Number" value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="p-2.5 border rounded-xl bg-white text-slate-900" />
                <select value={cCat} onChange={(e) => setCCat(e.target.value)} className="p-2.5 border rounded-xl bg-white text-slate-900">
                  <option>Payment / Batch Delay</option>
                  <option>Wrong Name / Dept Correction</option>
                  <option>Lost / Damaged QR Card</option>
                  <option>Attendance / Scanner Issue</option>
                </select>
              </div>
              <textarea rows={2} required placeholder="Describe your issue clearly..." value={cMsg} onChange={(e) => setCMsg(e.target.value)} className="w-full p-2.5 border rounded-xl bg-white text-slate-900" />
              <button type="submit" disabled={cSending} className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold flex items-center justify-center gap-1.5">
                <Send className="w-3.5 h-3.5" /> {cSending ? 'Sending...' : 'Submit Complaint'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
