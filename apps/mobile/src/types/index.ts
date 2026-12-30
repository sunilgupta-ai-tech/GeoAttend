export type Role = 'admin' | 'nodal' | 'employee';
export type AuthMode = 'aadhaar_face' | 'own_face';
export type LocationType = 'office' | 'school' | 'hospital' | 'field';

export interface User {
  id: string;
  name: string;
  mobile: string;
  employeeCode: string;
  role: Role;
  locationId: string;
  status: 'approved' | 'pending' | 'rejected';
  authMode: AuthMode;
  aadhaarLast4?: string;
  designation?: string;
}

export interface GeoLocation {
  id: string;
  name: string;
  type: LocationType;
  district: string;
  block?: string;
  parentId?: string | null;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  status: 'present' | 'pending_exception' | 'absent';
  checkInAt: string | null;
  checkOutAt: string | null;
  events?: Array<{ kind: string; at: string; distance: number; decision: string; mode: AuthMode }>;
}

export interface Session {
  token: string;
  user: User;
  location: GeoLocation | null;
}

export interface DailyReport {
  summary: { date: string; total: number; present: number; pendingException: number; absent: number };
  rows: Array<{
    employeeCode: string;
    name: string;
    location: string;
    district: string;
    status: string;
    checkInAt: string | null;
    checkOutAt: string | null;
  }>;
}
