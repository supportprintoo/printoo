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

test('customer retention input is ignored after automatic deletion is removed', () => {
  assert.equal(createOrderFieldsSchema.parse({ ...validOrder, retention_minutes: '2' }).retention_minutes, undefined);
});
