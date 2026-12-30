export const isValidMobile = (v: string) => /^[6-9]\d{9}$/.test(v.trim());
export const isValidOtp = (v: string) => /^\d{6}$/.test(v.trim());
export const isValidAadhaarLast4 = (v: string) => /^\d{4}$/.test(v.trim());
export const isValidName = (v: string) => v.trim().length >= 2 && /^[A-Za-z .'-]+$/.test(v.trim());
export const isValidEmployeeCode = (v: string) => /^[A-Za-z0-9/-]{2,30}$/.test(v.trim());

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

export function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const todayKey = () => new Date().toISOString().slice(0, 10);
