import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, Lock, Mail, Sparkles, ArrowRight, ShieldCheck, CalendarClock, BarChart3 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Button from '../components/common/Button.jsx';
import { Field, Input } from '../components/common/Form.jsx';

const HIGHLIGHTS = [
  { icon: CalendarClock, title: 'Plan every semester', text: 'Timetable, deadlines, study sessions and reminders in one place.' },
  { icon: BarChart3, title: 'Track your progress', text: 'Grades, credits and completion analytics from Year 1 to Year 4.' },
  { icon: ShieldCheck, title: 'Private by design', text: 'Single-student app with session auth, CSRF protection and manual payment checks.' },
];

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const submit = async (event) => {
    event.preventDefault();
    setErrors({});
    if (!email.trim() || !password) {
      setErrors({
        ...(email.trim() ? {} : { email: 'Email is required.' }),
        ...(password ? {} : { password: 'Password is required.' }),
      });
      return;
    }
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      const target = location.state?.from || '/';
      navigate(target, { replace: true });
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left: brand panel */}
      <div className="relative hidden overflow-hidden border-r border-white/8 lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-violet-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-sky-500/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-500/30 to-indigo-500/10 text-violet-200">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <p className="text-base font-semibold text-white">University Hub</p>
            <p className="text-xs text-slate-400">Personal Academic Management System</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200">
            <Sparkles className="h-3 w-3" /> Year 1 → Year 4 academic OS
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white">
            Your whole <span className="text-gradient">university life</span>, organised.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Schedule classes, track assignments and grades, manage group work, projects, tuition records and daily study plans — all in one calm, futuristic dashboard.
          </p>

          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="mt-0.5 rounded-xl border border-white/10 bg-white/5 p-2 text-violet-300">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-100">{title}</p>
                  <p className="text-xs text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] text-slate-500">Built for one student — your data stays on your own PostgreSQL server.</p>
      </div>

      {/* Right: login form */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-500/30 to-indigo-500/10 text-violet-200">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold text-white">University Hub</p>
              <p className="text-xs text-slate-400">Personal Academic Management</p>
            </div>
          </div>

          <div className="glass-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold text-white">Sign in</h2>
            <p className="mt-1 text-sm text-slate-400">Use your student account to open the dashboard.</p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field label="Email" htmlFor="login-email" error={errors.email} required>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    placeholder="student@universityhub.local"
                    className="pl-9"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    error={errors.email}
                  />
                </div>
              </Field>

              <Field label="Password" htmlFor="login-password" error={errors.password} required>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••••"
                    className="pl-9"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    error={errors.password}
                  />
                </div>
              </Field>

              <Button type="submit" loading={busy} className="w-full" size="lg">
                {busy ? 'Signing in…' : 'Sign in'}
                {!busy ? <ArrowRight className="h-4 w-4" /> : null}
              </Button>
            </form>

            <div className="mt-6 rounded-xl border border-white/8 bg-white/3 px-4 py-3 text-xs leading-relaxed text-slate-400">
              <span className="font-medium text-slate-300">Demo account (after running the seed):</span>
              <br />
              student@universityhub.local · UniversityHub2026!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}