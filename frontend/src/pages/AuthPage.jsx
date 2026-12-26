import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Chrome, Eye, EyeOff } from 'lucide-react';
import { BrandMark } from '../components/BrandMark.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

export function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { signIn, signUp, signInWithGoogle, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();

  async function submit(values) {
    setError('');
    setMessage('');
    try {
      if (isRegister) {
        const data = await signUp(values.email, values.password);
        if (data.session) navigate('/owner/setup');
        else setMessage('Account created. Verify your email, then sign in with this same email to finish setting up your shop.');
      } else {
        const data = await signIn(values.email, values.password);
        if (!data?.session) throw new Error('Sign-in did not create a session. Please try again.');
        const { data: currentUser } = await api.get('/auth/me');
        navigate(currentUser.memberships?.length ? (location.state?.from || '/owner') : '/owner/setup', { replace: true });
      }
    } catch (submitError) {
      setError(submitError.message || 'Something went wrong. Please try again.');
    }
  }

  async function continueWithGoogle() {
    setError('');
    setMessage('');
    try {
      await signInWithGoogle(isRegister ? '/owner/setup' : (location.state?.from || '/owner'));
    } catch (submitError) {
      setError(submitError.message || 'Google sign-in could not start. Please try again.');
    }
  }

  return <div className="grid min-h-screen bg-slate-50 lg:grid-cols-[0.9fr_1.1fr]">
    <div className="hidden bg-ink p-10 text-white lg:flex lg:flex-col lg:justify-between">
      <BrandMark />
      <div className="max-w-md"><div className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-brand-100">Print shop workspace</div><h1 className="text-4xl font-bold leading-tight">Your shop, ready for the next order.</h1><p className="mt-5 leading-7 text-slate-300">Create one secure owner account with email/password or Google. Use that same account whenever you return to manage your shop.</p></div>
      <div className="text-sm text-slate-400">Scan. Upload. Print.</div>
    </div>
    <div className="flex items-center justify-center p-6"><div className="w-full max-w-md">
      <Link to="/" className="mb-10 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-ink"><ArrowLeft size={16} /> Back to home</Link>
      <BrandMark />
      <h2 className="mt-10 text-3xl font-bold tracking-tight text-ink">{isRegister ? 'Create your owner account' : 'Welcome back'}</h2>
      <p className="mt-2 text-slate-500">{isRegister ? 'Register your shop with email/password or Google.' : 'Sign in with the same email or Google account you used before.'}</p>
      {!isConfigured && <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">Supabase is not configured yet. Add the frontend variables from <code>.env.example</code> before using authentication.</div>}
      {message && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</div>}
      {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      <button type="button" onClick={continueWithGoogle} disabled={!isConfigured || isSubmitting} className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-ink shadow-sm hover:border-brand-200 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"><Chrome size={18} className="text-brand-600" /> Continue with Google</button>
      <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-400"><span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" /></div>
      <form onSubmit={handleSubmit(submit)} className="space-y-5">
        <Field label="Email address" type="email" autoComplete="email" {...register('email', { required: true })} />
        <div><label className="mb-2 block text-sm font-medium text-slate-700">Password</label><div className="relative"><input type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} className="input pr-11" {...register('password', { required: true, minLength: 8 })} /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Toggle password visibility">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
        <button disabled={!isConfigured || isSubmitting} className="w-full rounded-xl bg-brand-600 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? 'Working…' : isRegister ? 'Create account' : 'Sign in'}</button>
      </form>
      <p className="mt-7 text-center text-sm text-slate-500">{isRegister ? 'Already have an account?' : 'Need an owner account?'} <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-brand-700 hover:text-brand-900">{isRegister ? 'Sign in' : 'Register a shop'}</Link></p>
    </div></div>
  </div>;
}

const Field = ({ label, ...props }) => <div><label className="mb-2 block text-sm font-medium text-slate-700">{label}</label><input className="input" {...props} /></div>;
