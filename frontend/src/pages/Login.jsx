import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, Lock, Mail, Sparkles, ArrowRight, ShieldCheck, CalendarClock, BarChart3 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Button from '../components/common/Button.jsx';
import { Field, Input } from '../components/common/Form.jsx';

const HIGHLIGHTS = [
  { icon: CalendarClock, title: 'រៀបចំផែនការគ្រប់ឆមាស', text: 'កាលវិភាគ កាលបរិច្ឆេទផុតកំណត់ វគ្គសិក្សា និងការរំលឹកនៅកន្លែងតែមួយ។' },
  { icon: BarChart3, title: 'តាមដានវឌ្ឍនភាពរបស់អ្នក', text: 'ពិន្ទុ ក្រេឌីត និងការវិភាគការបញ្ចប់ការងារពីឆ្នាំទី 1 ដល់ឆ្នាំទី 4។' },
  { icon: ShieldCheck, title: 'ឯកជនភាពជាអាទិភាព', text: 'កម្មវិធីសម្រាប់និស្សិតម្នាក់ជាមួយការផ្ទៀងផ្ទាត់សម័យប្រជុំ ការការពារ CSRF និងការផ្ទៀងផ្ទាត់ការបង់ប្រាក់ដោយដៃ។' },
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
        ...(email.trim() ? {} : { email: 'តម្រូវឱ្យបញ្ចូលអ៊ីមែល។' }),
        ...(password ? {} : { password: 'តម្រូវឱ្យបញ្ចូលពាក្យសម្ងាត់។' }),
      });
      return;
    }
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`សូមស្វាគមន៍ការត្រឡប់មកវិញ ${user.name.split(' ')[0]}!`);
      const target = location.state?.from || '/';
      navigate(target, { replace: true });
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'ការចូលប្រព័ន្ធបានបរាជ័យ។');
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
            <p className="text-xs text-slate-400">ប្រព័ន្ធគ្រប់គ្រងការសិក្សាផ្ទាល់ខ្លួន</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200">
            <Sparkles className="h-3 w-3" /> ប្រព័ន្ធសិក្សា ឆ្នាំទី 1 → ឆ្នាំទី 4
          </p>
          <h1 className="text-4xl font-semibold leading-snug tracking-tight text-white">
            រៀបចំ<span className="text-gradient">ជីវិតសាកលវិទ្យាល័យ</span>ទាំងមូលរបស់អ្នកឱ្យមានរបៀប។
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            រៀបចំកាលវិភាគរៀន តាមដានកិច្ចការ និងពិន្ទុ គ្រប់គ្រងការងារក្រុម គម្រោង កំណត់ត្រាថ្លៃសិក្សា និងផែនការសិក្សាប្រចាំថ្ងៃ — ទាំងអស់នៅក្នុងផ្ទាំងគ្រប់គ្រងតែមួយដ៏ស្រស់ស្អាត និងទំនើប។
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

        <p className="relative text-[11px] text-slate-500">បង្កើតឡើងសម្រាប់និស្សិតម្នាក់ — ទិន្នន័យរបស់អ្នកត្រូវបានរក្សាទុកក្នុងម៉ាស៊ីនបម្រើ PostgreSQL ផ្ទាល់ខ្លួនរបស់អ្នក។</p>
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
              <p className="text-xs text-slate-400">ប្រព័ន្ធគ្រប់គ្រងការសិក្សាផ្ទាល់ខ្លួន</p>
            </div>
          </div>

          <div className="glass-card p-6 sm:p-8">
            <h2 className="text-xl font-semibold text-white">ចូលប្រព័ន្ធ</h2>
            <p className="mt-1 text-sm text-slate-400">ប្រើប្រាស់គណនីនិស្សិតរបស់អ្នកដើម្បីបើកផ្ទាំងគ្រប់គ្រង។</p>

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              <Field label="អ៊ីមែល" htmlFor="login-email" error={errors.email} required>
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

              <Field label="ពាក្យសម្ងាត់" htmlFor="login-password" error={errors.password} required>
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
                {busy ? 'កំពុងចូលប្រព័ន្ធ…' : 'ចូលប្រព័ន្ធ'}
                {!busy ? <ArrowRight className="h-4 w-4" /> : null}
              </Button>
            </form>

            <div className="mt-6 rounded-xl border border-white/8 bg-white/3 px-4 py-3 text-xs leading-relaxed text-slate-400">
              <span className="font-medium text-slate-300">គណនីសាកល្បង (បន្ទាប់ពីដំណើរការ seed)៖</span>
              <br />
              student@universityhub.local · UniversityHub2026!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}