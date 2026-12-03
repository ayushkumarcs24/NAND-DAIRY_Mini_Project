import { Platform } from 'react-native';

export const num = (v: number | string, dp = 0) =>
  Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });

export const money = (v: number | string) =>
  `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// Local calendar date (toISOString would give yesterday before 5:30 am in India)
export const localISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const parse = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00` : s);

export const fmtDate = (s: string, withYear = true) =>
  parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });

export const addDays = (s: string, n: number) => {
  const d = parse(s); d.setDate(d.getDate() + n); return localISO(d);
};

export const errMsg = (e: any, fallback: string) => e?.response?.data?.error || fallback;

export function downloadCsv(name: string, rows: (string | number)[][]) {
  if (Platform.OS !== 'web') return;
  const text = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
