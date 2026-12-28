import { useEffect, useState } from 'react';
import { ArrowRight, ClipboardList, LoaderCircle, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { formatDate, formatINR, getPrimaryShop, statusLabel } from '../services/owner.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

const filters = ['', 'new', 'accepted', 'printing', 'ready', 'completed', 'cancelled'];

export function OwnerOrdersPage() {
  const [searchParams] = useSearchParams();
  const activeView = searchParams.get('view') === 'active';
  const [shop, setShop] = useState(null);
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadOrders(nextStatus = status, nextSearch = search) {
    try {
      const currentShop = shop || await getPrimaryShop();
      setShop(currentShop);
      if (!currentShop) { setLoading(false); return; }
      const params = new URLSearchParams({ shop_id: currentShop.id });
      if (nextStatus) params.set('status', nextStatus);
      if (nextSearch.trim()) params.set('search', nextSearch.trim());
      const { data } = await api.get(`/owner/orders?${params}`);
      const nextOrders = data.orders ?? [];
      setOrders(activeView ? nextOrders.filter((order) => ['new', 'accepted', 'printing', 'ready'].includes(order.status)) : nextOrders);
    } catch (loadError) {
      setError(loadError.response?.data?.error?.message || 'Unable to load orders.');
    } finally { setLoading(false); }
  }

  useEffect(() => { loadOrders(); }, [activeView]);

  if (loading) return <Loading />;
  if (!shop && error) return <EmptyState title="Orders could not be loaded" body={error} action="Retry" to="/owner/orders" />;
  if (!shop) return <EmptyState title="Set up a shop first" body="Orders will appear here once you create your first Printoo shop." action="Open shop setup" to="/owner/setup" />;
  return <div className="mx-auto max-w-7xl px-6 py-10 lg:px-10"><div className="flex flex-wrap items-end justify-between gap-4"><div><div className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">{shop.name}</div><h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">{activeView ? 'Active orders' : 'Orders'}</h1><p className="mt-2 text-slate-500">Review documents, update fulfilment status and keep customers moving.</p></div><div className="rounded-xl bg-white px-4 py-3 text-right shadow-sm"><div className="text-2xl font-bold text-ink">{orders.length}</div><div className="text-xs text-slate-400">{activeView ? 'active orders' : 'matching orders'}</div></div></div>{error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}<div className="mt-8 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row"><div className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><input className="input pl-10" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && loadOrders(status, search)} placeholder="Search order, customer or mobile" /></div><select className="input md:w-48" value={status} onChange={(event) => { setStatus(event.target.value); loadOrders(event.target.value, search); }}>{filters.map((filter) => <option key={filter} value={filter}>{filter ? statusLabel(filter) : 'All statuses'}</option>)}</select><button onClick={() => loadOrders(status, search)} className="rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800">Search</button></div>{orders.length === 0 ? <EmptyState title="No orders found" body="New customer orders will show up here in real time once they are submitted." /> : <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm"><thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-4">Order</th><th className="px-5 py-4">Customer</th><th className="px-5 py-4">Documents</th><th className="px-5 py-4">Payment</th><th className="px-5 py-4">Total</th><th className="px-5 py-4">Status</th><th /></tr></thead><tbody className="divide-y divide-slate-100">{orders.map((order) => <OrderRow key={order.id} order={order} shopId={shop.id} />)}</tbody></table></div><div className="divide-y divide-slate-100 md:hidden">{orders.map((order) => <OrderCard key={order.id} order={order} shopId={shop.id} />)}</div></div>}</div>;
}

function displayStatus(status) { return status === 'completed' ? 'completed' : status === 'cancelled' ? 'cancelled' : 'new'; }
function OrderRow({ order, shopId }) { return <tr className="hover:bg-slate-50"><td className="px-5 py-4"><Link className="font-semibold text-brand-700 hover:text-brand-900" to={`/owner/orders/${order.id}?shop_id=${shopId}`}>{order.order_number}</Link><div className="mt-1 text-xs text-slate-400">{formatDate(order.submitted_at)}</div></td><td className="px-5 py-4"><div className="font-medium text-ink">{order.customer_name}</div><div className="text-xs text-slate-400">{order.customer_mobile}</div></td><td className="max-w-xs px-5 py-4 text-xs text-slate-500">{order.order_files?.map((file) => file.original_name).join(', ')}</td><td className="px-5 py-4 text-xs capitalize text-slate-500">{order.payment_method} · {order.payment_status}</td><td className="px-5 py-4 font-semibold text-ink">{formatINR(order.locked_total)}</td><td className="px-5 py-4"><StatusBadge status={displayStatus(order.status)} /></td><td className="px-5 py-4 text-right"><Link to={`/owner/orders/${order.id}?shop_id=${shopId}`} className="text-slate-400 hover:text-brand-700"><ArrowRight size={18} /></Link></td></tr>; }
function OrderCard({ order, shopId }) { return <Link to={`/owner/orders/${order.id}?shop_id=${shopId}`} className="block p-5 hover:bg-slate-50"><div className="flex items-start justify-between gap-3"><div><div className="font-semibold text-brand-700">{order.order_number}</div><div className="mt-1 text-xs text-slate-400">{formatDate(order.submitted_at)}</div></div><StatusBadge status={displayStatus(order.status)} /></div><div className="mt-4 font-medium text-ink">{order.customer_name}</div><div className="mt-1 text-sm text-slate-500">{order.order_files?.length ?? 0} document(s) · {formatINR(order.locked_total)}</div></Link>; }
function Loading() { return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>; }
function EmptyState({ title, body, action, to }) { return <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><ClipboardList className="mx-auto text-slate-300" size={32} /><h2 className="mt-4 font-semibold text-ink">{title}</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{body}</p>{action && <Link to={to} className="mt-5 inline-flex rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700">{action}</Link>}</div>; }
