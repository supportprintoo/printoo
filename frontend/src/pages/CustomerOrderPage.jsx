import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AlertCircle, FileText, Image, LoaderCircle, Trash2, UploadCloud } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';

const MAX_SIZE = 25 * 1024 * 1024;
const allowedExtensions = new Set(['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']);
const retentionOptions = [[2, '2 minutes'], [4, '4 minutes'], [5, '5 minutes'], [7, '7 minutes'], [10, '10 minutes']];
const baseSettings = { copies: 1, color_mode: 'bw', sides: 'single', paper_size: 'a4', orientation: 'portrait', page_selection: 'all', page_count: 1 };

export function CustomerOrderPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const documentsRef = useRef([]);
  const [shop, setShop] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [shopError, setShopError] = useState('');
  const [estimate, setEstimate] = useState(null);
  const [estimateError, setEstimateError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [retentionMinutes, setRetentionMinutes] = useState(2);
  const { register, handleSubmit, setValue, formState: { isSubmitting, errors } } = useForm({ defaultValues: { payment_method: 'counter' } });

  function replaceDocuments(nextOrUpdater) {
    const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(documentsRef.current) : nextOrUpdater;
    documentsRef.current = next;
    setDocuments(next);
  }

  useEffect(() => {
    api.get(`/shops/${slug}`).then(({ data }) => setShop(data.shop)).catch((error) => setShopError(error.response?.data?.error?.message || 'Shop not found.'));
  }, [slug]);

  useEffect(() => {
    if (shop && !shop.settings?.allow_counter_payment && shop.settings?.allow_online_payment) setValue('payment_method', 'online');
  }, [setValue, shop]);

  const paymentMethods = useMemo(() => ({ counter: shop?.settings?.allow_counter_payment !== false, online: shop?.settings?.allow_online_payment === true }), [shop]);

  useEffect(() => {
    if (!documents.length) { setEstimate(null); setEstimateError(''); return undefined; }
    const timer = setTimeout(async () => {
      setEstimateError('');
      try {
        const { data } = await api.post(`/shops/${slug}/quote`, { items: documents.map(({ settings }) => settings) });
        setEstimate(data);
      } catch (error) {
        setEstimate(null);
        setEstimateError(error.response?.data?.error?.message || 'Estimate unavailable until shop pricing is configured.');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [documents, slug]);

  async function addFiles(fileList) {
    const incoming = Array.from(fileList ?? []);
    const next = [];
    for (const file of incoming) {
      const extension = file.name.split('.').pop()?.toLowerCase();
      if (!extension || !allowedExtensions.has(extension) || file.size > MAX_SIZE) continue;
      let pageCount = null;
      if (extension === 'pdf') {
        try {
          const { PDFDocument } = await import('pdf-lib');
          pageCount = (await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })).getPageCount();
        } catch { pageCount = null; }
      } else if (['jpg', 'jpeg', 'png'].includes(extension)) pageCount = 1;
      next.push({ id: `${file.name}-${file.lastModified}-${Math.random()}`, file, pageCount, settings: { ...baseSettings, page_count: pageCount ?? 1 } });
    }
    if (next.length) setEstimateError('');
    replaceDocuments((current) => [...current, ...next].slice(0, 10));
  }

  function updateDocument(id, key, value) {
    replaceDocuments((current) => current.map((document) => document.id === id ? { ...document, settings: { ...document.settings, [key]: value } } : document));
  }

  async function submit(values) {
    const selectedDocuments = documentsRef.current;
    setEstimateError('');
    if (!selectedDocuments.length) {
      setEstimateError('Add at least one document before submitting your order.');
      return;
    }
    if (!estimate) {
      setEstimateError('Please wait for the shop price estimate before submitting.');
      return;
    }
    setUploadProgress(1);
    const formData = new FormData();
    Object.entries(values).forEach(([key, value]) => formData.append(key, value ?? ''));
    formData.append('shop_slug', slug);
    formData.append('retention_minutes', String(retentionMinutes));
    formData.append('items', JSON.stringify(selectedDocuments.map(({ settings }) => settings)));
    selectedDocuments.forEach(({ file }) => formData.append('documents', file));
    try {
      // Let Axios/browser set the multipart boundary. Manually setting this
      // header can make Multer reject an otherwise valid upload.
      const { data } = await api.post('/orders', formData, { onUploadProgress: (event) => event.total ? setUploadProgress(Math.max(1, Math.round((event.loaded / event.total) * 100))) : undefined });
      navigate(`/order/${data.tracking_token}`);
    } catch (error) {
      setUploadProgress(0);
      setEstimateError(error.response?.data?.error?.message || (error.request ? 'The upload could not reach Printoo. Check your connection and try again.' : 'The order could not be submitted. Please try again.'));
    }
  }

  if (shopError) return <CenteredMessage title={shopError} />;
  if (!shop) return <CenteredMessage title="Loading shop…" />;

  return <div className="min-h-screen bg-slate-50 pb-12">
    <header className="border-b border-slate-200 bg-white px-5 py-4"><div className="mx-auto flex max-w-2xl items-center justify-between"><Link to={`/shop/${slug}`} className="font-bold text-ink">{shop.name}</Link><span className="text-xs font-medium text-slate-400">Secure order form</span></div></header>
    <main className="mx-auto max-w-2xl px-5 py-7">
      <div className="mb-7"><div className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">New print order</div><h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Upload your documents</h1><p className="mt-2 text-sm leading-6 text-slate-500">Choose settings for each document. The final amount is calculated by the shop’s private pricing rules on the server.</p></div>
      <form onSubmit={handleSubmit(submit)} className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-ink">Documents</h2><span className="text-xs text-slate-400">{documents.length}/10</span></div><div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }} onClick={() => inputRef.current?.click()} className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-brand-300 hover:bg-slate-50'}`}><UploadCloud className="mx-auto text-brand-600" size={30} /><p className="mt-3 text-sm font-semibold text-ink">Drop files here or browse</p><p className="mt-1 text-xs text-slate-400">PDF, DOC, DOCX, JPG or PNG · up to 25 MB each</p><input ref={inputRef} type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className="hidden" onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} /></div>{documents.length === 0 && <p className="mt-4 text-center text-xs text-slate-400">Add at least one document to continue.</p>}<div className="mt-4 space-y-4">{documents.map((document) => <DocumentCard key={document.id} document={document} onChange={updateDocument} onRemove={(id) => replaceDocuments((current) => current.filter((entry) => entry.id !== id))} />)}</div></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-ink">Document privacy timer</h2><div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1.4fr] sm:items-end"><Select label="Delete documents after" value={String(retentionMinutes)} onChange={(value) => setRetentionMinutes(Number(value))} options={retentionOptions.map(([value, label]) => [String(value), label])} /><p className="text-sm leading-6 text-slate-500">Private files are deleted automatically after this time. You can also delete them manually from your tracking page.</p></div></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-ink">Your details</h2><div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Name" required error={errors.customer_name?.message} {...register('customer_name', { required: 'Enter your name.' })} /><Field label="Mobile number (optional)" type="tel" {...register('customer_mobile')} /><Field label="Email (optional)" type="email" {...register('customer_email')} /><SelectField label="Collection preference" {...register('collection_preference')} options={[["", "Choose a collection preference"], ["collect_at_shop", "Collect at shop"], ["someone_else", "Someone else will collect"]]} /></div><div className="mt-4"><label className="mb-2 block text-sm font-medium text-slate-700">Special instructions (optional)</label><textarea className="input min-h-24 resize-y" placeholder="Anything the print operator should know?" {...register('special_instructions')} /></div></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-ink">Payment</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{paymentMethods.counter && <PaymentOption value="counter" label="Pay at shop" description="Pay when you collect your documents." register={register} />}{paymentMethods.online && <PaymentOption value="online" label="Pay online" description="Secure online payment at checkout." register={register} />}</div>{!paymentMethods.counter && !paymentMethods.online && <p className="mt-3 text-sm text-amber-700">This shop has not enabled a payment method yet.</p>}</section>
        <section className="rounded-2xl bg-ink p-5 text-white shadow-soft"><div className="flex items-start justify-between gap-4"><div><div className="text-sm font-medium text-slate-300">Estimated total</div><div className="mt-1 text-3xl font-bold">{estimate ? formatINR(estimate.total) : '—'}</div></div>{estimate?.breakdown && <div className="text-right text-xs text-slate-300">{estimate.breakdown.length} document{estimate.breakdown.length === 1 ? '' : 's'}</div>}</div>{estimateError && <div className="mt-4 flex gap-2 rounded-xl bg-white/10 p-3 text-xs leading-5 text-slate-200"><AlertCircle size={15} className="mt-0.5 shrink-0" />{estimateError}</div>}<p className="mt-4 text-xs leading-5 text-slate-300">Documents will be automatically deleted after {retentionMinutes} minutes. Your order and payment records remain available to the shop.</p><button disabled={!documents.length || isSubmitting || (!paymentMethods.counter && !paymentMethods.online)} className="mt-5 w-full rounded-xl bg-white px-4 py-3.5 text-sm font-semibold text-ink hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? `Submitting ${uploadProgress}%…` : 'Confirm and submit order'}</button></section>
      </form>
    </main>
  </div>;
}

function DocumentCard({ document, onChange, onRemove }) { const { file, pageCount, settings } = document; return <div className="rounded-xl border border-slate-200 p-4"><div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">{file.type.startsWith('image/') ? <Image size={18} /> : <FileText size={18} />}</div><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-ink">{file.name}</div><div className="mt-1 text-xs text-slate-400">{formatBytes(file.size)}{pageCount ? ` · ${pageCount} page${pageCount === 1 ? '' : 's'}` : ' · page count checked on submit'}</div></div><button type="button" onClick={() => onRemove(document.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500" aria-label={`Remove ${file.name}`}><Trash2 size={16} /></button></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><Select label="Colour" value={settings.color_mode} onChange={(value) => onChange(document.id, 'color_mode', value)} options={[["bw", "Black & white"], ["color", "Colour"]]} /><Select label="Sides" value={settings.sides} onChange={(value) => onChange(document.id, 'sides', value)} options={[["single", "Single-sided"], ["double", "Double-sided"]]} /><Select label="Paper size" value={settings.paper_size} onChange={(value) => onChange(document.id, 'paper_size', value)} options={[["a4", "A4"], ["a3", "A3"], ["legal", "Legal"]]} /><Select label="Orientation" value={settings.orientation} onChange={(value) => onChange(document.id, 'orientation', value)} options={[["portrait", "Portrait"], ["landscape", "Landscape"]]} /><Field label="Copies" type="number" min="1" max="100" value={settings.copies} onChange={(event) => onChange(document.id, 'copies', Number(event.target.value))} />{!pageCount && <Field label="Estimated pages" type="number" min="1" value={settings.page_count} onChange={(event) => onChange(document.id, 'page_count', Number(event.target.value))} />}</div><div className="mt-3"><Field label="Page selection" value={settings.page_selection} onChange={(event) => onChange(document.id, 'page_selection', event.target.value)} placeholder="All pages or e.g. 1-3, 7" /></div></div>; }
function Select({ label, value, onChange, options }) { return <label className="block text-sm font-medium text-slate-700">{label}<select className="input mt-2" value={value} onChange={(event) => onChange(event.target.value)}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>; }
const SelectField = forwardRef(function SelectField({ label, options, ...props }, ref) { return <label className="block text-sm font-medium text-slate-700">{label}<select ref={ref} className="input mt-2" {...props}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>; });
const Field = forwardRef(function Field({ label, error, ...props }, ref) { return <label className="block text-sm font-medium text-slate-700">{label}<input ref={ref} className={`input mt-2 ${error ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10' : ''}`} aria-invalid={Boolean(error)} {...props} />{error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}</label>; });
function PaymentOption({ value, label, description, register }) { return <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-4 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50"><input type="radio" value={value} className="mt-1 text-brand-600" {...register('payment_method', { required: true })} /><span><span className="block text-sm font-semibold text-ink">{label}</span><span className="mt-1 block text-xs text-slate-500">{description}</span></span></label>; }
function CenteredMessage({ title }) { return <div className="grid min-h-screen place-items-center p-6 text-center text-slate-500"><div><LoaderCircle className="mx-auto animate-spin text-brand-600" /><p className="mt-4">{title}</p></div></div>; }
function formatBytes(bytes) { return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }
function formatINR(amount) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount); }
