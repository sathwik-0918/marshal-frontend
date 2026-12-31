import { useEffect, useRef, useState } from 'react';
import { Busy } from '../components/ui/Busy'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, MailCheck, User } from 'lucide-react';
import AuthLayout from '../components/ui/AuthLayout';
import { request } from '../lib/request';
import { remembered, signedIn, useAuth } from '../lib/auth';
import Loader from '../components/ui/Loader';

const GOOGLE_PROBLEMS = {
  google_cancelled: 'Google sign-in was cancelled.',
  google_expired: 'That took too long. Please choose Google again.',
  google_email: 'Google cannot confirm that this address is yours. Create an account with your email instead.',
  google_other: 'This email is linked to a different Google account. Sign in with your password.',
  google_failed: 'Google sign-in did not work. Please try again.',
  google_off: 'Google sign-in is not set up here.',
};

const TEXT = {
  signin: ['Welcome back', 'Sign in to your timetables.', 'Sign in'],
  signup: ['Create your account', 'We email a code to check the address is yours.', 'Send my code'],
  forgot: ['Set a new password', 'We email a code, then you choose a new password.', 'Send my code'],
  verify: ['Check your email', '', 'Confirm and continue'],
};

const post = (path, body) => request(`/api/auth/${path}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}, { timeout: 100000 });

function Field({ icon: Icon, label, right, ...input }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-mist">{label}</span>
      <span className="flex items-center gap-2 rounded-lg border border-border bg-panel-raised px-3 transition focus-within:border-amber focus-within:shadow-[0_0_0_3px_rgb(227_167_46/0.18)]">
        <Icon size={16} className="shrink-0 text-mist" />
        <input {...input} required className="min-h-11 w-full min-w-0 bg-transparent text-sm text-chalk outline-none placeholder:text-mist/60" />
        {right}
      </span>
    </label>
  );
}

// Length matters far more than symbols, so the bar rewards longer passwords.
function Strength({ value, min }) {
  const length = [...value].length;
  const score = length < min ? 1 : length < min + 3 ? 2 : length < min + 8 ? 3 : 4;
  const words = ['', `At least ${min} characters`, 'Good', 'Strong', 'Very strong'];
  const colour = ['', 'bg-critical', 'bg-amber', 'bg-success', 'bg-success'][score];
  if (!value) return <p className="text-[11px] text-mist">Tip: three or four unrelated words are easy to remember and hard to guess.</p>;
  return (
    <div>
      <div className="flex gap-1">{[1, 2, 3, 4].map((n) => <span key={n} className={`h-1 flex-1 rounded-full transition-colors ${n <= score ? colour : 'bg-border'}`} />)}</div>
      <p className="mt-1 text-[11px] text-mist">{words[score]}</p>
    </div>
  );
}

export default function AuthPage({ start }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState(start);
  const [purpose, setPurpose] = useState('signup');
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(GOOGLE_PROBLEMS[params.get('error')] || '');
  const [note, setNote] = useState('');
  const [ways, setWays] = useState({ google: false, email: true, minPassword: 15 });
  const [wait, setWait] = useState(0);
  const codeBox = useRef(null);
  const from = location.state?.from || '/app';

  useEffect(() => { request('/api/auth/options', {}, { timeout: 70000 }).then(setWays).catch(() => {}); }, []);
  useEffect(() => { setMode(start); setError((e) => (params.get('error') ? e : '')); }, [start, params]);
  useEffect(() => { if (mode === 'verify') codeBox.current?.focus(); }, [mode]);
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (isSignedIn) return <Navigate to={from} replace />;
  // Someone who signed in here before: wait for the check instead of asking for the password again.
  if (!isLoaded && remembered()) return <Loader text="Signing you in" />;

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const go = (next) => { setMode(next); setError(''); setNote(''); setForm((f) => ({ ...f, password: '', code: '' })); };
  const run = async (work) => {
    setBusy(true); setError('');
    try { await work(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const sendCode = (kind) => run(async () => {
    const { message } = kind === 'signup'
      ? await post('signup/start', { name: form.name, email: form.email, password: form.password })
      : await post('reset/start', { email: form.email });
    setPurpose(kind); setMode('verify'); setNote(message); setWait(60);
  });
  const finish = (path, body) => run(async () => {
    const { user } = await post(path, body);
    signedIn(user);
    navigate(from, { replace: true });
  });
  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    if (mode === 'signin') finish('login', { email: form.email, password: form.password });
    else if (mode === 'signup') sendCode('signup');
    else if (mode === 'forgot') sendCode('reset');
    else finish(purpose === 'signup' ? 'signup/verify' : 'reset/verify', { email: form.email, code: form.code, password: form.password });
  };

  const [title, subtitle, action] = TEXT[mode];
  const needsNewPassword = mode === 'signup' || (mode === 'verify' && purpose === 'reset');
  const emailOff = !ways.email && mode !== 'signin';
  const eye = (
    <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="-mr-2 flex h-11 w-11 items-center justify-center text-mist hover:text-chalk">
      {show ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  );

  return (
    <AuthLayout>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-panel/90 p-5 shadow-2xl shadow-black/40 backdrop-blur sm:p-7">
        {(mode === 'signin' || mode === 'signup') && (
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-ink p-1">
            {[['signin', '/sign-in', 'Sign in'], ['signup', '/sign-up', 'New account']].map(([id, to, label]) => (
              <Link key={id} to={to} state={location.state} replace aria-current={mode === id ? 'page' : undefined}
                className={`flex min-h-10 items-center justify-center rounded-lg text-sm font-medium transition ${mode === id ? 'bg-amber text-ink' : 'text-mist hover:text-chalk'}`}>{label}</Link>
            ))}
          </div>
        )}

        <div key={mode} className="rise">
          {mode === 'verify' && <MailCheck size={28} className="mb-2 text-amber" />}
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-mist">{mode === 'verify' ? <>Enter the 6-digit code sent to <b className="break-all text-chalk">{form.email}</b>.</> : subtitle}</p>

          {ways.google && (mode === 'signin' || mode === 'signup') && (
            <>
              <a href={`/api/auth/google/start?next=${encodeURIComponent(from)}`} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-chalk text-sm font-semibold text-ink transition hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98]">
                <span aria-hidden="true" className="text-base font-bold">G</span> Continue with Google
              </a>
              <div className="my-4 flex items-center gap-3 text-[11px] text-mist"><span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" /></div>
            </>
          )}

          {emailOff ? (
            <p className="mt-4 rounded-lg border border-border bg-panel-raised p-3 text-sm text-mist">
              Email codes are not set up on this server yet. {ways.google ? 'Use "Continue with Google".' : 'Ask the organiser to create your account.'}
            </p>
          ) : (
            <form onSubmit={submit} className="mt-4 space-y-3">
              {mode === 'signup' && <Field icon={User} label="Your name" autoComplete="name" value={form.name} onChange={set('name')} maxLength={80} />}
              {mode !== 'verify' && <Field icon={Mail} label="Email" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={set('email')} placeholder="you@college.edu" />}
              {mode === 'verify' && (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-mist">6-digit code</span>
                  <input ref={codeBox} required value={form.code} inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                    onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, '') })}
                    className="min-h-14 w-full rounded-lg border border-border bg-panel-raised text-center text-2xl tracking-[0.5em] text-chalk outline-none focus:border-amber" />
                </label>
              )}
              {(mode === 'signin' || needsNewPassword) && (
                <>
                  <Field icon={Lock} label={needsNewPassword && mode === 'verify' ? 'New password' : 'Password'} type={show ? 'text' : 'password'} right={eye}
                    autoComplete={needsNewPassword ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
                  {needsNewPassword && <Strength value={form.password} min={ways.minPassword} />}
                </>
              )}
              {error && <p role="alert" className="rounded-lg border border-critical/50 bg-critical/10 px-3 py-2 text-sm text-chalk">{error}</p>}
              {note && !error && <p role="status" className="text-xs text-mist">{note}</p>}
              <button type="submit" disabled={busy || (mode === 'verify' && form.code.length !== 6)} className="btn-glow flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-amber text-sm font-semibold text-ink transition active:scale-[0.98] disabled:opacity-60">
                <Busy on={busy} label="One moment">{action} <ArrowRight size={16} /></Busy>
              </button>
            </form>
          )}
          {emailOff && error && <p role="alert" className="mt-3 text-sm text-critical">{error}</p>}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            {mode === 'signin' && <button type="button" onClick={() => go('forgot')} className="min-h-11 text-mist underline-offset-4 hover:text-amber hover:underline">Forgot password, or used this site before?</button>}
            {(mode === 'forgot' || mode === 'verify') && <button type="button" onClick={() => go(start)} className="flex min-h-11 items-center gap-1 text-mist hover:text-chalk"><ArrowLeft size={14} /> Back</button>}
            {mode === 'verify' && (purpose === 'signup'
              ? <button type="button" onClick={() => go('signup')} className="min-h-11 text-mist hover:text-amber">Send a new code</button>
              : <button type="button" disabled={wait > 0 || busy} onClick={() => sendCode('reset')} className="min-h-11 text-mist hover:text-amber disabled:opacity-60">{wait ? `Send again in ${wait}s` : 'Send again'}</button>)}
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
