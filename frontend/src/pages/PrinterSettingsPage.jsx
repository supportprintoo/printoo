import { useEffect, useState } from 'react';
import { CheckCircle2, LoaderCircle, Printer, RefreshCw, Save, Wifi, WifiOff } from 'lucide-react';

const agentUrl = import.meta.env.VITE_PRINT_AGENT_URL || 'http://127.0.0.1:8787';
const tokenKey = 'printoo-print-agent-token';

export function PrinterSettingsPage() {
  const [printers, setPrinters] = useState([]);
  const [profiles, setProfiles] = useState({ default_printer: '', bw_printer: '', color_printer: '' });
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function loadPrinters(askForToken = false) {
    setLoading(true); setError(''); setSaved(false);
    try {
      const response = await agentRequest('/printers', { askForToken });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Printers could not be discovered.');
      setPrinters(data.printers ?? []);
      setProfiles(data.config ?? { default_printer: '', bw_printer: '', color_printer: '' });
      setConnected(true);
    } catch (loadError) {
      setConnected(false);
      setError(loadError.message || 'Printoo Bridge is not running on this computer.');
    } finally { setLoading(false); }
  }

  useEffect(() => { loadPrinters(); }, []);

  async function saveProfiles(event) {
    event.preventDefault(); setSaving(true); setError(''); setSaved(false);
    try {
      const response = await agentRequest('/config', { method: 'PUT', askForToken: true, body: JSON.stringify(profiles) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Printer profiles could not be saved.');
      setProfiles(data.config); setSaved(true);
    } catch (saveError) { setError(saveError.message || 'Printer profiles could not be saved.'); } finally { setSaving(false); }
  }

  return <div className="mx-auto max-w-4xl px-6 py-10 lg:px-10"><div className="animate-fade-up max-w-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/20"><Printer size={23} /></div><div className="mt-6 text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">Printoo Bridge</div><h1 className="mt-2 text-3xl font-black tracking-tight text-ink">Printer routing</h1><p className="mt-2 leading-7 text-slate-500">Choose separate printers for black & white and colour jobs. Printoo will route each order automatically.</p></div><div className={`mt-8 flex items-center justify-between gap-4 rounded-2xl border p-4 ${connected ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}><div className="flex items-center gap-3">{connected ? <Wifi className="text-emerald-600" size={19} /> : <WifiOff className="text-amber-600" size={19} />}<div><div className="text-sm font-semibold text-ink">{connected ? 'Printoo Bridge connected' : 'Printoo Bridge not connected'}</div><div className="mt-1 text-xs text-slate-600">{connected ? `${printers.length} printer${printers.length === 1 ? '' : 's'} detected on this computer.` : 'Start the installed Printoo Bridge app, then refresh this page.'}</div></div></div><button onClick={() => loadPrinters(true)} className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/80 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"><RefreshCw size={14} /> Refresh</button></div>{error && <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}{loading ? <div className="mt-8 flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" /> Discovering printers…</div> : <form onSubmit={saveProfiles} className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><div className="grid gap-5"><PrinterSelect label="Default printer" hint="Used when a job does not have a colour-specific printer." value={profiles.default_printer} printers={printers} onChange={(value) => setProfiles((current) => ({ ...current, default_printer: value }))} /><PrinterSelect label="Black & white printer" hint="Automatically selected for B&W customer orders." value={profiles.bw_printer} printers={printers} onChange={(value) => setProfiles((current) => ({ ...current, bw_printer: value }))} /><PrinterSelect label="Colour printer" hint="Automatically selected for colour customer orders." value={profiles.color_printer} printers={printers} onChange={(value) => setProfiles((current) => ({ ...current, color_printer: value }))} /></div><div className="mt-8 flex items-center justify-between gap-4"><div>{saved && <div className="flex items-center gap-2 text-sm font-medium text-emerald-700"><CheckCircle2 size={17} /> Printer profiles saved.</div>}</div><button disabled={!connected || saving} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:opacity-50">{saving ? <LoaderCircle size={17} className="animate-spin" /> : <Save size={17} />}{saving ? 'Saving…' : 'Save printer routing'}</button></div></form>}<p className="mt-6 text-xs leading-6 text-slate-400">The owner can still override the printer for a specific order before printing. Printoo only sends jobs to printers installed on this computer.</p></div>;
}

function PrinterSelect({ label, hint, value, printers, onChange }) {
  return <label className="block text-sm font-semibold text-slate-700">{label}<select className="input mt-2" value={value} onChange={(event) => onChange(event.target.value)}><option value="">Use system/default routing</option>{printers.map((printer) => <option key={printer.name} value={printer.name}>{printer.name}</option>)}</select><span className="mt-2 block text-xs font-normal leading-5 text-slate-500">{hint}</span></label>;
}

async function agentRequest(path, options = {}) {
  let token = window.localStorage.getItem(tokenKey) || '';
  if (!token && options.askForToken) token = window.prompt('Enter the Printoo Bridge token shown during pairing:')?.trim() || '';
  if (!token) throw new Error('Pair this dashboard with the Printoo Bridge first.');
  let response = await fetch(`${agentUrl}${path}`, { ...options, headers: { 'Content-Type': 'application/json', 'X-Printoo-Agent-Token': token, ...(options.headers || {}) } });
  if (response.status === 401 && options.askForToken) {
    token = window.prompt('The saved Printoo Bridge token is invalid. Enter the new token:')?.trim() || '';
    if (!token) throw new Error('Printer bridge pairing was cancelled.');
    response = await fetch(`${agentUrl}${path}`, { ...options, headers: { 'Content-Type': 'application/json', 'X-Printoo-Agent-Token': token, ...(options.headers || {}) } });
  }
  if (response.ok) window.localStorage.setItem(tokenKey, token);
  return response;
}
