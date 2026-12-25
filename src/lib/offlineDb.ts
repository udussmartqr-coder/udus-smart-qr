import Dexie, { Table } from 'dexie';

export interface OfflineStudent {
  id: string;
  admission_number: string;
  full_name: string;
  department_code: string;
  department_name: string;
  level: number;
  qr_token: string;
  payment_status: string;
  is_revoked: boolean;
}

export interface OfflineRevokedToken {
  revoked_qr_token: string;
  admission_number: string;
}

export interface QueuedScan {
  id?: number;
  session_id: string;
  student_id: string;
  admission_number: string;
  full_name: string;
  scanned_at: string;
  scanner_device_id: string;
  scanner_role: 'Lecturer' | 'Course Rep';
  synced: number; // 0 = pending, 1 = synced
}

class UdusOfflineDatabase extends Dexie {
  students!: Table<OfflineStudent, string>;
  revokedTokens!: Table<OfflineRevokedToken, string>;
  scanQueue!: Table<QueuedScan, number>;

  constructor() {
    super('udus_smart_qr_offline_v1');
    this.version(1).stores({
      students: 'id, qr_token, admission_number, payment_status',
      revokedTokens: 'revoked_qr_token, admission_number',
      scanQueue: '++id, [session_id+student_id], session_id, synced',
    });
  }
}

export const offlineDb = new UdusOfflineDatabase();

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'SERVER';
  let devId = localStorage.getItem('udus_scanner_device_id');
  if (!devId) {
    devId = `DEV-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    localStorage.setItem('udus_scanner_device_id', devId);
  }
  return devId;
}
