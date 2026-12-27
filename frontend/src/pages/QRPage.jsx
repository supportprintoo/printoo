import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, LoaderCircle, Printer, QrCode } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { getPrimaryShop } from '../services/owner.js';

export function QRPage() {
  const location = useLocation();
  const [shop, setShop] = useState(null);
  const [pngUrl, setPngUrl] = useState('');
  const [svgUrl, setSvgUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const currentShop = location.state?.shop || await getPrimaryShop();
        if (!currentShop?.slug) throw new Error('Your owner shop is not available yet. Return to Pricing and save at least one rate, then open QR again.');
        const publicAppUrl = (import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin).replace(/\/$/, '');
        const url = new URL(`/shop/${encodeURIComponent(currentShop.slug)}`, publicAppUrl).toString();
        const [png, svg] = await Promise.all([QRCode.toDataURL(url, { width: 720, margin: 2, errorCorrectionLevel: 'H', color: { dark: '#0f172a', light: '#ffffff' } }), QRCode.toString(url, { type: 'svg', width: 720, margin: 2, errorCorrectionLevel: 'H', color: { dark: '#0f172a', light: '#ffffff' } })]);
        setShop({ ...currentShop, publicUrl: url });
        setPngUrl(png);
        setSvgUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      } catch (loadError) { setError(loadError.response?.data?.error?.message || loadError.message || 'Unable to generate your shop QR code.'); }
    }
    load();
  }, [location.state]);

  async function copyUrl() {
    if (!shop?.publicUrl) return;
    await navigator.clipboard.writeText(shop.publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (error) return <div className="mx-auto max-w-3xl px-6 py-10 lg:px-10"><div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</div></div>;
  if (!shop || !pngUrl) return <div className="grid min-h-[60vh] place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /><span className="sr-only">Generating your unique QR code…</span></div>;
  return <div className="mx-auto max-w-4xl px-6 py-10 lg:px-10"><div className="max-w-2xl"><div className="no-print grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white"><QrCode size={23} /></div><h1 className="mt-6 text-3xl font-bold tracking-tight text-ink">Your shop QR code</h1><p className="no-print mt-2 leading-7 text-slate-500">This QR is unique to your username. Customers who scan it open this shop's secure upload page.</p></div><div className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]"><section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm"><div className="mx-auto max-w-[280px] rounded-2xl border border-slate-100 bg-white p-4"><img src={pngUrl} alt={`QR code for ${shop.name}`} className="h-auto w-full" /></div><div className="mt-5 font-semibold text-ink">{shop.name}</div><div className="mt-1 break-all text-xs text-slate-400">{shop.publicUrl}</div><button onClick={() => window.print()} className="no-print mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700"><Printer size={16} /> Print poster</button></section><section className="no-print rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="font-semibold text-ink">Download and share</h2><p className="mt-2 text-sm leading-6 text-slate-500">The QR URL uses your unique username, not the display shop name, so each shop stays separate.</p><div className="mt-5 flex flex-wrap gap-3"><a download={`${shop.slug}-printoo-qr.png`} href={pngUrl} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={16} /> PNG</a><a download={`${shop.slug}-printoo-qr.svg`} href={svgUrl} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={16} /> SVG</a><button onClick={copyUrl} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied' : 'Copy URL'}</button></div><a href={shop.publicUrl} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-brand-700">Open customer page <ExternalLink size={15} /></a></section></div><p className="no-print mt-6 text-xs text-slate-400">QR codes contain only the public shop URL. No customer data or document links are encoded.</p></div>;
}
