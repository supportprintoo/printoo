import { api } from './api.js';

export async function getPrimaryShop() {
  const { data } = await api.get('/auth/me');
  const membership = (data.memberships ?? []).find((entry) => entry.role === 'owner');
  return extractShop(membership);
}

export function extractShop(membership) {
  const candidate = membership?.shops ?? membership?.shop ?? null;
  if (Array.isArray(candidate)) return candidate[0] ?? null;
  return candidate && typeof candidate === 'object' ? candidate : null;
}

export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(amount ?? 0));
}

export function formatDate(value) {
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function statusLabel(status) {
  return status.replace('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
