import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, LoaderCircle, MonitorDown, ShieldCheck, Wifi } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark.jsx';

const releaseBase = 'https://github.com/supportprintoo/printoo/releases/latest/download';
const windowsUrl = import.meta.env.VITE_PRINT_AGENT_WINDOWS_URL || `${releaseBase}/Printoo-Bridge-0.1.1-win-x64.exe`;
const macUrl = import.meta.env.VITE_PRINT_AGENT_MAC_URL || `${releaseBase}/Printoo-Bridge-0.1.1-mac-arm64.dmg`;

export function BridgeDownloadPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [started, setStarted] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  const returnPath = useMemo(() => {
    const requested = new URLSearchParams(location.search).get('return');
    return requested?.startsWith('/') ? requested : '/owner/setup';
  }, [location.search]);

  useEffect(() => {
    if (!started || installed) return undefined;
    const check = async () => {
      setChecking(true);
      try {
        const response = await fetch(`${import.meta.env.VITE_PRINT_AGENT_URL || 'http://127.0.0.1:8787'}/health`, { cache: 'no-store' });
        if (!response.ok) throw new Error();
        setInstalled(true);
        setMessage('Printoo Bridge is connected. Taking you back to shop setup…');
        window.setTimeout(() => navigate(returnPath, { replace: true }), 900);
      } catch {
        setMessage('Install the package, open Printoo Bridge once, then this page will continue automatically.');
      } finally { setChecking(false); }
    };
    check();
    const timer = window.setInterval(check, 2500);
    return () => window.clearInterval(timer);
  }, [installed, navigate, returnPath, started]);

  function startDownload(url) {
    setStarted(true);
    setMessage('Your download has started. Complete the installer, then keep this page open.');
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  return <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#dff7ff,_transparent_38%),linear-gradient(180deg,#f8fcff_0%,#eef5ff_100%)] px-5 py-6 sm:px-8 lg:px-12"><header className="mx-auto flex max-w-6xl items-center justify-between"><Link to="/"><BrandMark /></Link><Link to="/auth" className="text-sm font-semibold text-slate-600 hover:text-brand-700">Back to sign in</Link></header><main className="mx-auto max-w-5xl py-14 sm:py-20"><div className="mx-auto max-w-2xl text-center"><div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-brand-600 text-white shadow-xl shadow-brand-600/20"><MonitorDown size={30} /></div><p className="mt-6 text-sm font-bold uppercase tracking-[0.2em] text-brand-600">Printoo Bridge</p><h1 className="mt-3 text-4xl font-black tracking-tight text-ink sm:text-5xl">Install once. Print automatically.</h1><p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">Printoo Bridge connects this dashboard to your wired or wireless printers. Download the package for the shop computer, finish the normal operating-system installation, and we will return you to setup automatically.</p></div><div className="mt-10 grid gap-5 md:grid-cols-2"><PackageCard icon="windows" title="Windows package" body="Windows 10 or newer · 64-bit" href={windowsUrl} onDownload={startDownload} /><PackageCard icon="mac" title="macOS package" body="Apple silicon · macOS 12 or newer" href={macUrl} onDownload={startDownload} /></div><div className="mx-auto mt-7 max-w-3xl rounded-3xl border border-white/80 bg-white/85 p-5 shadow-soft sm:p-7"><div className="grid gap-4 sm:grid-cols-3"><Info icon={<Download size={18} />} title="1. Download" body="Choose the package for this computer." /><Info icon={<ShieldCheck size={18} />} title="2. Install" body="Approve the normal OS permission prompt." /><Info icon={<Wifi size={18} />} title="3. Continue" body="We detect Bridge and return to setup." /></div><div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><strong>macOS first launch:</strong> if macOS says the app cannot be opened, right-click Printoo Bridge in Applications, choose <strong>Open</strong>, then choose <strong>Open</strong> again. This approval is required once for an app downloaded from the internet.</div>{message && <div className={`mt-6 flex items-start gap-3 rounded-2xl p-4 text-sm ${installed ? 'border border-emerald-200 bg-emerald-50 text-emerald-800' : 'border border-brand-100 bg-brand-50 text-brand-900'}`}>{installed ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : checking ? <LoaderCircle size={18} className="mt-0.5 shrink-0 animate-spin" /> : <Download size={18} className="mt-0.5 shrink-0" />}<span>{message}</span></div>}<button onClick={() => setStarted(true)} className="mt-5 text-sm font-semibold text-brand-700 hover:text-brand-900">I already installed it — check connection</button></div></main></div>;
}

function PackageCard({ icon, title, body, href, onDownload }) { return <article className="rounded-3xl border border-white/80 bg-white p-6 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-xl sm:p-8"><div className="flex items-start justify-between gap-4"><div className={`grid h-12 w-12 place-items-center rounded-2xl text-lg font-black ${icon === 'windows' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-800'}`}>{icon === 'windows' ? '⊞' : ''}</div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Official package</span></div><h2 className="mt-6 text-xl font-bold text-ink">{title}</h2><p className="mt-2 text-sm text-slate-500">{body}</p><button onClick={() => onDownload(href)} className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700"><Download size={17} /> Install {title}</button></article>; }
function Info({ icon, title, body }) { return <div className="flex gap-3"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">{icon}</div><div><div className="text-sm font-bold text-ink">{title}</div><div className="mt-1 text-xs leading-5 text-slate-500">{body}</div></div></div>; }
