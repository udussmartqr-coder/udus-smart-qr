'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { registerStudent } from './actions';
import { initializeStudentFlutterwavePayment, verifyFlutterwaveTransaction } from './paymentActions';
import { CheckCircle2, CreditCard, Loader2, Upload, UserCheck } from 'lucide-react';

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

  const [renewAdm, setRenewAdm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [payingOnline, setPayingOnline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [result, setResult] = useState<any>(null);
  const [verifiedBanner, setVerifiedBanner] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabaseClient.from('faculties').select('id, code, name').order('name'),
      supabaseClient.from('departments').select('id, faculty_id, code, name').order('name'),
    ]).then(([fRes, dRes]) => {
      setFaculties(fRes.data || []);
      setDepartments(dRes.data || []);
    });

    const params = new URLSearchParams(window.location.search);
    const status = params.get('status');
    const txId = params.get('transaction_id');
    const txRef = params.get('tx_ref');
    if (status === 'successful' && txId && txRef) {
      verifyFlutterwaveTransaction(txId, txRef).then((res) => {
        if (res.success) {
          setVerifiedBanner(`Payment Confirmed for ${res.studentName} (${res.admissionNumber})! Your QR ID is now ACTIVE.`);
          window.history.replaceState({}, '', '/register');
        } else {
          setError(res.error || 'Payment verification failed.');
        }
      });
    }
  }, []);

  async function handleStartOnlinePay(admNo: string) {
    setError(null);
    setPayingOnline(true);
    const redirectUrl = `${window.location.origin}/register`;
    const res = await initializeStudentFlutterwavePayment(admNo, redirectUrl);
    if (!res.success) {
      setError(res.error || 'Could not start payment.');
      setPayingOnline(false);
      return;
    }
    window.location.href = res.paymentLink;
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
    if (!compressedFile) {
      setError('Passport photo is mandatory before registration.');
      return;
    }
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
    if (!response.success) {
      setError(response.error || 'Registration failed.');
      return;
    }
    setResult(response);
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
          <h1 className="text-xl font-bold text-slate-900">Registration Recorded</h1>
          <p className="text-xs font-bold text-slate-700">{regName} • {regAdm}</p>
          {error && <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg font-medium">{error}</p>}

          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 space-y-2">
            <p className="text-xs font-bold text-emerald-900">Option 1: Pay Online Now (Instant Activation)</p>
            <button type="button" disabled={payingOnline} onClick={() => handleStartOnlinePay(regAdm)} className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm flex items-center justify-center gap-2">
              <CreditCard className="w-4 h-4" /> {payingOnline ? 'Connecting to Flutterwave...' : 'Pay Online via Flutterwave'}
            </button>
          </div>

          <div className="bg-slate-50 border rounded-xl p-4">
            <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Option 2: Pay via Class Rep (Ref Code)</p>
            <p className="text-3xl font-mono font-extrabold text-slate-900 tracking-widest mt-1">{regRef}</p>
            <p className="text-[11px] text-slate-500 mt-1">Give your Admission Number &amp; Ref Code to your Class Rep for batch remittance.</p>
          </div>
          <button type="button" onClick={() => { setResult(null); setError(null); setAdmissionNumber(''); setFullName(''); setPhotoPreview(null); setCompressedFile(null); }} className="w-full py-2.5 rounded-xl bg-slate-800 text-white text-xs font-semibold">Register Another Student</button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {verifiedBanner && <div className="p-4 rounded-xl bg-emerald-100 border border-emerald-400 text-emerald-950 text-sm font-bold text-center">{verifiedBanner}</div>}
        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">{error}</div>}

        <div className="bg-white rounded-2xl shadow-sm border p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><CreditCard className="w-4 h-4 text-emerald-700" /> Already Registered? Pay Online / Renew Session</h2>
          <div className="flex gap-2">
            <input type="text" placeholder="Enter Admission Number (e.g. 2210204015)" value={renewAdm} onChange={(e) => setRenewAdm(e.target.value.toUpperCase())} className="flex-1 px-3 py-2 border rounded-xl font-mono text-xs uppercase bg-white text-slate-900" />
            <button type="button" disabled={payingOnline || !renewAdm.trim()} onClick={() => handleStartOnlinePay(renewAdm)} className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0">
              {payingOnline ? 'Loading...' : 'Pay Now'}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border p-6 space-y-4">
          <div className="border-b pb-3"><h1 className="text-lg font-bold text-slate-900">New Student QR ID Enrollment</h1><p className="text-xs text-slate-500">Usmanu Danfodiyo University, Sokoto</p></div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <input type="text" required placeholder="Admission Number (e.g. 2210204015)" value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value.toUpperCase())} className="w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono uppercase bg-white text-slate-900" />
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
      </div>
    </main>
  );
}
