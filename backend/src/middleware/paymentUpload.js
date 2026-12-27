import multer from 'multer';

export const paymentQrUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 5 * 1024 * 1024, fieldSize: 64 * 1024 }
}).single('qr_code');
