'use client';

import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { offlineDb, OfflineStudent } from '@/lib/offlineDb';
import { playAlertTone, playSuccessBeep } from '@/utils/scannerAudio';

interface CameraScannerProps {
  sessionId: string;
  deviceId: string;
  role: 'Lecturer' | 'Course Rep';
  onScanRecorded: () => void;
}

export function CameraScanner({ sessionId, deviceId, role, onScanRecorded }: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastScanRef = useRef<{ token: string; time: number }>({ token: '', time: 0 });
  const [feedback, setFeedback] = useState<{
    status: 'idle' | 'ok' | 'err';
    title: string;
    subtitle: string;
  }>({ status: 'idle', title: 'Point Camera at Student ID QR', subtitle: 'Ready for continuous scanning' });

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;

    async function handleDecodedToken(rawToken: string) {
      const token = rawToken.trim().toUpperCase();
      const now = Date.now();

      // 0.8-second same-card cooldown lock
      if (lastScanRef.current.token === token && now - lastScanRef.current.time < 800) {
        return;
      }
      lastScanRef.current = { token, time: now };

      // 1. Check Blacklist / Revoked Lost Cards first
      const revoked = await offlineDb.revokedTokens.get(token);
      if (revoked) {
        playAlertTone();
        setFeedback({ status: 'err', title: 'REVOKED / LOST CARD!', subtitle: `Adm: ${revoked.admission_number} — Seize Card` });
        return;
      }

      // 2. Lookup Student in Local IndexedDB (Auto-accepts cross-faculty & carryover)
      const student: OfflineStudent | undefined = await offlineDb.students.where('qr_token').equals(token).first();
      if (!student || student.is_revoked || student.payment_status !== 'Paid') {
        playAlertTone();
        setFeedback({ status: 'err', title: 'INVALID / UNPAID QR CODE', subtitle: token.slice(0, 24) });
        return;
      }

      // 3. Prevent duplicate scan on same phone for this session
      const alreadyScanned = await offlineDb.scanQueue
        .where('[session_id+student_id]')
        .equals([sessionId, student.id])
        .first();

      playSuccessBeep();
      if (!alreadyScanned) {
        await offlineDb.scanQueue.add({
          session_id: sessionId,
          student_id: student.id,
          admission_number: student.admission_number,
          full_name: student.full_name,
          scanned_at: new Date().toISOString(),
          scanner_device_id: deviceId,
          scanner_role: role,
          synced: 0,
        });
        onScanRecorded();
      }

      setFeedback({
        status: 'ok',
        title: student.full_name,
        subtitle: `${student.admission_number} • ${student.department_code} (${student.level}L)`,
      });
    }

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!videoRef.current || !active) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const BarcodeDetectorAPI = (window as any).BarcodeDetector;
        const detector = BarcodeDetectorAPI ? new BarcodeDetectorAPI({ formats: ['qr_code'] }) : null;

        const scanLoop = async () => {
          if (!active || !videoRef.current) return;
          const video = videoRef.current;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            if (detector) {
              const codes = await detector.detect(video);
              if (codes.length > 0 && codes[0].rawValue) await handleDecodedToken(codes[0].rawValue);
            } else if (canvasRef.current) {
              const canvas = canvasRef.current;
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imgData.data, imgData.width, imgData.height);
                if (code?.data) await handleDecodedToken(code.data);
              }
            }
          }
          if (active) requestAnimationFrame(scanLoop);
        };
        requestAnimationFrame(scanLoop);
      } catch {
        setFeedback({ status: 'err', title: 'Camera Access Blocked', subtitle: 'Allow camera permissions in browser settings' });
      }
    }

    startCamera();
    return () => { active = false; stream?.getTracks().forEach((t) => t.stop()); };
  }, [sessionId, deviceId, role, onScanRecorded]);

  const bannerColor = feedback.status === 'ok' ? 'bg-emerald-600 text-white' : feedback.status === 'err' ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-800 text-slate-200';

  return (
    <div className="space-y-3">
      <div className={`p-4 rounded-2xl text-center shadow transition-colors ${bannerColor}`}>
        <p className="text-lg font-extrabold tracking-tight">{feedback.title}</p>
        <p className="text-xs font-mono mt-0.5 opacity-95">{feedback.subtitle}</p>
      </div>
      <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] border-2 border-emerald-500">
        <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
        <canvas ref={canvasRef} className="hidden" />
      </div>
    </div>
  );
}
