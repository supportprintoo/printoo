import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Chrome, Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

export function AuthPage() {
  const { signIn, signUp, signInWithGoogle, isConfigured, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const routeMode = searchParams.get('mode') || (location.pathname === '/register' ? 'register' : 'login');
  const isRegister = routeMode === 'register';
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();

  function setMode(nextMode) {
    setError('');
    setMessage('');
    setSearchParams(nextMode === 'register' ? { mode: 'register' } : {}, { replace: true });
  }

  async function routeAfterAuth() {
    const { data: currentUser } = await api.get('/auth/me');
    sessionStorage.removeItem('printoo-google-auth-pending');
    navigate(currentUser.memberships?.length ? (location.state?.from || '/owner') : '/owner/setup', { replace: true });
  }

  useEffect(() => {
    if (loading || !user || sessionStorage.getItem('printoo-google-auth-pending') !== '1') return undefined;
    let active = true;
    routeAfterAuth().catch((authError) => {
      if (active) {
        sessionStorage.removeItem('printoo-google-auth-pending');
        setError(authError.response?.data?.error?.message || 'We could not load your Printoo workspace yet. Please try again.');
        setGoogleLoading(false);
      }
    });
    return () => { active = false; };
  }, [loading, user]);

  async function submit(values) {
    setError('');
    setMessage('');
    try {
      if (isRegister) {
        const data = await signUp(values.email, values.password);
        if (data.session) navigate('/owner/setup', { replace: true });
        else setMessage('Account created. Verify your email, then return here and sign in with the same email.');
      } else {
        const data = await signIn(values.email, values.password);
        if (!data?.session) throw new Error('Sign-in did not create a session. Please try again.');
        await routeAfterAuth();
      }
    } catch (submitError) {
      setError(submitError.response?.data?.error?.message || submitError.message || 'Something went wrong. Please try again.');
    }
  }

  async function continueWithGoogle() {
    setError('');
    setMessage('');
    setGoogleLoading(true);
    try {
      // Keep the existing Supabase allowlisted callback. Existing owners are
      // redirected from onboarding to the dashboard; new owners continue setup.
      await signInWithGoogle('/owner/setup');
    } catch (submitError) {
      sessionStorage.removeItem('printoo-google-auth-pending');
      setGoogleLoading(false);
      setError(submitError.message || 'Google sign-in could not start. Please try again.');
    }
  }

  return <div className="grid min-h-screen bg-slate-50 lg:grid-cols-[0.9fr_1.1fr]">
    <div className="hidden bg-ink p-10 text-white lg:flex lg:flex-col lg:justify-between">
      <BrandMark />
      <div className="max-w-md"><div className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-brand-100">Print shop workspace</div><h1 className="text-4xl font-bold leading-tight">Your shop, ready for the next order.</h1><p className="mt-5 leading-7 text-slate-300">Create one secure Printoo owner account with email/password or Google. Use that same account whenever you return to manage your shop.</p></div>
      <div className="text-sm text-slate-400">Scan. Upload. Print securely.</div>
    </div>
    <div className="flex items-center justify-center p-6"><div className="w-full max-w-md">
      <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-ink"><ArrowLeft size={16} /> Back to home</Link>
      <BrandMark />
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"><div className="grid grid-cols-2 gap-1"><button type="button" onClick={() => setMode('login')} className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${!isRegister ? 'bg-ink text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50'}`}>Sign in</button><button type="button" onClick={() => setMode('register')} className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${isRegister ? 'bg-ink text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50'}`}>Create account</button></div></div>
      <h2 className="mt-8 text-3xl font-bold tracking-tight text-ink">{isRegister ? 'Create your Printoo workspace' : 'Welcome back to Printoo'}</h2>
      <p className="mt-2 text-slate-500">{isRegister ? 'Set up your owner account, then create your shop in a few guided steps.' : 'Sign in with the same email or Google account you used before.'}</p>
      {!isConfigured && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">Supabase is not configured yet. Add the frontend variables from <code>.env.example</code> before using authentication.</div>}
      {message && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</div>}
      {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      <button type="button" onClick={continueWithGoogle} disabled={!isConfigured || isSubmitting || googleLoading} className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-ink shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60">{googleLoading ? <LoaderCircle size={18} className="animate-spin text-brand-600" /> : <Chrome size={18} className="text-brand-600" />}{googleLoading ? 'Connecting to Google…' : 'Continue with Google'}</button>
      <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-400"><span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" /></div>
      <form onSubmit={handleSubmit(submit)} className="space-y-5">
        <Field label="Email address" type="email" autoComplete="email" {...register('email', { required: true })} />
        <div><label className="mb-2 block text-sm font-medium text-slate-700">Password</label><div className="relative"><input type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} className="input pr-11" {...register('password', { required: true, minLength: 8 })} /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Toggle password visibility">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
        <button disabled={!isConfigured || isSubmitting || googleLoading} className="w-full rounded-xl bg-brand-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? 'Working…' : isRegister ? 'Create account' : 'Sign in'}</button>
      </form>
      <div className="mt-7 flex items-center justify-center gap-2 text-center text-xs text-slate-400"><ShieldCheck size={15} className="text-emerald-500" /> Secure authentication by Supabase</div>
    </div></div>
  </div>;
}

const Field = ({ label, ...props }) => <div><label className="mb-2 block text-sm font-medium text-slate-700">{label}</label><input className="input" {...props} /></div>;
