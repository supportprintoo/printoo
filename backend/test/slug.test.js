import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSlug } from '../src/utils/slug.js';

test('normalizes a human-readable shop name into a stable URL slug', () => {
  assert.equal(normalizeSlug('  Bright & Quick Prints  '), 'bright-quick-prints');
  assert.equal(normalizeSlug('Café 24/7'), 'cafe-24-7');
});

test('removes leading and trailing separators and bounds slug length', () => {
  assert.equal(normalizeSlug('---Downtown---'), 'downtown');
  assert.ok(normalizeSlug('a'.repeat(100)).length <= 60);
});
