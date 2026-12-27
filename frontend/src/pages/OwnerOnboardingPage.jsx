import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Check, CreditCard, LoaderCircle, QrCode, Store } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';

const steps = [
  { title: 'Shop details', caption: 'Create your workspace', icon: Store },
  { title: 'Pricing', caption: 'Set your rates', icon: CreditCard },
  { title: 'Razorpay & payments', caption: 'Receive online payments', icon: QrCode }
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
  const [method, setMethod] = useState('bank');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const { register: registerPricing, handleSubmit: handlePricingSubmit } = useForm();

  useEffect(() => {
    let active = true;
    api.get('/shops/mine').then(({ data }) => {
      if (!active) return;
      const existing = (data.memberships ?? []).find((membership) => membership.role === 'owner' && membership.shops);
      if (existing?.shops) navigate('/owner', { replace: true });
      else setChecking(false);
    }).catch(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [navigate]);

  async function createShop(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (!String(values.name || '').trim()) return setError('Enter your shop name.');
    if (!String(values.slug || '').trim()) return setError('Choose a username.');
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
    formData.set('method', method);
    if (method === 'qr' && !formData.get('qr_code')?.name) return setError('Upload your payment QR image to continue.');
    setError(''); setBusy(true);
    try {
      await api.put(`/owner/payment-details?shop_id=${shop.id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      navigate('/owner', { replace: true, state: { onboardingComplete: true } });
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
      <p className="mt-2 text-slate-500">Complete these three steps once. Your saved shop data will be here every time you sign in.</p>
      <div className="relative mt-9">
        <div className="absolute left-5 right-5 top-5 h-1 rounded-full bg-slate-200" /><div className="absolute left-5 top-5 h-1 rounded-full bg-brand-600 transition-all duration-500" style={{ width: `calc(${progress}% - ${progress ? 40 * (progress / 100) : 0}px)` }} />
        <div className="relative grid grid-cols-3 gap-3">{steps.map((item, index) => { const number = index + 1; const Icon = item.icon; const complete = number < step; const current = number === step; return <div key={item.title} className="text-center"><div className={`mx-auto grid h-10 w-10 place-items-center rounded-full border-4 border-white shadow-sm transition-all duration-300 ${complete || current ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-400'}`}>{complete ? <Check size={17} /> : <Icon size={17} />}</div><div className={`mt-3 text-xs font-bold sm:text-sm ${current || complete ? 'text-ink' : 'text-slate-400'}`}>{item.title}</div><div className="mt-1 hidden text-xs text-slate-400 sm:block">{item.caption}</div></div>; })}</div>
      </div>
    </div>
    {error && <div role="alert" className="mx-auto mt-8 max-w-3xl rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    {step === 1 && <form onSubmit={createShop} className="mx-auto mt-8 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><StepHeading icon={<Store />} title="Tell us about your shop" body="This information appears on your customer-facing page." /><div className="mt-7 grid gap-5 sm:grid-cols-2"><Field label="Shop name" placeholder="Bright Prints" name="name" /><Field label="Username" placeholder="bright_prints" name="slug" /><Field label="Address" placeholder="12 Market Road, Bengaluru" name="address" className="sm:col-span-2" /><Field label="Phone" placeholder="+91 98765 43210" name="phone" /><Field label="Public email" type="email" placeholder="hello@example.com" name="email" /></div><WizardButton busy={busy} label="Save shop & continue" /></form>}
    {step === 2 && <form onSubmit={handlePricingSubmit(savePricing)} className="mx-auto mt-8 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><StepHeading icon={<CreditCard />} title="Set your print prices" body="These rates belong only to your shop and power customer estimates." /><div className="mt-6 divide-y divide-slate-100">{pricingRules.map(([key, label, unit]) => <div key={key} className="grid gap-3 py-4 first:pt-0 sm:grid-cols-[1fr_180px] sm:items-center"><div><div className="font-semibold text-ink">{label}</div><div className="mt-1 text-xs text-slate-400">Charged per {unit}</div></div><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span><input className="input pl-8" type="number" min="0" step="0.01" placeholder="Enter rate" {...registerPricing(key)} /></div></div>)}</div><WizardButton busy={busy} label="Save prices & continue" /></form>}
    {step === 3 && <form onSubmit={savePayment} className="mx-auto mt-8 max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><StepHeading icon={<QrCode />} title="Set up Razorpay & payment receiving" body="Razorpay checkout is handled securely by the Printoo backend. Never enter Razorpay secret keys in this form. Add your bank or UPI receiving details below." /><div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50 p-4"><div className="font-semibold text-brand-950">Razorpay online checkout</div><p className="mt-1 text-sm leading-6 text-brand-800">Your customers can pay online only after the platform Razorpay credentials are configured on Railway. Your shop receiving details remain private and are never exposed in the browser.</p></div><div className="mt-7 grid gap-4 sm:grid-cols-2"><button type="button" onClick={() => setMethod('bank')} className={`rounded-2xl border p-5 text-left transition ${method === 'bank' ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-brand-200'}`}><div className="font-semibold text-ink">Bank details</div><div className="mt-1 text-xs leading-5 text-slate-500">Receive settlements to your bank account.</div></button><button type="button" onClick={() => setMethod('qr')} className={`rounded-2xl border p-5 text-left transition ${method === 'qr' ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-brand-200'}`}><div className="font-semibold text-ink">Upload payment QR</div><div className="mt-1 text-xs leading-5 text-slate-500">Save a UPI QR image for your shop.</div></button></div>{method === 'bank' ? <div className="mt-6 grid gap-5 sm:grid-cols-2"><Field label="Account holder name" name="account_holder_name" placeholder="As shown on bank account" required /><Field label="Bank name" name="bank_name" placeholder="Your bank" required /><Field label="Account number" name="account_number" inputMode="numeric" required /><Field label="IFSC code" name="ifsc_code" placeholder="ABCD0001234" required /><Field label="UPI ID (optional)" name="upi_id" placeholder="shop@upi" className="sm:col-span-2" /></div> : <div className="mt-6 space-y-5"><Field label="UPI ID (optional)" name="upi_id" placeholder="shop@upi" /><label className="block text-sm font-medium text-slate-700">Payment QR image<input className="input mt-2" type="file" name="qr_code" accept=".png,.jpg,.jpeg,image/png,image/jpeg" required /></label><p className="text-xs text-slate-400">PNG or JPG only, up to 5 MB. The image is stored privately.</p></div>}<WizardButton busy={busy} label="Finish setup & open dashboard" /></form>}
  </div>;
}

function StepHeading({ icon, title, body }) { return <div className="flex items-start gap-4"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">{icon}</div><div><h2 className="text-xl font-bold text-ink">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{body}</p></div></div>; }
function Field({ label, className = '', ...props }) { return <label className={`block text-sm font-medium text-slate-700 ${className}`}>{label}<input className="input mt-2" {...props} /></label>; }
function WizardButton({ busy, label }) { return <div className="mt-8 flex justify-end"><button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Saving…' : label}<ArrowRight size={17} /></button></div>; }
