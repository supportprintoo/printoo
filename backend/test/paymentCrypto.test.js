import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmacSignature, verifyHmacSignature } from '../src/utils/paymentCrypto.js';

test('verifies a valid HMAC signature and rejects tampering', () => {
  const payload = JSON.stringify({ event: 'payment.captured', id: 'evt_123' });
  const secret = 'webhook-secret';
  const signature = createHmacSignature(payload, secret);
  assert.equal(verifyHmacSignature(payload, secret, signature), true);
  assert.equal(verifyHmacSignature(`${payload}.tampered`, secret, signature), false);
  assert.equal(verifyHmacSignature(payload, secret, 'not-hex'), false);
});
