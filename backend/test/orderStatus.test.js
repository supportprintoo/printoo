import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition } from '../src/utils/orderStatus.js';

test('allows only forward fulfilment transitions and cancellation before completion', () => {
  assert.equal(canTransition('new', 'accepted'), true);
  assert.equal(canTransition('accepted', 'printing'), true);
  assert.equal(canTransition('printing', 'ready'), true);
  assert.equal(canTransition('ready', 'completed'), true);
  assert.equal(canTransition('new', 'cancelled'), true);
  assert.equal(canTransition('completed', 'printing'), false);
  assert.equal(canTransition('cancelled', 'accepted'), false);
});
