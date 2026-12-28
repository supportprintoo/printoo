import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Banknote, ChevronLeft, ChevronRight, CircleDollarSign, ClipboardList, LayoutDashboard, LogOut, Menu, Printer, QrCode, Settings2, Trash2, X } from 'lucide-react';
import { BrandMark } from './BrandMark.jsx';
import { DeleteAccountModal } from './DeleteAccountModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const navigation = [
  { to: '/owner', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/owner/orders?view=active', label: 'Active orders', icon: ClipboardList },
  { to: '/owner/pricing', label: 'Price edit', icon: CircleDollarSign },
  { to: '/owner/qr', label: 'QR code', icon: QrCode },
  { to: '/owner/payment', label: 'Payment details', icon: Banknote },
  { to: '/owner/printers', label: 'Printers', icon: Printer },
  { to: '/owner/shop', label: 'Edit shop details', icon: Settings2 }
];

export function AppShell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem('printoo-sidebar-collapsed') === '1');

  useEffect(() => setMobileOpen(false), [location.pathname, location.search]);
  useEffect(() => { window.localStorage.setItem('printoo-sidebar-collapsed', sidebarCollapsed ? '1' : '0'); }, [sidebarCollapsed]);

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  async function handleAccountDeleted() {
    await signOut();
    setDeleteAccountOpen(false);
    navigate('/auth', { replace: true });
  }

  const onboarding = location.pathname === '/owner/setup';
  return <div className="dashboard-shell min-h-screen text-ink">
    {!onboarding && <aside className={`fixed inset-y-0 left-0 z-30 hidden border-r border-white/80 bg-white/75 shadow-xl shadow-slate-900/5 backdrop-blur-2xl transition-[width] duration-300 lg:block ${sidebarCollapsed ? 'w-[88px]' : 'w-64'}`}><SidebarContent user={user} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((value) => !value)} onSignOut={handleSignOut} onDeleteAccount={() => setDeleteAccountOpen(true)} /></aside>}
    {!onboarding && <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/80 bg-white/80 px-4 py-3 shadow-sm backdrop-blur-2xl lg:hidden"><Link to="/owner"><BrandMark compact /></Link><button onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm" aria-label="Open navigation"><Menu size={20} /></button></div>}
    {!onboarding && mobileOpen && <div className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)}><aside className="h-full w-[min(86vw,320px)] border-r border-white/80 bg-white p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}><div className="mb-8 flex items-center justify-between"><Link to="/owner"><BrandMark /></Link><button onClick={() => setMobileOpen(false)} className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500" aria-label="Close navigation"><X size={18} /></button></div><SidebarContent user={user} onSignOut={handleSignOut} onDeleteAccount={() => setDeleteAccountOpen(true)} /></aside></div>}
    <main className={onboarding ? '' : sidebarCollapsed ? 'lg:pl-[88px] transition-[padding] duration-300' : 'lg:pl-64 transition-[padding] duration-300'}><Outlet /></main>
    <DeleteAccountModal open={deleteAccountOpen} onClose={() => setDeleteAccountOpen(false)} onDeleted={handleAccountDeleted} />
  </div>;
}

function SidebarContent({ user, collapsed = false, onToggle, onSignOut, onDeleteAccount }) {
  return <div className={`flex h-full flex-col ${collapsed ? 'items-center p-3' : 'p-4'}`}>
    <div className={`mb-8 flex w-full items-center ${collapsed ? 'justify-center' : 'justify-between'}`}><Link to="/owner" className="inline-flex max-w-full"><div className={`overflow-hidden rounded-2xl border border-slate-100 bg-white/80 py-2 shadow-sm ${collapsed ? 'w-[72px] px-1' : 'px-3'}`}>{collapsed ? <BrandMark compact /> : <BrandMark />}</div></Link>{onToggle && <button onClick={onToggle} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-ink" aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'} title={collapsed ? 'Show sidebar' : 'Hide sidebar'}>{collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}</button>}</div>
    <nav className="w-full space-y-1.5">{navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} title={collapsed ? label : undefined} className={({ isActive }) => navClass({ isActive, collapsed })}><Icon size={18} /> {!collapsed && <span>{label}</span>}</NavLink>)}</nav>
    <div className={`mt-auto w-full rounded-2xl border border-slate-100 bg-white/70 p-3 shadow-sm ${collapsed ? 'px-1' : ''}`}>{!collapsed && <div className="mb-3 truncate text-xs text-slate-500">{user?.email}</div>}<button onClick={onSignOut} title={collapsed ? 'Sign out' : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600 ${collapsed ? 'justify-center' : ''}`}><LogOut size={18} />{!collapsed && <span>Sign out</span>}</button><button onClick={onDeleteAccount} title={collapsed ? 'Delete shop account' : undefined} className={`mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50 hover:text-red-700 ${collapsed ? 'justify-center' : ''}`}><Trash2 size={18} />{!collapsed && <span>Delete shop account</span>}</button></div>
  </div>;
}

function navClass({ isActive, collapsed }) { return `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition duration-200 ${collapsed ? 'justify-center' : ''} ${isActive ? 'bg-gradient-to-r from-brand-50 to-cyan-50 text-brand-700 shadow-sm ring-1 ring-brand-100' : 'text-slate-600 hover:-translate-y-0.5 hover:bg-slate-50 hover:text-ink'}`; }
