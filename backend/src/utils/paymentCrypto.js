import crypto from 'node:crypto';
import { safeEqualHex } from './tokens.js';

export function createHmacSignature(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function verifyHmacSignature(payload, secret, signature) {
  if (!payload || !secret || !signature) return false;
  return safeEqualHex(createHmacSignature(payload, secret), signature);
}
