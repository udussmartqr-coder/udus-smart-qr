'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserPlus, QrCode, GraduationCap, Building2, FileSpreadsheet, BarChart3, Shield } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/register', label: 'Register', icon: UserPlus },
  { href: '/scan', label: 'Scanner', icon: QrCode },
  { href: '/lecturer', label: 'Lecturer', icon: GraduationCap },
  { href: '/department', label: 'HOD / Assoc.', icon: Building2 },
  { href: '/clearance', label: 'Exam Officer', icon: FileSpreadsheet },
  { href: '/transparency', label: 'SUG Audit', icon: BarChart3 },
  { href: '/admin', label: 'Admin Hub', icon: Shield },
];

export function PortalNav() {
  const pathname = usePathname();

  // Hide navigation bar on A4 Print Sheets so printouts stay clean
  if (pathname?.startsWith('/admin/print')) return null;

  return (
    <nav className="bg-emerald-950 text-emerald-100 border-b border-emerald-800/80 sticky top-0 z-50 print:hidden">
      <div className="max-w-6xl mx-auto px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto">
        <Link href="/register" className="font-extrabold text-xs tracking-wider text-white shrink-0 pr-2">
          UDUS<span className="text-emerald-400">QR</span>
        </Link>
        <div className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-200 hover:bg-emerald-900 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
