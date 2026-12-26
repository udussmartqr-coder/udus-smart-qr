'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getSystemFeatureFlags, SystemFeatureFlags } from '@/lib/featureFlags';
import {
  QrCode, UserPlus, ScanLine, Shield,
  FileSpreadsheet, BarChart3, GraduationCap, Users,
} from 'lucide-react';

export function PortalNav() {
  const pathname = usePathname();
  const [flags, setFlags] = useState<SystemFeatureFlags | null>(null);

  useEffect(() => {
    getSystemFeatureFlags().then(setFlags).catch(() => {});
  }, [pathname]);

  if (pathname?.startsWith('/admin/print')) return null;

  const navItems = [
    (!flags || flags.allow_registration) && { href: '/register', label: 'Register', icon: UserPlus },
    (!flags || flags.allow_class_rep) && { href: '/rep', label: 'Class Rep', icon: Users },
    (!flags || flags.allow_scanner) && { href: '/scan', label: 'Scanner', icon: ScanLine },
    (!flags || flags.allow_lecturer) && { href: '/lecturer', label: 'Lecturer', icon: GraduationCap },
    (!flags || flags.allow_clearance) && { href: '/clearance', label: 'Exam Officer', icon: FileSpreadsheet },
    (!flags || flags.allow_sug_audit) && { href: '/transparency', label: 'SUG Audit', icon: BarChart3 },
    { href: '/admin', label: 'Admin Hub', icon: Shield },
  ].filter(Boolean) as { href: string; label: string; icon: React.ElementType }[];

  return (
    <nav className="bg-emerald-950 text-white border-b border-emerald-800 px-4 py-2.5 sticky top-0 z-40 print:hidden">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <Link href="/register" className="flex items-center gap-2 font-extrabold text-sm tracking-tight">
          <QrCode className="w-5 h-5 text-emerald-400" />
          <span>UDUS<span className="text-emerald-400">QR</span></span>
        </Link>
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
                  active ? 'bg-emerald-600 text-white font-bold' : 'text-emerald-200 hover:bg-emerald-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
