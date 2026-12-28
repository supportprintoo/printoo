import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Check, CreditCard, Download, LoaderCircle, MonitorCheck, QrCode, Store, Wifi } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { extractShop } from '../services/owner.js';

const steps = [
  { title: 'Shop details', caption: 'Create your workspace', icon: Store },
  { title: 'Pricing', caption: 'Set your rates', icon: CreditCard },
  { title: 'UPI payments', caption: 'Receive online payments', icon: QrCode },
  { title: 'Printer bridge', caption: 'Connect your printer', icon: Download }
];

const pricingRules = [
  ['bw_single', 'B&W single-sided', 'page'],
  ['bw_double', 'B&W double-sided', 'sheet'],
  ['color_single', 'Colour single-sided', 'page'],
  ['color_double', 'Colour double-sided', 'sheet'],
  ['paper_a3_additional', 'A3 additional charge', 'sheet'],
  ['paper_legal_additional', 'Legal additional charge', 'sheet']
];

export function OwnerOnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [shop, setShop] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const { register: registerPricing, handleSubmit: handlePricingSubmit } = useForm();
  const { refreshUser, user } = useAuth();

  useEffect(() => {
    let active = true;
    api.get('/shops/mine').then(({ data }) => {
      if (!active) return;
      const existing = (data.memberships ?? []).find((membership) => membership.role === 'owner');
      const existingShop = extractShop(existing);
      if (existingShop) {
        api.get(`/owner/payment-details?shop_id=${existingShop.id}`).then(({ data: paymentData }) => {
          if (paymentData.payment_details?.upi_id) navigate('/owner', { replace: true });
          else { setShop(existingShop); setStep(3); setChecking(false); }
        }).catch(() => { setShop(existingShop); setStep(3); setChecking(false); });
      } else setChecking(false);
    }).catch(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [navigate]);

  async function createShop(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    values.slug = normalizeUsername(values.slug);
    values.email = user?.email || '';
    if (!String(values.name || '').trim()) return setError('Enter your shop name.');
    if (!String(values.slug || '').trim()) return setError('Choose a lowercase username.');
    setError(''); setBusy(true);
    try {
      const { data } = await api.post('/shops', values);
      setShop(data.shop);
      setStep(2);
    } catch (submitError) {
      setError(submitError.response?.data?.error?.message || 'Your shop could not be created. Please try again.');
    } finally { setBusy(false); }
  }

  async function savePricing(values) {
    const configured = pricingRules.filter(([key]) => values[key] !== '' && values[key] !== undefined);
    if (!configured.length) return setError('Configure at least one price before continuing.');
    setError(''); setBusy(true);
    try {
      for (const [key, , unit] of configured) {
        await api.post('/owner/pricing', { shop_id: shop.id, service_key: key, unit, amount: Number(values[key]), enabled: true });
      }
      setStep(3);
    } catch (submitError) {
      setError(submitError.response?.data?.error?.message || 'Pricing could not be saved.');
    } finally { setBusy(false); }
  }

  async function savePayment(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set('method', 'upi');
    if (!String(formData.get('upi_id') || '').trim()) return setError('Enter your UPI ID to receive online payments.');
    setError(''); setBusy(true);
    try {
      await api.put(`/owner/payment-details?shop_id=${shop.id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      // Refresh the API-backed membership before changing routes. This makes
      // the dashboard deterministic even when the shop was created moments ago.
      // The shop object is also handed to the dashboard, so a transient
      // refresh failure must not make a successfully saved payment look like
      // a failed setup.
      try { await refreshUser(); } catch { /* dashboard will retry its API read */ }
      setStep(4);
    } catch (submitError) {
      setError(submitError.response?.data?.error?.message || 'Payment details could not be saved.');
    } finally { setBusy(false); }
  }

  if (checking) return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>;
  const progress = ((step - 1) / (steps.length - 1)) * 100;
  return <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 lg:px-10">
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.16em] text-brand-600"><Building2 size={18} /> Owner setup</div>
      <h1 className="mt-4 text-3xl font-black tracking-tight text-ink sm:text-4xl">Let’s get your shop ready.</h1>
      <p className="mt-2 text-slate-500">Complete these four steps once. Your saved shop data will be here every time you sign in.</p>
      <div className="relative mt-9">
        <div className="absolute left-5 right-5 top-5 h-1 rounded-full bg-slate-200" /><div className="absolute left-5 top-5 h-1 rounded-full bg-brand-600 transition-all duration-500" style={{ width: `calc(${progress}% - ${progress ? 40 * (progress / 100) : 0}px)` }} />
        <div className="relative grid grid-cols-4 gap-2">{steps.map((item, index) => { const number = index + 1; const Icon = item.icon; const complete = number < step; const current = number === step; return <div key={item.title} className="text-center"><div className={`mx-auto grid h-10 w-10 place-items-center rounded-full border-4 border-white shadow-sm transition-all duration-300 ${complete || current ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-400'}`}>{complete ? <Check size={17} /> : <Icon size={17} />}</div><div className={`mt-3 text-xs font-bold sm:text-sm ${current || complete ? 'text-ink' : 'text-slate-400'}`}>{item.title}</div><div className="mt-1 hidden text-xs text-slate-400 sm:block">{item.caption}</div></div>; })}</div>
      </div>
    </div>
    {error && <div role="alert" className="mx-auto mt-8 max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    {step === 1 && <form onSubmit={createShop} className="mx-auto mt-8 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><StepHeading icon={<Store />} title="Tell us about your shop" body="This information appears on your customer-facing page." /><div className="mt-7 grid gap-5 sm:grid-cols-2"><Field label="Shop name" placeholder="Bright Prints" name="name" /><Field label="Username" placeholder="bright_prints" name="slug" onChange={(event) => { event.target.value = normalizeUsername(event.target.value); }} /><p className="-mt-3 text-xs text-slate-500 sm:col-span-2">Lowercase only. Your unique customer link will be <span className="font-semibold text-brand-700">/shop/your-username</span>.</p><Field label="Address" placeholder="12 Market Road, Bengaluru" name="address" className="sm:col-span-2" /><Field label="Phone" placeholder="+91 98765 43210" name="phone" /><Field label="Account email" type="email" name="email" value={user?.email || ''} readOnly className="bg-slate-50 text-slate-500" /></div><WizardButton busy={busy} label="Save shop & continue" /></form>}
    {step === 2 && <form onSubmit={handlePricingSubmit(savePricing)} className="mx-auto mt-8 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><StepHeading icon={<CreditCard />} title="Set your print prices" body="These rates belong only to your shop and power customer estimates." /><div className="mt-6 divide-y divide-slate-100">{pricingRules.map(([key, label, unit]) => <div key={key} className="grid gap-3 py-4 first:pt-0 sm:grid-cols-[1fr_180px] sm:items-center"><div><div className="font-semibold text-ink">{label}</div><div className="mt-1 text-xs text-slate-400">Charged per {unit}</div></div><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span><input className="input pl-8" type="number" min="0" step="0.01" placeholder="Enter rate" {...registerPricing(key)} /></div></div>)}</div><WizardButton busy={busy} label="Save prices & continue" /></form>}
    {step === 3 && <form onSubmit={savePayment} className="mx-auto mt-8 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><StepHeading icon={<QrCode />} title="Set up direct UPI payments" body="Customers will tap one button to open their installed UPI app with the amount and your UPI ID already filled in." /><div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50 p-4"><div className="font-semibold text-brand-950">No Razorpay account required</div><p className="mt-1 text-sm leading-6 text-brand-800">Printoo creates a secure UPI payment intent. The customer pays directly to this UPI ID. After payment, you verify the payment in your UPI app and mark the order as paid.</p></div><div className="mt-6 space-y-5"><Field label="UPI ID" name="upi_id" placeholder="your-shop@upi" required autoComplete="off" /><p className="-mt-2 text-xs leading-5 text-slate-500">Required. Example: brightprints@oksbi or 9876543210@ybl</p><label className="block text-sm font-medium text-slate-700">Optional payment QR image<input className="input mt-2" type="file" name="qr_code" accept=".png,.jpg,.jpeg,image/png,image/jpeg" /></label><p className="text-xs text-slate-400">PNG or JPG only, up to 5 MB. The direct UPI button works without this image.</p></div><WizardButton busy={busy} label="Save payment & connect printer" /></form>}
    {step === 4 && <PrinterBridgeStep onComplete={() => navigate('/owner', { replace: true, state: { onboardingComplete: true, shop } })} />}
  </div>;
}

function StepHeading({ icon, title, body }) { return <div className="flex items-start gap-4"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">{icon}</div><div><h2 className="text-xl font-bold text-ink">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{body}</p></div></div>; }
function Field({ label, className = '', ...props }) { return <label className={`block text-sm font-medium text-slate-700 ${className}`}>{label}<input className="input mt-2" {...props} /></label>; }
function WizardButton({ busy, label }) { return <div className="mt-8 flex justify-end"><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Saving…' : label}<ArrowRight size={17} /></button></div>; }
function normalizeUsername(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '').slice(0, 60); }

function PrinterBridgeStep({ onComplete }) {
  const [connected, setConnected] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  const platform = /mac/i.test(navigator.userAgentData?.platform || navigator.platform) ? 'macOS' : /win/i.test(navigator.userAgentData?.platform || navigator.platform) ? 'Windows' : 'your computer';
  const releasesUrl = import.meta.env.VITE_PRINT_AGENT_RELEASES_URL || 'https://github.com/supportprintoo/printoo/releases/latest';
  const windowsUrl = import.meta.env.VITE_PRINT_AGENT_WINDOWS_URL || releasesUrl;
  const macUrl = import.meta.env.VITE_PRINT_AGENT_MAC_URL || releasesUrl;
  async function checkConnection() {
    setChecking(true); setMessage('');
    try { const response = await fetch(`${import.meta.env.VITE_PRINT_AGENT_URL || 'http://127.0.0.1:8787'}/health`); if (!response.ok) throw new Error(); setConnected(true); setMessage('Printoo Bridge is connected. Printer setup is ready.'); } catch { setConnected(false); setMessage('Printoo Bridge is not connected yet. Install it, open it once, then try again.'); } finally { setChecking(false); }
  }
  return <div className="mx-auto mt-8 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><StepHeading icon={<Download />} title={`Install Printoo Bridge for ${platform}`} body="Install the small background app once on the computer connected to your printers. It supports wired and wireless printers and starts automatically with this computer." /><div className="mt-6 grid gap-4 sm:grid-cols-3"><BridgePoint icon={<Download />} title="Install once" body="Choose the installer for the computer used at your shop." /><BridgePoint icon={<Wifi />} title="Connect printers" body="Printoo detects printers installed on that computer." /><BridgePoint icon={<MonitorCheck />} title="Print automatically" body="Choose separate B&W and colour printers later." /></div><div className="mt-7 rounded-2xl border border-brand-100 bg-brand-50 p-4"><div className="font-semibold text-brand-950">Download the package installer</div><p className="mt-1 text-sm leading-6 text-brand-800">Install the bridge before connecting printers. You can also finish setup now and install it later from Printer settings.</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><InstallerLink href={windowsUrl} label="Windows installer" /><InstallerLink href={macUrl} label="macOS installer" /></div></div><div className="mt-5 flex flex-col gap-3 sm:flex-row"><button onClick={checkConnection} disabled={checking} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{checking ? <LoaderCircle size={17} className="animate-spin" /> : <Wifi size={17} />}{checking ? 'Checking…' : 'Check connection'}</button><button onClick={onComplete} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700">Continue to dashboard <ArrowRight size={17} /></button></div>{message && <div className={`mt-5 rounded-2xl p-4 text-sm ${connected ? 'border border-emerald-200 bg-emerald-50 text-emerald-800' : 'border border-amber-200 bg-amber-50 text-amber-800'}`}>{message}</div>}</div>;
}

function BridgePoint({ icon, title, body }) { return <div className="rounded-2xl bg-slate-50 p-4"><div className="grid h-9 w-9 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">{icon}</div><div className="mt-3 text-sm font-semibold text-ink">{title}</div><div className="mt-1 text-xs leading-5 text-slate-500">{body}</div></div>; }
function InstallerLink({ href, label }) { return <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700"><Download size={16} />{label}</a>; }
