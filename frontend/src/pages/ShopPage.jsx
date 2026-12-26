import { useEffect, useState } from 'react';
import { AlertCircle, MapPin, Phone, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';

export function ShopPage() {
  const { slug } = useParams();
  const [shop, setShop] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/shops/${slug}`).then(({ data }) => setShop(data.shop)).catch((requestError) => setError(requestError.response?.data?.error?.message || 'Shop not found.')); }, [slug]);
  if (error) return <div className="grid min-h-screen place-items-center p-6"><div className="text-center"><AlertCircle className="mx-auto text-red-500" /><h1 className="mt-4 text-xl font-bold text-ink">{error}</h1><Link to="/" className="mt-4 inline-block text-sm font-semibold text-brand-700">Back to Printoo</Link></div></div>;
  if (!shop) return <div className="grid min-h-screen place-items-center text-slate-500">Loading shop…</div>;
  return <div className="min-h-screen bg-slate-50"><header className="border-b border-slate-200 bg-white px-6 py-5"><div className="mx-auto flex max-w-xl items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-600 text-white"><Printer size={21} /></div><div><div className="font-bold text-ink">{shop.name}</div><div className="text-xs uppercase tracking-[0.14em] text-slate-400">Printoo shop</div></div></div></header><main className="mx-auto max-w-xl px-6 py-10"><div className="rounded-3xl bg-white p-6 shadow-soft sm:p-8"><h1 className="text-3xl font-bold tracking-tight text-ink">Ready when you are.</h1><p className="mt-3 leading-7 text-slate-500">Upload your documents, choose your print settings and get an estimate before you submit.</p><div className="mt-7 space-y-3 text-sm text-slate-600">{shop.address && <div className="flex gap-3"><MapPin size={18} className="text-brand-600" />{shop.address}</div>}{shop.phone && <div className="flex gap-3"><Phone size={18} className="text-brand-600" />{shop.phone}</div>}</div><Link to={`/shop/${shop.slug}/order`} className="mt-8 block w-full rounded-xl bg-brand-600 px-4 py-3.5 text-center text-sm font-semibold text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700">Start printing</Link><p className="mt-3 text-center text-xs text-slate-400">Choose a 2, 4, 5, 7 or 10 minute document auto-delete timer during upload. You can also delete documents manually from your tracking page.</p></div></main></div>;
}
