import { useState } from 'react';
import { AlertTriangle, LoaderCircle, Trash2, X } from 'lucide-react';
import { api } from '../services/api.js';

const reasons = [
  ['test_account', 'This was a test account'],
  ['no_longer_needed', 'I no longer need Printoo'],
  ['switching_service', 'I am switching to another service'],
  ['other', 'Other reason']
];

const exportStatuses = [
  ['not_needed', 'I do not need an export of my data'],
  ['exported', 'I have exported the data I need'],
  ['understood_no_export', 'I understand that deleted data cannot be exported later']
];

export function DeleteAccountModal({ open, onClose, onDeleted }) {
  const [reason, setReason] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const ready = Boolean(reason && exportStatus && acknowledged && confirmation === 'DELETE PERMANENTLY');

  async function handleDelete() {
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      await api.delete('/auth/account', {
        data: { reason, export_status: exportStatus, confirmation }
      });
      await onDeleted();
    } catch (submitError) {
      setError(submitError.response?.data?.error?.message || 'The account could not be deleted. Please try again.');
      setBusy(false);
    }
  }

  return <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="max-h-[min(780px,calc(100vh-2rem))] w-full max-w-xl overflow-y-auto rounded-3xl border border-red-100 bg-white p-6 shadow-2xl sm:p-8" role="dialog" aria-modal="true" aria-labelledby="delete-account-title">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-red-50 text-red-600"><AlertTriangle size={22} /></div><div><h2 id="delete-account-title" className="text-xl font-bold text-ink">Delete shop account</h2><p className="mt-1 text-sm leading-6 text-slate-500">This permanently removes your shop, orders, pricing, payment details, and uploaded documents.</p></div></div>
        <button onClick={onClose} disabled={busy} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50" aria-label="Close delete account dialog"><X size={18} /></button>
      </div>

      <div className="mt-6 space-y-5">
        <label className="block text-sm font-semibold text-slate-700">Why are you deleting your account?
          <select value={reason} onChange={(event) => setReason(event.target.value)} className="input mt-2" disabled={busy}><option value="">Choose a reason</option>{reasons.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">What is your data export status?
          <select value={exportStatus} onChange={(event) => setExportStatus(event.target.value)} className="input mt-2" disabled={busy}><option value="">Choose one</option>{exportStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </label>
        <label className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 accent-red-600" disabled={busy} /><span>I understand this action cannot be undone and all shop data will be permanently deleted.</span></label>
        <label className="block text-sm font-semibold text-slate-700">Type <span className="font-mono text-red-600">DELETE PERMANENTLY</span> to continue
          <input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="input mt-2 font-mono" placeholder="DELETE PERMANENTLY" autoComplete="off" disabled={busy} />
        </label>
      </div>
      {error && <div role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button onClick={onClose} disabled={busy} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Keep account</button><button onClick={handleDelete} disabled={!ready || busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40">{busy ? <LoaderCircle size={17} className="animate-spin" /> : <Trash2 size={17} />}{busy ? 'Deleting…' : 'Delete account permanently'}</button></div>
    </section>
  </div>;
}
