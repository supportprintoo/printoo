import test from 'node:test';
import assert from 'node:assert/strict';
import { detectDocumentType, validateDocument } from '../src/utils/fileValidation.js';

test('detects supported file content from signatures', () => {
  assert.equal(detectDocumentType(Buffer.from('%PDF-1.7\n')).mime, 'application/pdf');
  assert.equal(detectDocumentType(Buffer.from('89504e470d0a1a0a', 'hex')).mime, 'image/png');
});

test('rejects a file whose bytes do not match a supported document', () => {
  assert.throws(() => validateDocument({ buffer: Buffer.from('not a pdf'), originalname: 'invoice.pdf', size: 10 }), (error) => error.code === 'UNSUPPORTED_FILE');
});
