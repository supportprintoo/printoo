import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PRINTOO_PRINT_AGENT_PORT || 8787);
const TOKEN = process.env.PRINTOO_PRINT_AGENT_TOKEN || crypto.randomBytes(18).toString('base64url');
const MAX_BODY_BYTES = 40 * 1024 * 1024;
const CONFIG_DIRECTORY = path.join(os.homedir(), '.printoo-bridge');
const CONFIG_FILE = path.join(CONFIG_DIRECTORY, 'printer-profiles.json');
const ALLOWED_ORIGINS = new Set([
  'https://printoo.vercel.app',
  'https://printeasefrontend-production.up.railway.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

function writeJson(response, status, body, origin) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {})
  });
  response.end(JSON.stringify(body));
}

function allowedOrigin(request) {
  const origin = request.headers.origin;
  return !origin || ALLOWED_ORIGINS.has(origin) ? origin : null;
}

async function readJson(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('The document is too large for the local print agent.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function safeFileExtension(fileName, mimeType) {
  const extension = path.extname(String(fileName || '')).toLowerCase().replace(/[^a-z0-9.]/g, '');
  if (['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'].includes(extension)) return extension;
  if (mimeType === 'application/pdf') return '.pdf';
  if (mimeType === 'image/png') return '.png';
  if (mimeType === 'image/jpeg') return '.jpg';
  if (mimeType === 'application/msword') return '.doc';
  return '.docx';
}

async function loadConfig() {
  try { return { default_printer: '', bw_printer: '', color_printer: '', ...(JSON.parse(await fs.readFile(CONFIG_FILE, 'utf8'))) }; } catch { return { default_printer: '', bw_printer: '', color_printer: '' }; }
}

async function saveConfig(input) {
  const config = {
    default_printer: String(input.default_printer || '').trim().slice(0, 200),
    bw_printer: String(input.bw_printer || '').trim().slice(0, 200),
    color_printer: String(input.color_printer || '').trim().slice(0, 200)
  };
  await fs.mkdir(CONFIG_DIRECTORY, { recursive: true, mode: 0o700 });
  await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2), { mode: 0o600 });
  return config;
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve({ stdout, stderr }) : reject(new Error(stderr.trim() || `Command exited with code ${code}.`)));
  });
}

async function discoverPrinters() {
  if (process.platform === 'win32') {
    const { stdout } = await runCommand('powershell.exe', ['-NoProfile', '-Command', 'Get-Printer | Select-Object -ExpandProperty Name | ConvertTo-Json -Compress']);
    const parsed = JSON.parse(stdout || '[]');
    return (Array.isArray(parsed) ? parsed : [parsed]).filter(Boolean).map((name) => ({ name, status: 'available' }));
  }
  const { stdout } = await runCommand('lpstat', ['-p']);
  return stdout.split('\n').map((line) => line.match(/^printer\s+(.+?)\s+(is|disabled)/i)?.[1]).filter(Boolean).map((name) => ({ name, status: 'available' }));
}

function printerArguments(filePath, settings, printerName) {
  const args = ['-n', String(Math.max(1, Math.min(100, Number(settings?.copies) || 1)))];
  if (printerName) args.push('-d', printerName);
  if (settings?.sides === 'double') args.push('-o', `sides=${settings.orientation === 'landscape' ? 'two-sided-short-edge' : 'two-sided-long-edge'}`);
  else args.push('-o', 'sides=one-sided');
  if (settings?.color_mode === 'bw') {
    args.push('-o', 'print-color-mode=monochrome');
    args.push('-o', 'ColorModel=Gray');
  } else args.push('-o', 'print-color-mode=color');
  args.push('-o', `media=${({ a4: 'A4', a3: 'A3', legal: 'Legal' })[settings?.paper_size] || 'A4'}`);
  if (settings?.orientation === 'landscape') args.push('-o', 'orientation-requested=4');
  if (settings?.page_selection && settings.page_selection !== 'all') args.push('-o', `page-ranges=${String(settings.page_selection).replace(/[^0-9,-]/g, '')}`);
  args.push(filePath);
  return args;
}

function runPrintCommand(filePath, settings, printerName) {
  return new Promise((resolve, reject) => {
    const command = process.platform === 'win32' ? 'powershell.exe' : 'lp';
    const args = process.platform === 'win32'
      ? ['-NoProfile', '-Command', `Start-Process -FilePath '${filePath.replaceAll("'", "''")}' -Verb Print`]
      : printerArguments(filePath, settings, printerName);
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve() : reject(new Error(stderr.trim() || `Printer command exited with code ${code}.`)));
  });
}

async function handlePrint(request, response, origin) {
  if (request.headers['x-printoo-agent-token'] !== TOKEN) return writeJson(response, 401, { error: 'Print agent token is invalid.' }, origin);
  const input = await readJson(request);
  if (!input.data_base64 || !input.file_name) return writeJson(response, 400, { error: 'file_name and data_base64 are required.' }, origin);
  const buffer = Buffer.from(input.data_base64, 'base64');
  if (!buffer.length) return writeJson(response, 400, { error: 'The document payload is empty.' }, origin);
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'printoo-'));
  const filePath = path.join(directory, `document${safeFileExtension(input.file_name, input.mime_type)}`);
  try {
    const config = await loadConfig();
    const printerName = String(input.printer_name || (input.settings?.color_mode === 'color' ? config.color_printer : config.bw_printer) || config.default_printer || '').trim();
    await fs.writeFile(filePath, buffer, { mode: 0o600 });
    await runPrintCommand(filePath, input.settings || {}, printerName);
    return writeJson(response, 202, { accepted: true, job_id: crypto.randomUUID(), printer: printerName || 'system-default' }, origin);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}

const server = http.createServer(async (request, response) => {
  const origin = allowedOrigin(request);
  if (request.headers.origin && !origin) return writeJson(response, 403, { error: 'Origin is not allowed.' });
  if (request.method === 'OPTIONS') {
    response.writeHead(204, { 'Access-Control-Allow-Origin': origin || '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Printoo-Agent-Token', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin' });
    return response.end();
  }
  if (request.method === 'GET' && request.url === '/health') return writeJson(response, 200, { status: 'ok', service: 'printoo-local-agent', platform: process.platform, token_required: true }, origin);
  if (request.method === 'GET' && request.url === '/printers') {
    if (request.headers['x-printoo-agent-token'] !== TOKEN) return writeJson(response, 401, { error: 'Print agent token is invalid.' }, origin);
    try { return writeJson(response, 200, { printers: await discoverPrinters(), config: await loadConfig() }, origin); } catch (error) { return writeJson(response, 500, { error: error.message || 'Printers could not be discovered.' }, origin); }
  }
  if (request.method === 'PUT' && request.url === '/config') {
    if (request.headers['x-printoo-agent-token'] !== TOKEN) return writeJson(response, 401, { error: 'Print agent token is invalid.' }, origin);
    try { return writeJson(response, 200, { config: await saveConfig(await readJson(request)) }, origin); } catch (error) { return writeJson(response, 400, { error: error.message || 'Printer profiles could not be saved.' }, origin); }
  }
  if (request.method === 'POST' && request.url === '/print') {
    try { return await handlePrint(request, response, origin); } catch (error) { return writeJson(response, 500, { error: error.message || 'The print job failed.' }, origin); }
  }
  return writeJson(response, 404, { error: 'Not found.' }, origin);
});

export { server };

export function startPrintAgent() {
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => {
  console.log(`Printoo local print agent listening on http://127.0.0.1:${PORT}`);
  console.log(`PRINTOO_PRINT_AGENT_TOKEN=${TOKEN}`);
  if (process.platform === 'win32') console.warn('Windows fallback uses the system Print verb; duplex/colour/copy control is strongest with macOS/Linux CUPS.');
    resolve(server);
  }));
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) startPrintAgent();
