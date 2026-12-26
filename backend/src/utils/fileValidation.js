import { ALLOWED_DOCUMENT_TYPES } from '../config/upload.js';
import { AppError } from './http.js';

const signatures = [
  { mime: 'application/pdf', ext: 'pdf', test: (bytes) => bytes.slice(0, 5).toString() === '%PDF-' },
  { mime: 'image/png', ext: 'png', test: (bytes) => bytes.slice(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) },
  { mime: 'image/jpeg', ext: 'jpg', test: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx', test: (bytes) => bytes.slice(0, 2).toString() === 'PK' },
  { mime: 'application/msword', ext: 'doc', test: (bytes) => bytes.slice(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex')) }
];

export function detectDocumentType(buffer) {
  return signatures.find((signature) => signature.test(buffer)) ?? null;
}

export function validateDocument(file) {
  const detected = detectDocumentType(file.buffer);
  if (!detected || !ALLOWED_DOCUMENT_TYPES.has(detected.mime)) {
    throw new AppError(400, 'UNSUPPORTED_FILE', `${file.originalname} is not a supported document or its content does not match its declared type.`);
  }

  return { ...detected, size: file.size };
}
