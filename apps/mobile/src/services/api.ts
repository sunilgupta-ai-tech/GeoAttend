import Constants from 'expo-constants';
import type { AttendanceRecord, AuthMode, DailyReport, GeoLocation, Session, User } from '../types';

/**
 * API base URL resolution (in priority order):
 * 1. EXPO_PUBLIC_API_BASE_URL in apps/mobile/.env  (e.g. http://192.168.1.10:3000)
 * 2. app.json -> expo.extra.apiBaseUrl
 * 3. Auto: same computer that serves Expo (Metro host IP) on port 3000.
 *    This makes Expo Go on a phone work on the same Wi-Fi without config,
 *    as long as the backend is running on that computer.
 */
function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const extra = (Constants.expoConfig?.extra ?? {}) as { apiBaseUrl?: string };
  if (extra.apiBaseUrl) return extra.apiBaseUrl.replace(/\/$/, '');
  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const host = hostUri.split(':')[0];
  if (host && host !== 'localhost') return `http://${host}:3000`;
  return 'http://localhost:3000';
}

export const API_BASE_URL = resolveBaseUrl();

let authToken: string | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      0,
      `Server se connect nahi ho raha (${API_BASE_URL}). Backend chal raha hai? Phone aur computer ek hi Wi-Fi par hain?`,
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = Array.isArray(data.details) ? `: ${data.details.join(', ')}` : '';
    throw new ApiError(res.status, `${data.error ?? 'Request failed'}${details}`, data);
  }
  return data as T;
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) });
const patch = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });

export const api = {
  health: () => request<{ ok: boolean; app: string; mode: string }>('/health'),
  locations: () => request<{ locations: GeoLocation[] }>('/locations'),

  register: (body: {
    name: string;
    mobile: string;
    employeeCode: string;
    designation: string;
    locationId: string;
    aadhaarLast4: string;
    authMode: AuthMode;
  }) => post<{ message: string; user: User }>('/auth/register', body),

  requestOtp: (mobile: string) =>
    post<{ message: string; devOtp?: string }>('/auth/otp/request', { mobile }),

  verifyOtp: (mobile: string, otp: string, deviceId: string) =>
    post<Session>('/auth/otp/verify', { mobile, otp, deviceId }),

  me: () => request<{ user: User; location: GeoLocation | null }>('/me'),

  checkIn: (body: AttendancePayload) =>
    post<{ message: string; record: AttendanceRecord; distance: number; decision: string }>(
      '/attendance/check-in',
      body,
    ),
  checkOut: (body: AttendancePayload) =>
    post<{ message: string; record: AttendanceRecord; distance: number; decision: string }>(
      '/attendance/check-out',
      body,
    ),
  myAttendance: () => request<{ attendance: AttendanceRecord[] }>('/attendance/me'),

  dailyReport: () => request<DailyReport>('/reports/daily'),
  employees: () => request<{ employees: User[] }>('/employees'),
  setEmployeeStatus: (id: string, status: 'approved' | 'pending' | 'rejected') =>
    patch<{ user: User }>(`/employees/${id}/status`, { status }),
  exceptions: () =>
    request<{ exceptions: Array<any> }>('/exceptions'),
  decideException: (id: string, status: 'approved' | 'rejected') =>
    patch<{ exception: any }>(`/exceptions/${id}`, { status }),
};

export interface AttendancePayload {
  lat: number;
  lng: number;
  accuracy: number;
  mockLocation: boolean;
  mode: AuthMode;
  faceToken: string;
}
