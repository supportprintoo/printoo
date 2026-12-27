import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CircleDollarSign, ClipboardList, LayoutDashboard, LogOut, Menu, QrCode, Settings2, Store, X } from 'lucide-react';
import { BrandMark } from './BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

const navigation = [
  { to: '/owner', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/owner/setup', label: 'Shop setup', icon: Store },
  { to: '/owner/pricing', label: 'Pricing', icon: CircleDollarSign },
  { to: '/owner/orders', label: 'Orders', icon: ClipboardList },
  { to: '/owner/qr', label: 'QR code', icon: QrCode }
];

export function AppShell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hasShop, setHasShop] = useState(false);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  useEffect(() => {
    api.get('/auth/me')
      .then(({ data }) => setHasShop(Boolean(data.memberships?.some((membership) => membership.role === 'owner' && membership.shops))))
      .catch(() => setHasShop(false));
  }, [location.pathname, user?.id]);

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  const onboarding = location.pathname === '/owner/setup';
  return <div className="dashboard-shell min-h-screen text-ink">
    {!onboarding && <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/80 bg-white/75 shadow-xl shadow-slate-900/5 backdrop-blur-2xl lg:block"><SidebarContent user={user} hasShop={hasShop} onSignOut={handleSignOut} /></aside>}
    {!onboarding && <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/80 bg-white/80 px-4 py-3 shadow-sm backdrop-blur-2xl lg:hidden"><Link to="/owner"><BrandMark compact /></Link><button onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm" aria-label="Open navigation"><Menu size={20} /></button></div>}
    {!onboarding && mobileOpen && <div className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)}><aside className="h-full w-[min(86vw,320px)] border-r border-white/80 bg-white p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="mb-8 flex items-center justify-between"><Link to="/owner"><BrandMark /></Link><button onClick={() => setMobileOpen(false)} className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500" aria-label="Close navigation"><X size={18} /></button></div><SidebarContent user={user} hasShop={hasShop} onSignOut={handleSignOut} /></aside></div>}
    <main className={onboarding ? '' : 'lg:pl-64'}><Outlet /></main>
  </div>;
}

function SidebarContent({ user, hasShop, onSignOut }) {
  const items = hasShop ? navigation.filter((item) => item.to !== '/owner/setup') : navigation;
  return <div className="flex h-full flex-col"><Link to="/owner" className="mb-10 hidden lg:inline-flex"><div className="rounded-2xl border border-slate-100 bg-white/80 px-3 py-2 shadow-sm"><BrandMark /></div></Link><nav className="space-y-1.5">{items.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={navClass}><Icon size={18} /> <span>{label}</span></NavLink>)}<span className="mt-3 flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300"><Settings2 size={18} /> More tools soon</span></nav><div className="mt-auto rounded-2xl border border-slate-100 bg-white/70 p-3 shadow-sm"><div className="mb-3 truncate text-xs text-slate-500">{user?.email}</div><button onClick={onSignOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"><LogOut size={18} /> Sign out</button></div></div>;
}

function navClass({ isActive }) { return `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition duration-200 ${isActive ? 'bg-gradient-to-r from-brand-50 to-cyan-50 text-brand-700 shadow-sm ring-1 ring-brand-100' : 'text-slate-600 hover:-translate-y-0.5 hover:bg-slate-50 hover:text-ink'}`; }
