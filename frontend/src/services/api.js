import axios from 'axios';
import { supabase } from '../lib/supabase.js';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1'
});

export async function getAccessToken() {
  if (!supabase) return '';
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session?.access_token || '';
}

api.interceptors.request.use(async (config) => {
  // Axios/browser must set the multipart boundary for FormData uploads.
  // A global application/json header makes Multer receive the request without files.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) delete config.headers?.['Content-Type'];
  if (supabase) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data.session?.access_token) config.headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  return config;
});
