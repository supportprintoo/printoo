import crypto from 'node:crypto';

export function hashTrackingToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function safeEqualHex(left, right) {
  try {
    const leftBuffer = Buffer.from(left, 'hex');
    const rightBuffer = Buffer.from(right, 'hex');
    return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
  } catch {
    return false;
  }
}
