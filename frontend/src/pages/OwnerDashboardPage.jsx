import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Check, Clock3, LoaderCircle, Printer, Store } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { formatINR, getPrimaryShop } from '../services/owner.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

export function OwnerDashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [shop, setShop] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  useEffect(() => {
    let active = true;
    let refreshTimer;
    const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

    async function resolveShop() {
      if (location.state?.onboardingComplete && location.state.shop) return location.state.shop;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const currentShop = await getPrimaryShop();
        if (currentShop) return currentShop;
        if (attempt < 3) await wait(300 * (attempt + 1));
      }
      return null;
    }

    async function loadOrders(shopId, retries = 2) {
      try {
        const { data } = await api.get(`/owner/orders?shop_id=${shopId}&limit=100`);
        if (active) {
          setOrders(data.orders ?? []);
          setError('');
          setLastSyncedAt(new Date());
        }
      } catch (loadError) {
        if (retries > 0) { await wait(500); return loadOrders(shopId, retries - 1); }
        if (active) setError(loadError.response?.data?.error?.message || 'Unable to load dashboard data.');
      }
    }

    async function load() {
      try {
        const currentShop = await resolveShop();
        if (!active) return;
        setShop(currentShop);
        if (currentShop) {
          await loadOrders(currentShop.id);
          refreshTimer = window.setInterval(() => {
            if (document.visibilityState === 'visible') loadOrders(currentShop.id, 0);
          }, 5000);
        }
      } catch (loadError) {
        if (active) setError(loadError.response?.data?.error?.message || loadError.message || 'Unable to load dashboard data.');
      } finally { setLoading(false); }
    }
    load();
    return () => { active = false; if (refreshTimer) window.clearInterval(refreshTimer); };
  }, [location.state]);

  if (loading) return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>;
  if (!shop && error) return <OwnerLoadError message={error} />;
  if (!shop) return <div className="mx-auto max-w-5xl px-6 py-10 lg:px-10"><div className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">Owner workspace</div><h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Good to see you.</h1><div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><Store className="text-brand-600" /><h2 className="mt-4 font-semibold text-ink">Finish setting up your shop</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">Create your shop profile, pricing and payment receiving details to open your dashboard.</p><Link to="/owner/setup" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700">Start setup <ArrowRight size={16} /></Link></div></div>;

  const today = new Date().toDateString();
  const todayOrders = orders.filter((order) => new Date(order.submitted_at).toDateString() === today);
  const activeOrders = orders.filter((order) => ['new', 'accepted', 'printing', 'ready'].includes(order.status));
  const completedOrders = orders.filter((order) => order.status === 'completed').length;
  const printedPages = todayOrders.reduce((sum, order) => {
    const pagesByFile = new Map((order.order_files ?? []).map((file) => [file.id, Number(file.page_count ?? 1)]));
    return sum + (order.order_items ?? []).reduce((itemSum, item) => itemSum + Number(item.copies ?? 0) * (pagesByFile.get(item.order_file_id) ?? 1), 0);
  }, 0);

  return <div className="mx-auto max-w-7xl px-6 py-10 lg:px-10">
    <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4"><div><div className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">{shop.name}</div><h1 className="mt-2 text-4xl font-black tracking-[-0.04em] text-ink">Dashboard</h1><div className="mt-3 flex items-center gap-2 text-sm text-slate-500"><span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" /></span>Live order activity{lastSyncedAt && <span>· synced {lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}</div></div><Link to="/owner/orders?view=active" className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700">View active orders <ArrowRight size={17} /></Link></div>
    {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4"><Stat delay="0ms" icon={<Clock3 />} label="Orders today" value={todayOrders.length} note={`${orders.filter((order) => order.status === 'new').length} new`} /><Stat delay="70ms" icon={<Printer />} label="Active print orders" value={activeOrders.length} note="New, accepted, printing or ready" /><Stat delay="140ms" icon={<Check />} label="Past prints" value={completedOrders} note="Completed orders" /><Stat delay="210ms" icon={<Printer />} label="Pages printed today" value={printedPages} note="Copies × detected pages" /></div>
    <div className="mt-8 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-ink">Latest orders</h2><p className="mt-1 text-sm text-slate-500">Stay on top of the newest customer requests.</p></div><Link to="/owner/orders" className="text-sm font-semibold text-brand-700">All orders</Link></div><div className="mt-5 space-y-2">{orders.slice(0, 5).map((order) => <Link key={order.id} to={`/owner/orders/${order.id}?shop_id=${shop.id}`} className="group flex items-center justify-between gap-3 rounded-2xl p-3 transition hover:-translate-y-0.5 hover:bg-slate-50"><div className="min-w-0"><div className="truncate text-sm font-semibold text-ink">{order.order_number}</div><div className="mt-1 truncate text-xs text-slate-400">{order.customer_name} · {order.order_files?.length ?? 0} document(s)</div></div><div className="flex shrink-0 items-center gap-3"><StatusBadge status={order.status} /><span className="text-sm font-semibold text-ink">{formatINR(order.locked_total)}</span><ArrowRight size={15} className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand-600" /></div></Link>)}{orders.length === 0 && <div className="rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">No orders yet. Your customer QR flow is ready for its first submission.</div>}</div></section><section className="rounded-3xl bg-ink p-6 text-white shadow-soft"><div className="grid h-10 w-10 place-items-center rounded-xl bg-white/10"><Activity size={19} /></div><h2 className="mt-5 text-xl font-semibold">Shop controls</h2><p className="mt-2 text-sm leading-6 text-slate-300">Manage pricing, payments and your customer QR from one place.</p><div className="mt-6 space-y-2"><Link to="/owner/pricing" className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-medium hover:bg-white/15"><span>Price edit</span><ArrowRight size={16} /></Link><Link to="/owner/payment" className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-medium hover:bg-white/15"><span>Payment details</span><ArrowRight size={16} /></Link><Link to="/owner/qr" className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-medium hover:bg-white/15"><span>Shop QR code</span><ArrowRight size={16} /></Link></div></section></div>
    <p className="mt-8 text-xs text-slate-400">Signed in as {user?.email}. The queue refreshes automatically while this dashboard is open.</p>
  </div>;
}

function Stat({ icon, label, value, note, delay }) { return <div className="animate-fade-up rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl" style={{ animationDelay: delay }}><div className="flex items-center justify-between"><div className="text-sm font-medium text-slate-500">{label}</div><div className="text-brand-600">{icon}</div></div><div className="mt-5 text-3xl font-black tracking-tight text-ink">{value}</div><div className="mt-1 text-xs text-slate-400">{note}</div></div>; }
function OwnerLoadError({ message }) { return <div className="mx-auto max-w-3xl px-6 py-12 lg:px-10"><div className="rounded-3xl border border-red-200 bg-white p-8 shadow-soft"><div className="text-sm font-semibold uppercase tracking-[0.16em] text-red-600">Workspace unavailable</div><h1 className="mt-3 text-2xl font-black text-ink">We couldn’t load your shop.</h1><p className="mt-2 text-sm leading-6 text-slate-600">{message}</p><button onClick={() => window.location.reload()} className="mt-6 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white">Retry</button></div></div>; }
