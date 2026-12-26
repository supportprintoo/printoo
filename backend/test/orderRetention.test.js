import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrderFieldsSchema } from '../src/validators/order.js';

const validOrder = {
  shop_slug: 'kaveri-prints',
  customer_name: 'Ananya Rao',
  customer_mobile: '+919876511001',
  payment_method: 'counter',
  items: JSON.stringify([{ copies: 1, color_mode: 'bw', sides: 'single', paper_size: 'a4', orientation: 'portrait', page_selection: 'all' }])
};

test('customer retention accepts the requested short timer options', () => {
  for (const minutes of [2, 4, 5, 7, 10]) assert.equal(createOrderFieldsSchema.parse({ ...validOrder, retention_minutes: String(minutes) }).retention_minutes, minutes);
});

test('customer retention rejects unsupported timer values', () => {
  assert.throws(() => createOrderFieldsSchema.parse({ ...validOrder, retention_minutes: '3' }));
});
