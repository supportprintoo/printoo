import { ZodError } from 'zod';
import { AppError } from '../utils/http.js';

export function notFound(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.path}`));
}

export function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'One or more fields are invalid.',
        details: error.flatten()
      }
    });
  }

  if (error?.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: { code: 'UNEXPECTED_UPLOAD_FIELD', message: 'Use the documents upload field.' } });
  }

  if (error?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: { code: 'FILE_TOO_LARGE', message: 'The uploaded file is too large.' } });
  }

  const status = error.status ?? 500;
  const code = error.code ?? 'INTERNAL_ERROR';
  const message = status >= 500 ? 'An unexpected server error occurred.' : error.message;

  if (status >= 500) {
    console.error(error);
  }

  return res.status(status).json({
    error: {
      code,
      message,
      ...(error.details ? { details: error.details } : {})
    }
  });
}
