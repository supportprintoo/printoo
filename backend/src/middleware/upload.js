import multer from 'multer';
import { MAX_DOCUMENTS_PER_ORDER, MAX_DOCUMENT_SIZE_BYTES } from '../config/upload.js';

export const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: MAX_DOCUMENTS_PER_ORDER,
    fileSize: MAX_DOCUMENT_SIZE_BYTES,
    fieldSize: 256 * 1024
  }
}).array('documents', MAX_DOCUMENTS_PER_ORDER);
