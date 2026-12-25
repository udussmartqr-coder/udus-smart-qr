import React from 'react';
import QRCode from 'qrcode';
import { getSupabaseAdmin } from '@/lib/supabase';
import { verifyAdminPin } from '../actions';

interface PrintPageProps {
  searchParams: Promise<{ dept?: string; level?: string; pin?: string }>;
}

export default async function PrintSheetPage({ searchParams }: PrintPageProps) {
  const params = await searchParams;
  const deptId = params.dept || '';
  const level = Number(params.level || 100);
  const pin = params.pin || '';

  if (!(await verifyAdminPin(pin))) {
    return (
      <main className="p-10 text-center text-red-700 font-bold">
        Unauthorized Access: Invalid Admin PIN.
      </main>
    );
  }

  const supabase = getSupabaseAdmin();

  const [{ data: dept }, { data: students }] = await Promise.all([
    supabase.from('departments').select('*, faculties(code, name)').eq('id', deptId).single(),
    supabase
      .from('students')
      .select('*')
      .eq('department_id', deptId)
      .eq('level', level)
      .eq('payment_status', 'Paid')
      .eq('print_status', 'Unprinted')
      .not('passport_url', 'is', null)
      .order('admission_number', { ascending: true }),
  ]);

  const validStudents = (students || []).filter(
    (s) => s.passport_url && s.passport_url.trim().length > 0
  );

  // Generate crisp SVG vector QR codes for every student in the batch
  const cardsWithQr = await Promise.all(
    validStudents.map(async (s) => {
      const qrSvg = await QRCode.toString(s.qr_token, {
        type: 'svg',
        margin: 0,
        width: 96,
        color: { dark: '#064e3b', light: '#ffffff' },
      });
      return { ...s, qrSvg };
    })
  );

  // Group into pages of 8 cards (2 columns x 4 rows per A4 sheet)
  const CARDS_PER_PAGE = 8;
  const pages: (typeof cardsWithQr)[] = [];
  for (let i = 0; i < cardsWithQr.length; i += CARDS_PER_PAGE) {
    pages.push(cardsWithQr.slice(i, i + CARDS_PER_PAGE));
  }
  return (
    <div className="min-h-screen bg-slate-200 py-6 print:bg-white print:py-0">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          .no-print { display: none !important; }
          .a4-sheet { box-shadow: none !important; margin: 0 !important; page-break-after: always; }
          .a4-sheet:last-child { page-break-after: auto; }
        }
      `}</style>

      {/* Screen-only Action Bar */}
      <div className="no-print max-w-[210mm] mx-auto mb-4 bg-slate-900 text-white px-5 py-3.5 rounded-xl flex items-center justify-between shadow">
        <div>
          <p className="font-bold text-sm">
            A4 Print Sheet — {dept?.name || 'Department'} ({level} Level)
          </p>
          <p className="text-xs text-slate-300">
            {cardsWithQr.length} Verified Paid Cards • {pages.length} A4 Page(s) • Press Ctrl+P to Save PDF
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold">
          Ready for Ctrl + P
        </span>
      </div>

      {pages.length === 0 ? (
        <div className="max-w-md mx-auto bg-white p-8 rounded-xl text-center text-slate-600 text-sm">
          No Paid &amp; Unprinted students found for {dept?.name} ({level} Level).
        </div>
      ) : (
        pages.map((pageCards, pageIdx) => (
          <section
            key={pageIdx}
            className="a4-sheet w-[210mm] min-h-[297mm] mx-auto mb-8 bg-white p-[10mm] shadow-lg"
          >
            <div className="flex justify-between items-center text-[10px] text-slate-500 border-b pb-1.5 mb-3 font-mono">
              <span>UDUS SMART QR ID BATCH • {dept?.faculties?.code} / {dept?.code} • {level} LEVEL</span>
              <span>PAGE {pageIdx + 1} OF {pages.length}</span>
            </div>

            {/* 2 Columns x 4 Rows CR80 Grid (85.6mm x 54mm per card) */}
            <div className="grid grid-cols-2 gap-x-[10mm] gap-y-[7mm] justify-items-center">
              {pageCards.map((student) => (
                <article
                  key={student.id}
                  className="relative w-[85.6mm] h-[54mm] border border-dashed border-slate-400 rounded-md overflow-hidden bg-white flex flex-col justify-between"
                >
                  {/* Top Lanyard Slot-Punch Guide */}
                  <div className="w-8 h-1.5 border border-slate-400 rounded-full mx-auto mt-1 bg-slate-50" />

                  {/* Faculty / Dept Color Header */}
                  <div className="bg-emerald-900 text-white px-2.5 py-1 flex items-center justify-between">
                    <div>
                      <p className="text-[8px] font-bold tracking-wider uppercase leading-none">
                        Usmanu Danfodiyo University, Sokoto
                      </p>
                      <p className="text-[7px] text-emerald-200 uppercase mt-0.5">
                        {dept?.faculties?.name}
                      </p>
                    </div>
                    <span className="text-[8px] font-mono font-bold bg-emerald-700 px-1.5 py-0.5 rounded">
                      {dept?.code}
                    </span>
                  </div>

                  {/* Card Body: Passport Photo + Details + Vector QR */}
                  <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 flex-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={student.passport_url}
                      alt={student.full_name}
                      className="w-[21mm] h-[25mm] object-cover rounded border border-emerald-800 shrink-0"
                    />

                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="text-[9px] font-extrabold text-slate-900 leading-tight uppercase line-clamp-2">
                        {student.full_name}
                      </p>
                      <p className="text-[9px] font-mono font-bold text-emerald-800">
                        {student.admission_number}
                      </p>
                      <p className="text-[7.5px] font-semibold text-slate-600 uppercase">
                        {dept?.name}
                      </p>
                      <p className="text-[7.5px] font-bold text-slate-800">
                        {student.level} LEVEL • V{student.card_version}
                      </p>
                    </div>

                    {/* Razor-Sharp SVG Vector QR Code */}
                    <div
                      className="w-[21mm] h-[21mm] shrink-0 flex items-center justify-center"
                      dangerouslySetInnerHTML={{ __html: student.qrSvg }}
                    />
                  </div>

                  {/* Footer Strip */}
                  <div className="bg-slate-100 px-2.5 py-0.5 flex justify-between text-[6.5px] font-mono text-slate-600 border-t">
                    <span>SMART ATTENDANCE ID</span>
                    <span>{student.qr_token}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
