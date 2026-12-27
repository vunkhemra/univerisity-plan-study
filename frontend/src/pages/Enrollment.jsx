import { useMemo, useState } from 'react';
import {
  Wallet,
  Plus,
  Pencil,
  Trash2,
  Receipt,
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  CalendarDays,
  Landmark,
  Link2,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  Info,
  Paperclip,
  BadgeCheck,
} from 'lucide-react';
import {
  academicYearsApi,
  enrollmentsApi,
  subjectsApi,
  transactionsApi,
} from '../services/resources.js';
import { useAsync } from '../hooks/useAsync.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Card, { CardHeader } from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Modal from '../components/common/Modal.jsx';
import Badge, { StatusBadge } from '../components/common/Badge.jsx';
import ProgressBar from '../components/common/ProgressBar.jsx';
import AttachmentsPanel from '../components/common/AttachmentsPanel.jsx';
import StatCard from '../components/common/StatCard.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import { Field, Input, Select, Textarea } from '../components/common/Form.jsx';
import { VERIFICATION_STATUSES, YEAR_STATUSES } from '../utils/constants.js';
import { formatDate, formatCurrency, toDateInput } from '../utils/date.js';

const VERIFY_ICON = {
  pending: ShieldQuestion,
  verified: ShieldCheck,
  rejected: ShieldAlert,
};

function EnrollmentFormModal({ onClose, enrollment, years, onSaved }) {
  const { currency, rate } = useCurrency();
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    academic_year_id: enrollment?.academic_year_id
      ? String(enrollment.academic_year_id)
      : years[0]
        ? String(years[0].id)
        : '',
    semester_id: enrollment?.semester_id ? String(enrollment.semester_id) : '',
    enrollment_date: enrollment?.enrollment_date || toDateInput(new Date()),
    tuition_amount: enrollment?.tuition_amount ?? 1000,
    notes: enrollment?.notes || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const selectedYear = years.find((y) => String(y.id) === form.academic_year_id);
  const semesterOptions = selectedYear?.semesters || [];

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.academic_year_id) local.academic_year_id = 'តម្រូវឱ្យជ្រើសរើសឆ្នាំសិក្សា។';
    if (!form.semester_id) local.semester_id = 'តម្រូវឱ្យជ្រើសរើសឆមាស។';
    if (!form.enrollment_date) local.enrollment_date = 'តម្រូវឱ្យបញ្ចូលថ្ងៃចុះឈ្មោះ។';
    if (form.tuition_amount === '' || Number.isNaN(Number(form.tuition_amount))) local.tuition_amount = 'តម្រូវឱ្យបញ្ចូលចំនួនថ្លៃសិក្សា។';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        academic_year_id: Number(form.academic_year_id),
        semester_id: Number(form.semester_id),
        enrollment_date: form.enrollment_date,
        tuition_amount: Number(form.tuition_amount),
        notes: form.notes.trim() || null,
      };
      if (enrollment) await enrollmentsApi.update(enrollment.id, payload);
      else await enrollmentsApi.create(payload);
      toast.success(enrollment ? 'បានកែប្រែការចុះឈ្មោះ។' : 'បានបង្កើតការចុះឈ្មោះ។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកការចុះឈ្មោះបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={enrollment ? 'កែសម្រួលការចុះឈ្មោះ' : 'ការចុះឈ្មោះថ្មី'}
      subtitle="ភ្ជាប់ឆមាសទៅនឹងចំនួនថ្លៃសិក្សាដើម្បីងាយស្រួលតាមដានការបង់ប្រាក់។"
      icon={Wallet}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="enrollment-form" loading={busy}>{enrollment ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បង្កើតការចុះឈ្មោះ'}</Button>
        </>
      }
    >
      <form id="enrollment-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ឆ្នាំសិក្សា" htmlFor="en-year" error={errors.academic_year_id} required>
          <Select
            id="en-year"
            value={form.academic_year_id}
            onChange={(e) => {
              const next = e.target.value;
              const year = years.find((y) => String(y.id) === next);
              setForm((f) => ({
                ...f,
                academic_year_id: next,
                semester_id: year?.semesters?.some((s) => String(s.id) === f.semester_id)
                  ? f.semester_id
                  : year?.semesters?.[0]
                    ? String(year.semesters[0].id)
                    : '',
              }));
            }}
            error={errors.academic_year_id}
          >
            {years.map((y) => (
              <option key={y.id} value={y.id}>ឆ្នាំទី {y.year_number} — {y.title}</option>
            ))}
          </Select>
        </Field>
        <Field label="ឆមាស" htmlFor="en-sem" error={errors.semester_id} required>
          <Select id="en-sem" value={form.semester_id} onChange={(e) => setForm({ ...form, semester_id: e.target.value })} error={errors.semester_id}>
            <option value="">ជ្រើសរើសឆមាស…</option>
            {semesterOptions.map((s) => (
              <option key={s.id} value={s.id}>{s.title} ({YEAR_STATUSES[s.status]?.label || s.status})</option>
            ))}
          </Select>
        </Field>
        <Field label="ថ្ងៃចុះឈ្មោះ" htmlFor="en-date" error={errors.enrollment_date} required>
          <Input id="en-date" type="date" value={form.enrollment_date} onChange={(e) => setForm({ ...form, enrollment_date: e.target.value })} error={errors.enrollment_date} />
        </Field>
        <Field
          label="ចំនួនថ្លៃសិក្សា (USD $)"
          htmlFor="en-tuition"
          error={errors.tuition_amount}
          hint={
            form.tuition_amount !== '' && !Number.isNaN(Number(form.tuition_amount))
              ? currency === 'KHR'
                ? `រក្សាទុកជា USD · ស្មើនឹង ${formatCurrency(form.tuition_amount, 'KHR')} (1 USD = ${rate.toLocaleString('en-US')} ៛)`
                : `រក្សាទុកជា USD ($) · ស្មើនឹង ${formatCurrency(form.tuition_amount, 'KHR')}`
              : 'រក្សាទុកជា USD ($)'
          }
          required
        >
          <Input id="en-tuition" type="number" min="0" step="0.01" value={form.tuition_amount} onChange={(e) => setForm({ ...form, tuition_amount: e.target.value })} error={errors.tuition_amount} />
        </Field>
        <Field label="កំណត់ចំណាំ" htmlFor="en-notes" error={errors.notes} className="sm:col-span-2">
          <Textarea id="en-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

function TransactionFormModal({ onClose, transaction, enrollment, enrollments, onSaved }) {
  const { format: fmt, rate } = useCurrency();
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    enrollment_id: transaction?.enrollment_id
      ? String(transaction.enrollment_id)
      : enrollment
        ? String(enrollment.id)
        : enrollments[0]
          ? String(enrollments[0].id)
          : '',
    amount: transaction?.amount ?? '',
    payment_date: transaction?.payment_date || toDateInput(new Date()),
    bank_name: transaction?.bank_name || '',
    reference: transaction?.reference || '',
    transaction_link: transaction?.transaction_link || '',
    notes: transaction?.notes || '',
  }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const local = {};
    if (!form.enrollment_id) local.enrollment_id = 'តម្រូវឱ្យជ្រើសរើសការចុះឈ្មោះ។';
    if (form.amount === '' || Number.isNaN(Number(form.amount)) || Number(form.amount) <= 0) {
      local.amount = 'សូមបញ្ចូលចំនួនទឹកប្រាក់ធំជាងសូន្យ។';
    }
    if (!form.payment_date) local.payment_date = 'តម្រូវឱ្យបញ្ចូលថ្ងៃបង់ប្រាក់។';
    if (!form.bank_name.trim()) local.bank_name = 'តម្រូវឱ្យបញ្ចូលឈ្មោះធនាគារ។';
    if (form.transaction_link && !/^https?:\/\//i.test(form.transaction_link.trim())) {
      local.transaction_link = 'តំណត្រូវតែចាប់ផ្តើមដោយ http:// ឬ https://';
    }
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = {
        enrollment_id: Number(form.enrollment_id),
        amount: Number(form.amount),
        payment_date: form.payment_date,
        bank_name: form.bank_name.trim(),
        reference: form.reference.trim() || null,
        transaction_link: form.transaction_link.trim() || null,
        notes: form.notes.trim() || null,
      };
      if (transaction) await transactionsApi.update(transaction.id, payload);
      else await transactionsApi.create(payload);
      toast.success(transaction ? 'បានកែប្រែប្រតិបត្តិការ។' : 'បានបន្ថែមកំណត់ត្រាការបង់ប្រាក់ — វាចាប់ផ្តើមជាកំពុងរង់ចាំរហូតដល់អ្នកផ្ទៀងផ្ទាត់ដោយដៃ។');
      onSaved();
      onClose();
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setErrors(error.errors);
      toast.error(error.message || 'មិនអាចរក្សាទុកប្រតិបត្តិការបានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={transaction ? 'កែសម្រួលកំណត់ត្រាការបង់ប្រាក់' : 'កត់ត្រាការបង់ប្រាក់'}
      subtitle="បញ្ចូលតែព័ត៌មានលម្អិតនៃការបង់ប្រាក់ និងតំណបង្កាន់ដៃប៉ុណ្ណោះ — កុំបញ្ចូលពាក្យសម្ងាត់ធនាគារ កូដ PIN ឬ OTP។"
      icon={Receipt}
      busy={busy}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="transaction-form" loading={busy}>{transaction ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'បន្ថែមការបង់ប្រាក់'}</Button>
        </>
      }
    >
      <form id="transaction-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="ការចុះឈ្មោះ (ឆមាស)" htmlFor="tx-enroll" error={errors.enrollment_id} required className="sm:col-span-2">
          <Select id="tx-enroll" value={form.enrollment_id} onChange={(e) => setForm({ ...form, enrollment_id: e.target.value })} error={errors.enrollment_id}>
            {enrollments.map((item) => (
              <option key={item.id} value={item.id}>
                ឆ្នាំទី {item.year_number} · ឆមាសទី {item.semester_number} — ថ្លៃសិក្សា {fmt(item.tuition_amount)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="ចំនួនទឹកប្រាក់ (USD $)"
          htmlFor="tx-amount"
          error={errors.amount}
          hint={
            form.amount !== '' && !Number.isNaN(Number(form.amount))
              ? `រក្សាទុកជា USD ($) · ស្មើនឹង ${formatCurrency(form.amount, 'KHR')} (1 USD = ${rate.toLocaleString('en-US')} ៛)`
              : 'រក្សាទុកជា USD ($)'
          }
          required
        >
          <Input id="tx-amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} error={errors.amount} placeholder="ឧ. 500" />
        </Field>
        <Field label="ថ្ងៃបង់ប្រាក់" htmlFor="tx-date" error={errors.payment_date} required>
          <Input id="tx-date" type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} error={errors.payment_date} />
        </Field>
        <Field label="ឈ្មោះធនាគារ" htmlFor="tx-bank" error={errors.bank_name} required>
          <Input id="tx-bank" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} error={errors.bank_name} placeholder="ឧ. ABA Bank" />
        </Field>
        <Field label="លេខយោងប្រតិបត្តិការ" htmlFor="tx-ref" error={errors.reference}>
          <Input id="tx-ref" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="ឧ. TXN-20261218-001" />
        </Field>
        <Field label="តំណប្រតិបត្តិការ" htmlFor="tx-link" error={errors.transaction_link} hint="បិទភ្ជាប់តំណបង្កាន់ដៃ ឬរបាយការណ៍ធនាគារ (http/https)។ វាមិនផ្ទៀងផ្ទាត់ការបង់ប្រាក់ដោយស្វ័យប្រវត្តិទេ។" className="sm:col-span-2">
          <Input id="tx-link" value={form.transaction_link} onChange={(e) => setForm({ ...form, transaction_link: e.target.value })} error={errors.transaction_link} placeholder="https://…" />
        </Field>
        <Field label="កំណត់ចំណាំ" htmlFor="tx-notes" error={errors.notes} className="sm:col-span-2">
          <Textarea id="tx-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

function VerifyModal({ onClose, transaction, onSaved }) {
  const toast = useToast();
  const [status, setStatus] = useState(transaction.verification_status);
  const [notes, setNotes] = useState(transaction.notes || '');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await transactionsApi.setVerification(transaction.id, status, notes.trim() || null);
      toast.success(`បានសម្គាល់ការផ្ទៀងផ្ទាត់ថា ${VERIFICATION_STATUSES[status]?.label || status}។`);
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error.message || 'មិនអាចកែប្រែការផ្ទៀងផ្ទាត់បានទេ។');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="ការផ្ទៀងផ្ទាត់ដោយដៃ"
      subtitle="អ្នកពិនិត្យបង្កាន់ដៃ ឬរបាយការណ៍ធនាគារដោយខ្លួនឯង បន្ទាប់មកកត់ត្រាលទ្ធផលនៅទីនេះ។"
      icon={ShieldCheck}
      busy={busy}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>បោះបង់</Button>
          <Button type="submit" form="verify-form" loading={busy}>រក្សាទុកការផ្ទៀងផ្ទាត់</Button>
        </>
      }
    >
      <form id="verify-form" onSubmit={submit} className="space-y-4">
        <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-100">
          <Info className="mr-1.5 inline h-3.5 w-3.5" />
          University Hub មិនដែលទាក់ទងទៅធនាគាររបស់អ្នកទេ។ តំណប្រតិបត្តិការគ្រាន់តែជាឯកសារយោងដែលអ្នកបានបិទភ្ជាប់ — វាមិនផ្ទៀងផ្ទាត់ការបង់ប្រាក់ដោយស្វ័យប្រវត្តិឡើយ។
        </div>

        <div className="grid grid-cols-3 gap-2">
          {Object.entries(VERIFICATION_STATUSES).map(([value, meta]) => {
            const Icon = VERIFY_ICON[value];
            return (
              <button
                key={value}
                type="button"
                onClick={() => setStatus(value)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs transition ${
                  status === value
                    ? 'border-violet-400/50 bg-violet-500/20 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-4 w-4" />
                {meta.label}
              </button>
            );
          })}
        </div>

        <Field label="កំណត់ចំណាំការផ្ទៀងផ្ទាត់" htmlFor="verify-notes">
          <Textarea
            id="verify-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ឧ. បានផ្ទៀងផ្ទាត់ជាមួយរបាយការណ៍ធនាគារ — លេខយោង និងចំនួនទឹកប្រាក់ត្រឹមត្រូវ។"
          />
        </Field>
      </form>
    </Modal>
  );
}

function TransactionDetailModal({ transactionId, onClose, onChanged, onEdit, onVerify }) {
  const { format: fmt, formatPrecise: fmtPrecise } = useCurrency();
  const [version, setVersion] = useState(0);
  const detail = useAsync(() => transactionsApi.get(transactionId), [transactionId, version]);
  const tx = detail.data;

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={tx ? `${fmt(tx.amount)} — ${tx.bank_name}` : 'កំណត់ត្រាការបង់ប្រាក់'}
      subtitle={tx ? `ឆ្នាំទី ${tx.year_number} · ឆមាសទី ${tx.semester_number} · ${formatDate(tx.payment_date)}` : 'កំពុងផ្ទុក…'}
      icon={Receipt}
      size="lg"
      footer={
        tx ? (
          <>
            <Button variant="ghost" onClick={onClose}>បិទ</Button>
            <Button variant="secondary" icon={ShieldCheck} onClick={() => onVerify(tx)}>ផ្ទៀងផ្ទាត់</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => onEdit(tx)}>កែសម្រួល</Button>
          </>
        ) : null
      }
    >
      {detail.loading && !tx ? (
        <LoadingState label="កំពុងផ្ទុកការបង់ប្រាក់…" />
      ) : detail.error ? (
        <ErrorState error={detail.error} onRetry={detail.reload} />
      ) : tx ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge map={VERIFICATION_STATUSES} value={tx.verification_status} />
            {tx.verified_at ? <Badge color="emerald">បានផ្ទៀងផ្ទាត់ {formatDate(tx.verified_at)}</Badge> : null}
            {tx.attachment_count > 0 ? (
              <Badge color="slate"><Paperclip className="h-3 w-3" /> បង្កាន់ដៃ {tx.attachment_count}</Badge>
            ) : null}
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
              <dt className="text-[11px] text-slate-400">ចំនួនទឹកប្រាក់</dt>
              <dd className="mt-1 font-semibold text-white">{fmtPrecise(tx.amount)}</dd>
            </div>
            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
              <dt className="text-[11px] text-slate-400">ថ្ងៃបង់ប្រាក់</dt>
              <dd className="mt-1 font-semibold text-white">{formatDate(tx.payment_date)}</dd>
            </div>
            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
              <dt className="text-[11px] text-slate-400">ធនាគារ</dt>
              <dd className="mt-1 font-semibold text-white">{tx.bank_name}</dd>
            </div>
            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
              <dt className="text-[11px] text-slate-400">លេខយោង</dt>
              <dd className="mt-1 break-all font-semibold text-white">{tx.reference || '—'}</dd>
            </div>
          </dl>

          {tx.transaction_link ? (
            <a
              href={tx.transaction_link}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-200 hover:bg-sky-500/20"
            >
              <Link2 className="h-3.5 w-3.5" /> បើកតំណប្រតិបត្តិការ <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}

          {tx.notes ? <p className="whitespace-pre-wrap text-sm text-slate-300">{tx.notes}</p> : null}

          <div className="border-t border-white/8 pt-4">
            <p className="mb-2 text-xs font-medium text-slate-300">បង្កាន់ដៃបង់ប្រាក់ / ឯកសារភ្ជាប់</p>
            <AttachmentsPanel
              entityType="transaction"
              entityId={tx.id}
              attachments={tx.attachments || []}
              onChange={() => refresh()}
            />
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function Enrollment() {
  const { format: fmt, formatPrecise: fmtPrecise, rate } = useCurrency();
  const toast = useToast();
  const [version, setVersion] = useState(0);
  const [enrollmentModal, setEnrollmentModal] = useState(null); // { enrollment }
  const [txModal, setTxModal] = useState(null); // { transaction, enrollment }
  const [txDetailId, setTxDetailId] = useState(null);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState(null);

  const yearsState = useAsync(() => academicYearsApi.list(), []);
  const years = yearsState.data || [];

  const enrollState = useAsync(() => enrollmentsApi.list(), [version]);
  const enrollments = enrollState.data || [];

  const txState = useAsync(() => transactionsApi.list(), [version]);
  const transactions = txState.data || [];

  const refresh = () => setVersion((v) => v + 1);

  const activeEnrollment = enrollments.find((e) => e.semester_id === enrollments.find((x) => x.semester_number === 2)?.semester_id) || enrollments[0];
  const currentEnrollment = useMemo(() => {
    // prefer the enrollment whose semester is active
    for (const enrollment of enrollments) {
      const year = years.find((y) => y.id === enrollment.academic_year_id);
      const sem = year?.semesters?.find((s) => s.id === enrollment.semester_id);
      if (sem?.status === 'active') return enrollment;
    }
    return activeEnrollment;
  }, [enrollments, years, activeEnrollment]);

  const effectiveEnrollmentId = selectedEnrollmentId || (currentEnrollment ? currentEnrollment.id : null);
  const selectedEnrollment = enrollments.find((e) => e.id === effectiveEnrollmentId) || null;
  const visibleTransactions = useMemo(
    () => transactions.filter((tx) => (effectiveEnrollmentId ? tx.enrollment_id === effectiveEnrollmentId : true)),
    [transactions, effectiveEnrollmentId],
  );

  const totals = useMemo(() => {
    const sum = { tuition: 0, paid: 0, verified: 0, pending: 0, rejected: 0 };
    for (const e of enrollments) {
      sum.tuition += Number(e.tuition_amount) || 0;
      sum.paid += Number(e.paid_amount) || 0;
      sum.verified += Number(e.verified_amount) || 0;
    }
    for (const tx of transactions) {
      if (tx.verification_status === 'pending') sum.pending += Number(tx.amount) || 0;
      if (tx.verification_status === 'rejected') sum.rejected += Number(tx.amount) || 0;
    }
    return sum;
  }, [enrollments, transactions]);

  const removeEnrollment = async (enrollment) => {
    if (!window.confirm(`លុបការចុះឈ្មោះសម្រាប់ឆ្នាំទី ${enrollment.year_number} ឆមាសទី ${enrollment.semester_number} មែនទេ? ប្រតិបត្តិការ និងបង្កាន់ដៃក៏នឹងត្រូវលុបផងដែរ។`)) return;
    try {
      await enrollmentsApi.remove(enrollment.id);
      toast.success('បានលុបការចុះឈ្មោះ។');
      if (selectedEnrollmentId === enrollment.id) setSelectedEnrollmentId(null);
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបការចុះឈ្មោះបានទេ។');
    }
  };

  const removeTransaction = async (tx) => {
    if (!window.confirm(`លុបកំណត់ត្រាបង់ប្រាក់ ${fmt(tx.amount)} ពី ${tx.bank_name} មែនទេ?`)) return;
    try {
      await transactionsApi.remove(tx.id);
      toast.success('បានលុបប្រតិបត្តិការ។');
      refresh();
    } catch (error) {
      toast.error(error.message || 'មិនអាចលុបប្រតិបត្តិការបានទេ។');
    }
  };

  if (yearsState.loading && !yearsState.data) return <LoadingState label="កំពុងផ្ទុកការចុះឈ្មោះ…" />;
  if (yearsState.error && !yearsState.data) return <ErrorState error={yearsState.error} onRetry={yearsState.reload} />;

  return (
    <div>
      <PageHeader
        title="ការចុះឈ្មោះ និងថ្លៃសិក្សា"
        subtitle="គ្រប់គ្រងការចុះឈ្មោះឆមាស និងកំណត់ត្រាបង់ថ្លៃសិក្សា។ ការផ្ទៀងផ្ទាត់ធ្វើឡើងដោយដៃ — អ្នកពិនិត្យបង្កាន់ដៃ ហើយកត់ត្រាលទ្ធផល។"
        icon={Wallet}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Plus} onClick={() => setEnrollmentModal({ enrollment: null })}>
              ការចុះឈ្មោះថ្មី
            </Button>
            <Button icon={Plus} onClick={() => setTxModal({ transaction: null, enrollment: selectedEnrollment })} disabled={enrollments.length === 0}>
              កត់ត្រាការបង់ប្រាក់
            </Button>
          </div>
        }
      />

      <div className="mb-5 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-100/90">
        <Info className="mr-1.5 inline h-3.5 w-3.5" />
        <strong className="font-semibold">កំណត់ចំណាំសុវត្ថិភាព៖</strong> University Hub មិនដែលស្នើសុំ ឬរក្សាទុកពាក្យសម្ងាត់ធនាគារ កូដ PIN ឬ OTP ទេ។ តំណប្រតិបត្តិការធនាគារដែលបិទភ្ជាប់គ្រាន់តែជាឯកសារយោងប៉ុណ្ណោះ — វាមិនផ្ទៀងផ្ទាត់ការបង់ប្រាក់ដោយស្វ័យប្រវត្តិឡើយ។ អ្នកជាអ្នកសម្គាល់ការបង់ប្រាក់ថា <em>បានផ្ទៀងផ្ទាត់</em> ឬ <em>បានបដិសេធ</em> បន្ទាប់ពីពិនិត្យបង្កាន់ដៃ។
      </div>

      {/* Totals */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="ថ្លៃសិក្សាសរុប" value={fmt(totals.tuition)} sub={`${enrollments.length} ការចុះឈ្មោះ · 1$ = ${rate.toLocaleString('en-US')} ៛`} icon={Wallet} tone="violet" />
        <StatCard label="ការបង់ប្រាក់បានផ្ទៀងផ្ទាត់" value={fmt(totals.verified)} sub={`កត់ត្រាសរុប ${fmt(totals.paid)}`} icon={BadgeCheck} tone="emerald" />
        <StatCard label="កំពុងរង់ចាំផ្ទៀងផ្ទាត់" value={fmt(totals.pending)} sub="កំពុងរង់ចាំការពិនិត្យដោយដៃរបស់អ្នក" icon={Clock} tone="amber" />
        <StatCard label="បានបដិសេធ" value={fmt(totals.rejected)} sub="កំណត់ត្រាដែលបានសម្គាល់ថាបដិសេធ" icon={XCircle} tone="rose" />
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        {/* Enrollments */}
        <div className="space-y-3 xl:col-span-2">
          <h2 className="text-sm font-semibold text-slate-400">ការចុះឈ្មោះ</h2>
          {enrollState.loading && !enrollState.data ? (
            <LoadingState label="កំពុងផ្ទុកការចុះឈ្មោះ…" />
          ) : enrollState.error ? (
            <ErrorState error={enrollState.error} onRetry={enrollState.reload} />
          ) : enrollments.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="មិនទាន់មានការចុះឈ្មោះនៅឡើយទេ"
              description="បង្កើតការចុះឈ្មោះសម្រាប់ឆមាសមួយ ហើយកំណត់ចំនួនថ្លៃសិក្សា។"
              action={<Button size="sm" icon={Plus} onClick={() => setEnrollmentModal({ enrollment: null })}>ការចុះឈ្មោះថ្មី</Button>}
            />
          ) : (
            <div className="space-y-3">
              {enrollments.map((enrollment) => {
                const isSelected = enrollment.id === effectiveEnrollmentId;
                const tuition = Number(enrollment.tuition_amount) || 0;
                const paid = Number(enrollment.paid_amount) || 0;
                const verified = Number(enrollment.verified_amount) || 0;
                const remaining = Math.max(0, tuition - verified);
                const pct = tuition > 0 ? Math.min(100, (verified / tuition) * 100) : 0;
                return (
                  <Card
                    key={enrollment.id}
                    hover
                    className={`p-4 transition ${isSelected ? 'border-violet-400/40 ring-1 ring-violet-400/25' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" onClick={() => setSelectedEnrollmentId(enrollment.id)} className="min-w-0 flex-1 text-left">
                        <p className="text-xs font-semibold text-violet-300/80">ឆ្នាំទី {enrollment.year_number} · ឆមាសទី {enrollment.semester_number}</p>
                        <p className="mt-0.5 text-sm font-medium text-slate-100">{enrollment.year_title}</p>
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <CalendarDays className="h-3 w-3" /> ចុះឈ្មោះ {formatDate(enrollment.enrollment_date)}
                        </p>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button type="button" onClick={() => setEnrollmentModal({ enrollment })} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" title="កែសម្រួលការចុះឈ្មោះ">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => removeEnrollment(enrollment)} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-200" title="លុបការចុះឈ្មោះ">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg border border-white/8 bg-night-900/40 px-2 py-1.5">
                        <p className="text-[10px] text-slate-500">ថ្លៃសិក្សា</p>
                        <p className="mt-0.5 font-semibold text-slate-100">{fmt(tuition)}</p>
                      </div>
                      <div className="rounded-lg border border-white/8 bg-night-900/40 px-2 py-1.5">
                        <p className="text-[10px] text-slate-500">បានបង់</p>
                        <p className="mt-0.5 font-semibold text-slate-100">{fmt(paid)}</p>
                      </div>
                      <div className="rounded-lg border border-white/8 bg-night-900/40 px-2 py-1.5">
                        <p className="text-[10px] text-slate-500">បានផ្ទៀងផ្ទាត់</p>
                        <p className="mt-0.5 font-semibold text-emerald-300">{fmt(verified)}</p>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>បានផ្ទៀងផ្ទាត់ {pct.toFixed(0)}%</span>
                        <span>{remaining > 0 ? `នៅខ្វះ ${fmt(remaining)}` : 'បានផ្ទៀងផ្ទាត់ពេញលេញ ✓'}</span>
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar value={pct} color={remaining <= 0 ? 'emerald' : 'violet'} height="h-1.5" />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/6 pt-2.5 text-[11px] text-slate-500">
                      <span>{enrollment.transaction_count} ប្រតិបត្តិការ</span>
                      <button type="button" onClick={() => setSelectedEnrollmentId(enrollment.id)} className="text-violet-300 hover:text-violet-200">
                        {isSelected ? 'កំពុងបង្ហាញការបង់ប្រាក់ ✓' : 'បង្ហាញការបង់ប្រាក់ →'}
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Transactions */}
        <div className="space-y-3 xl:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-400">
              ប្រតិបត្តិការ
              {selectedEnrollment ? (
                <span className="ml-2 font-normal text-slate-500">
                  ឆ្នាំទី {selectedEnrollment.year_number} · ឆមាសទី {selectedEnrollment.semester_number}
                </span>
              ) : null}
            </h2>
            {transactions.length !== enrollments.reduce((acc, e) => acc + (e.transaction_count || 0), 0) && !selectedEnrollmentId ? null : null}
          </div>

          {txState.loading && !txState.data ? (
            <LoadingState label="កំពុងផ្ទុកប្រតិបត្តិការ…" />
          ) : txState.error ? (
            <ErrorState error={txState.error} onRetry={txState.reload} />
          ) : visibleTransactions.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="គ្មានកំណត់ត្រាបង់ប្រាក់សម្រាប់ការចុះឈ្មោះនេះទេ"
              description="កត់ត្រាការបង់ថ្លៃសិក្សាជាមួយកាលបរិច្ឆេទ ធនាគារ លេខយោង តំណ និងបង្កាន់ដៃ។"
              action={
                <Button size="sm" icon={Plus} onClick={() => setTxModal({ transaction: null, enrollment: selectedEnrollment })}>
                  កត់ត្រាការបង់ប្រាក់
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2.5">
              {visibleTransactions.map((tx) => {
                const VerifyIcon = VERIFY_ICON[tx.verification_status] || ShieldQuestion;
                return (
                  <li key={tx.id} className="glass-card glass-card-hover p-3.5 transition">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <button type="button" onClick={() => setTxDetailId(tx.id)} className="min-w-0 flex-1 text-left">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-base font-semibold text-white">{fmtPrecise(tx.amount)}</p>
                          <StatusBadge map={VERIFICATION_STATUSES} value={tx.verification_status} />
                          {tx.attachment_count > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <Paperclip className="h-3 w-3" /> {tx.attachment_count}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1"><Landmark className="h-3 w-3" /> {tx.bank_name}</span>
                          <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" /> {formatDate(tx.payment_date)}</span>
                          {tx.reference ? <span>លេខយោង {tx.reference}</span> : null}
                          <span>ឆ្នាំទី {tx.year_number} · ឆមាសទី {tx.semester_number}</span>
                        </p>
                      </button>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => setVerifyTarget(tx)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-200 transition hover:bg-emerald-500/20"
                          title="ការផ្ទៀងផ្ទាត់ដោយដៃ"
                        >
                          <VerifyIcon className="h-3.5 w-3.5" /> ផ្ទៀងផ្ទាត់
                        </button>
                        <button type="button" onClick={() => setTxModal({ transaction: tx, enrollment: null })} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white" title="កែសម្រួលប្រតិបត្តិការ">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => removeTransaction(tx)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200" title="លុបប្រតិបត្តិការ">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <Card className="p-4">
            <CardHeader title="របៀបដែលការផ្ទៀងផ្ទាត់ដំណើរការ" subtitle="ផ្ទៀងផ្ទាត់ដោយដៃតាមការរចនា" icon={ShieldCheck} />
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
              <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" /> កត់ត្រាការបង់ប្រាក់៖ ចំនួនទឹកប្រាក់ កាលបរិច្ឆេទ ធនាគារ លេខយោង តំណប្រតិបត្តិការ និងផ្ទុកឡើងបង្កាន់ដៃ។</li>
              <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" /> ការបង់ប្រាក់ថ្មីចាប់ផ្តើមជា <Badge color="amber">កំពុងរង់ចាំ</Badge>។</li>
              <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" /> ពិនិត្យរបាយការណ៍ធនាគារ ឬបង្កាន់ដៃដោយខ្លួនឯង បន្ទាប់មកសម្គាល់ការបង់ប្រាក់ថា <Badge color="emerald">បានផ្ទៀងផ្ទាត់</Badge> ឬ <Badge color="rose">បានបដិសេធ</Badge>។</li>
              <li className="flex gap-2"><ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" /> កុំបញ្ចូលពាក្យសម្ងាត់ធនាគារ កូដ PIN ឬកូដ OTP — API នឹងបដិសេធទិន្នន័យទាំងនោះភ្លាមៗ។</li>
            </ul>
          </Card>
        </div>
      </div>

      {enrollmentModal ? (
        <EnrollmentFormModal
          key={enrollmentModal.enrollment?.id ?? 'new'}
          enrollment={enrollmentModal.enrollment}
          years={years}
          onClose={() => setEnrollmentModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {txModal ? (
        <TransactionFormModal
          key={txModal.transaction?.id ?? `new-${txModal.enrollment?.id ?? ''}`}
          transaction={txModal.transaction}
          enrollment={txModal.enrollment}
          enrollments={enrollments}
          onClose={() => setTxModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {txDetailId ? (
        <TransactionDetailModal
          transactionId={txDetailId}
          onClose={() => setTxDetailId(null)}
          onChanged={refresh}
          onEdit={(tx) => {
            setTxDetailId(null);
            setTxModal({ transaction: tx, enrollment: null });
          }}
          onVerify={(tx) => {
            setTxDetailId(null);
            setVerifyTarget(tx);
          }}
        />
      ) : null}

      {verifyTarget ? (
        <VerifyModal
          key={verifyTarget.id}
          transaction={verifyTarget}
          onClose={() => setVerifyTarget(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}
