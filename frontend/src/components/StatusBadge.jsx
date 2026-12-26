export function StatusBadge({ status }) {
  const styles = {
    new: 'bg-blue-50 text-blue-700',
    accepted: 'bg-violet-50 text-violet-700',
    printing: 'bg-amber-50 text-amber-700',
    ready: 'bg-emerald-50 text-emerald-700',
    completed: 'bg-slate-100 text-slate-600',
    cancelled: 'bg-red-50 text-red-700'
  };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] || 'bg-slate-100 text-slate-600'}`}>{status.replace('_', ' ')}</span>;
}
