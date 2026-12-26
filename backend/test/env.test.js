import test from 'node:test';
import assert from 'node:assert/strict';
import { getProductionEnvIssues } from '../src/config/env.js';

const completeProductionConfig = {
  NODE_ENV: 'production',
  SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  FRONTEND_ORIGIN: 'https://printease.in',
  RAZORPAY_KEY_ID: 'rzp_live_id',
  RAZORPAY_KEY_SECRET: 'secret',
  RAZORPAY_WEBHOOK_SECRET: 'webhook-secret'
};

test('production configuration accepts complete HTTPS credentials', () => {
  assert.deepEqual(getProductionEnvIssues(completeProductionConfig), []);
});

test('production configuration rejects missing Supabase credentials and insecure origins', () => {
  const issues = getProductionEnvIssues({ NODE_ENV: 'production', FRONTEND_ORIGIN: 'http://localhost:5173' });
  assert.equal(issues.length, 2);
  assert.match(issues[0], /Supabase/);
  assert.match(issues[1], /HTTPS/);
});

test('production configuration rejects partially configured Razorpay credentials', () => {
  const issues = getProductionEnvIssues({ ...completeProductionConfig, RAZORPAY_WEBHOOK_SECRET: undefined });
  assert.equal(issues.length, 1);
  assert.match(issues[0], /RAZORPAY/);
});
