import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOrderPrice } from '../src/services/pricingService.js';

const pricing = new Map([
  ['bw_single', { unit: 'page', amount: 2 }],
  ['bw_double', { unit: 'sheet', amount: 3 }],
  ['color_single', { unit: 'page', amount: 10 }],
  ['color_double', { unit: 'sheet', amount: 18 }]
]);

test('calculates double-sided copies using ceiling sheet division', () => {
  const result = calculateOrderPrice([{ page_count: 20, copies: 2, color_mode: 'bw', sides: 'double', paper_size: 'a4' }], pricing);
  assert.equal(result.breakdown[0].sheets, 10);
  assert.equal(result.total, 60);
});

test('uses ceiling division for odd page counts', () => {
  const result = calculateOrderPrice([{ page_count: 5, copies: 1, color_mode: 'bw', sides: 'double', paper_size: 'a4' }], pricing);
  assert.equal(result.breakdown[0].sheets, 3);
  assert.equal(result.total, 9);
});

test('rejects an estimate when a shop has not configured a required rate', () => {
  assert.throws(
    () => calculateOrderPrice([{ page_count: 2, copies: 1, color_mode: 'bw', sides: 'single', paper_size: 'a3' }], pricing),
    (error) => error.code === 'PRICING_NOT_CONFIGURED'
  );
});
