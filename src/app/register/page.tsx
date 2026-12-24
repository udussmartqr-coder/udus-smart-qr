'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { compressPassportPhoto } from '@/utils/compressImage';
import { registerStudent, RegisterResult } from './actions';
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

interface Faculty {
  id: string;
  code: string;
  name: string;
}

interface Department {
  id: string;
  faculty_id: string;
  code: string;
  name: string;
}

export default function RegisterPage() {
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [level, setLevel] = useState('100');
  const [fullName, setFullName] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');

  const [compressedPhoto, setCompressedPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoSizeKb, setPhotoSizeKb] = useState<number | null>(null);
  const [compressing, setCompressing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<RegisterResult['data'] | null>(null);

  useEffect(() => {
    async function loadAcademicData() {
      const [{ data: facData }, { data: deptData }] = await Promise.all([
        supabase.from('faculties').select('*').order('name'),
        supabase.from('departments').select('*').order('name'),
      ]);

      if (facData && facData.length > 0) {
        setFaculties(facData);
        setSelectedFaculty(facData[0].id);
      }
      if (deptData) {
        setDepartments(deptData);
      }
    }
    loadAcademicData();
  }, []);

  const filteredDepartments = departments.filter(
    (d) => d.faculty_id === selectedFaculty
  );
  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }

    try {
      setCompressing(true);
      const webpFile = await compressPassportPhoto(file);
      setCompressedPhoto(webpFile);
      setPhotoSizeKb(Math.round(webpFile.size / 1024));

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(webpFile));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to process photo.');
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!compressedPhoto) {
      setError('Please snap or upload your passport photograph before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('fullName', fullName);
      formData.append('admissionNumber', admissionNumber);
      formData.append('facultyId', selectedFaculty);
      formData.append('departmentId', selectedDepartment);
      formData.append('level', level);
      formData.append('photo', compressedPhoto);

      const res = await registerStudent(formData);
      if (!res.success) {
        setError(res.error || 'Registration failed.');
      } else if (res.data) {
        setReceipt(res.data);
      }
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }
  if (receipt) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-emerald-100 p-6 text-center space-y-5">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div>
            <span className="inline-block px-3 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-full mb-2">
              UDUS SMART QR REGISTRY
            </span>
            <h1 className="text-2xl font-bold text-slate-900">Registration Complete!</h1>
            <p className="text-sm text-slate-600 mt-1">
              Your Smart ID Card profile has been queued. Save your reference code below.
            </p>
          </div>

          <div className="bg-slate-900 text-white rounded-xl p-5">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              5-Digit Payment Reference Code
            </p>
            <p className="text-4xl font-mono font-extrabold tracking-widest text-emerald-400 mt-1">
              {receipt.referenceCode}
            </p>
            <p className="text-xs text-slate-300 mt-2">
              Present this code at the Faculty / Departmental desk to activate your ID card print.
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 text-left text-sm space-y-2 border border-slate-200">
            <div className="flex justify-between">
              <span className="text-slate-500">Full Name:</span>
              <span className="font-semibold text-slate-900">{receipt.fullName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Admission No:</span>
              <span className="font-mono font-semibold text-slate-900">{receipt.admissionNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Department:</span>
              <span className="font-semibold text-slate-900">{receipt.departmentName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Level:</span>
              <span className="font-semibold text-slate-900">{receipt.level} Level</span>
            </div>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition"
          >
            Register Another Student
          </button>
        </div>
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-emerald-800 text-white px-6 py-5">
          <div className="flex items-center gap-2 text-emerald-200 text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Usmanu Danfodiyo University, Sokoto</span>
          </div>
          <h1 className="text-xl font-bold mt-1">Smart QR Student Registration</h1>
          <p className="text-emerald-100 text-xs mt-1">
            Official biometric &amp; QR attendance enrollment portal (FPCS Pilot)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Full Name (Surname First) *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. MUSA IBRAHIM SANI"
              value={fullName}
              onChange={(e) => setFullName(e.target.value.toUpperCase())}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 uppercase font-medium focus:ring-2 focus:ring-emerald-600 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Admission Number *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. 2510104088"
              value={admissionNumber}
              onChange={(e) => setAdmissionNumber(e.target.value.toUpperCase())}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-mono uppercase focus:ring-2 focus:ring-emerald-600 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Faculty *
            </label>
            <select
              required
              value={selectedFaculty}
              onChange={(e) => {
                setSelectedFaculty(e.target.value);
                setSelectedDepartment('');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
            >
              {faculties.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name} ({fac.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Department *
              </label>
              <select
                required
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
              >
                <option value="">-- Select Department --</option>
                {filteredDepartments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Level *
              </label>
              <select
                required
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
              >
                <option value="100">100 Level</option>
                <option value="200">200 Level</option>
                <option value="300">300 Level</option>
                <option value="400">400 Level</option>
                <option value="500">500 Level</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Passport Photograph (Clear Face Selfie) *
            </label>
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center bg-slate-50">
              {previewUrl ? (
                <div className="space-y-2">
                  <img
                    src={previewUrl}
                    alt="Passport preview"
                    className="w-[150px] h-[175px] object-cover mx-auto rounded-lg border border-slate-300 shadow-sm"
                  />
                  <p className="text-xs font-medium text-emerald-700">
                    Optimized: 300×350 px WebP ({photoSizeKb} KB)
                  </p>
                </div>
              ) : (
                <div className="py-4 space-y-1">
                  <Camera className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-medium text-slate-700">
                    Tap to take a selfie or upload a passport photo
                  </p>
                  <p className="text-xs text-slate-500">
                    Plain background, face clearly visible (auto-compressed)
                  </p>
                </div>
              )}

              <label className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                {compressing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Compressing...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    {previewUrl ? 'Retake / Change Photo' : 'Capture or Select Photo'}
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || compressing}
            className="w-full py-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Registering Student...
              </>
            ) : (
              <>
                <UserCheck className="w-5 h-5" />
                Complete Registration
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
