import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  CheckCircle2,
  Clock,
  AlertTriangle,
  GraduationCap,
  Target,
  FolderKanban,
  Wallet,
  CalendarClock,
  PieChart as PieIcon,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { reportsApi } from '../services/resources.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import { useAsync } from '../hooks/useAsync.js';
import PageHeader from '../components/common/PageHeader.jsx';
import Card, { CardHeader } from '../components/common/Card.jsx';
import StatCard from '../components/common/StatCard.jsx';
import ProgressBar from '../components/common/ProgressBar.jsx';
import Badge from '../components/common/Badge.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import {
  ASSIGNMENT_CATEGORIES,
  ASSIGNMENT_STATUSES,
  PLAN_CATEGORIES,
  PROJECT_STATUSES,
  GOAL_STATUSES,
  YEAR_STATUSES,
} from '../utils/constants.js';

const STATUS_COLORS = {
  pending: '#f59e0b',
  in_progress: '#38bdf8',
  completed: '#10b981',
  overdue: '#fb7185',
};

const CATEGORY_COLORS = {
  individual: '#a78bfa',
  group: '#60a5fa',
  homework: '#fbbf24',
  project: '#34d399',
  exam: '#fb7185',
};

const AXIS_TICK = { fill: '#94a3b8', fontSize: 11, fontFamily: 'var(--font-sans)' };
const GRID_STROKE = 'rgba(148, 163, 184, 0.12)';

function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-night-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur-xl">
      {label !== undefined ? <p className="mb-1 font-medium text-slate-200">{label}</p> : null}
      {payload.map((entry) => (
        <p key={entry.dataKey || entry.name} className="flex items-center gap-2 text-slate-300">
          <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: entry.color || entry.payload?.fill || '#8b5cf6' }} />
          <span>{entry.name}:</span>
          <span className="font-semibold text-white">
            {formatter ? formatter(entry.value, entry) : entry.value}
          </span>
        </p>
      ))}
    </div>
  );
}

function ChartCard({ title, subtitle, icon: Icon, children, className = '' }) {
  return (
    <Card className={`p-5 ${className}`}>
      <CardHeader title={title} subtitle={subtitle} icon={Icon} />
      <div className="mt-4 h-64 w-full">{children}</div>
    </Card>
  );
}

export default function Reports() {
  const { format: fmt, rate } = useCurrency();
  const { data, loading, error, reload } = useAsync(() => reportsApi.get(), []);

  const subjectChart = useMemo(() => {
    if (!data) return [];
    return (data.subject_grades || [])
      .slice()
      .sort((a, b) => a.year_number - b.year_number || a.semester_number - b.semester_number || a.code.localeCompare(b.code))
      .map((s) => ({
        code: s.code,
        score: s.final_score !== null && s.final_score !== undefined ? Number(s.final_score) : 0,
        graded: s.final_score !== null && s.final_score !== undefined,
        color: s.color || '#8b5cf6',
      }));
  }, [data]);

  const semesterChart = useMemo(() => {
    if (!data) return [];
    return (data.semester_performance || []).map((s) => ({
      name: `ឆ្នាំ${s.year_number}ឆ${s.semester_number}`,
      average: s.average_score !== null && s.average_score !== undefined ? Number(s.average_score) : 0,
      credits: s.credits,
    }));
  }, [data]);

  const statusChart = useMemo(() => {
    if (!data) return [];
    return (data.assignments_by_status || []).map((s) => ({
      ...s,
      name: ASSIGNMENT_STATUSES[s.key]?.label || s.name,
      fill: STATUS_COLORS[s.key] || '#8b5cf6',
    }));
  }, [data]);

  const categoryChart = useMemo(() => {
    if (!data) return [];
    return (data.assignments_by_category || []).map((c) => ({
      ...c,
      name: ASSIGNMENT_CATEGORIES[c.key]?.short || c.name,
      fill: CATEGORY_COLORS[c.key] || '#8b5cf6',
    }));
  }, [data]);

  const planCategoryChart = useMemo(() => {
    if (!data) return [];
    return (data.plan_by_category || []).map((c) => ({
      name: PLAN_CATEGORIES[c.category] || c.category,
      total: c.total,
      completed: c.completed,
    }));
  }, [data]);

  if (loading && !data) return <LoadingState label="កំពុងវិភាគទិន្នន័យរបស់អ្នក…" />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const overall = data.overall || {};
  const goalsSummary = data.goals_summary || {};
  const projectSummary = data.project_summary || {};
  const planSummary = data.plan_summary || {};
  const payment = data.payment_summary || {};
  const studyHours = data.study_hours_by_subject || [];
  const maxHours = Math.max(1, ...studyHours.map((h) => Number(h.hours) || 0));

  return (
    <div>
      <PageHeader
        title="វឌ្ឍនភាព និងរបាយការណ៍"
        subtitle="ការបញ្ចប់កិច្ចការ កិច្ចការកំពុងរង់ចាំ ពិន្ទុ លទ្ធផលឆមាស វឌ្ឍនភាពប្រចាំឆ្នាំ គោលដៅ គម្រោង និងថ្លៃសិក្សា — បង្ហាញជាក្រាហ្វ Recharts។"
        icon={BarChart3}
      />

      {/* Headline stats */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="អត្រាបញ្ចប់"
          value={`${overall.completion_rate ?? 0}%`}
          sub={`${overall.completed_assignments ?? 0} នៃ ${overall.total_assignments ?? 0} កិច្ចការ`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="កំពុងរង់ចាំ និងកំពុងធ្វើ"
          value={overall.pending_assignments ?? 0}
          sub={`${overall.overdue_assignments ?? 0} ហួសកំណត់`}
          icon={Clock}
          tone={(overall.overdue_assignments ?? 0) > 0 ? 'amber' : 'blue'}
        />
        <StatCard
          label="មធ្យមភាគមានទម្ងន់"
          value={overall.weighted_average !== null && overall.weighted_average !== undefined ? `${Number(overall.weighted_average).toFixed(1)}%` : '—'}
          sub={`បានដាក់ពិន្ទុ ${overall.graded_subjects ?? 0} នៃ ${overall.subject_count ?? 0} មុខវិជ្ជា`}
          icon={GraduationCap}
          tone="violet"
        />
        <StatCard
          label="ក្រេឌីតសរុប"
          value={overall.total_credits ?? 0}
          sub={`ក្រេឌីតបានដាក់ពិន្ទុ ${overall.graded_credits ?? 0}`}
          icon={BookOpen}
          tone="blue"
        />
      </div>

      {/* Completion trend + status distribution */}
      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <ChartCard title="និន្នាការការបញ្ចប់" subtitle="បានបញ្ចប់ ធៀបនឹងដល់កំណត់ប្រចាំសប្តាហ៍ — 8 សប្តាហ៍ចុងក្រោយ" icon={TrendingUp} className="lg:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.completion_trend || []} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gradCompleted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.55} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gradDue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
              <XAxis dataKey="week" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
              <Area type="monotone" dataKey="due" name="ដល់កំណត់" stroke="#38bdf8" strokeWidth={2} fill="url(#gradDue)" />
              <Area type="monotone" dataKey="completed" name="បានបញ្ចប់" stroke="#a78bfa" strokeWidth={2} fill="url(#gradCompleted)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="កិច្ចការតាមស្ថានភាព" subtitle="ស្ថានភាពជាក់ស្តែងបច្ចុប្បន្ន" icon={PieIcon}>
          {(statusChart || []).every((s) => !s.value) ? (
            <EmptyState icon={PieIcon} title="មិនទាន់មានកិច្ចការនៅឡើយទេ" className="h-full py-4" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="48%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                  stroke="none"
                >
                  {statusChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Subject grades + category breakdown */}
      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <ChartCard title="ពិន្ទុបញ្ចប់តាមមុខវិជ្ជា" subtitle="ពិន្ទុបញ្ចប់ (%) សម្រាប់គ្រប់មុខវិជ្ជាដែលបានដាក់ពិន្ទុ" icon={GraduationCap} className="lg:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjectChart} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
              <XAxis dataKey="code" tick={{ ...AXIS_TICK, fontSize: 10 }} axisLine={false} tickLine={false} interval={0} angle={-30} textAnchor="end" height={46} />
              <YAxis domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip formatter={(v) => `${Number(v).toFixed(1)}%`} />} />
              <Bar dataKey="score" name="ពិន្ទុបញ្ចប់" radius={[5, 5, 0, 0]}>
                {subjectChart.map((entry) => (
                  <Cell key={entry.code} fill={entry.color} fillOpacity={entry.graded ? 0.9 : 0.25} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="កិច្ចការតាមប្រភេទ" subtitle="បុគ្គល ក្រុម កិច្ចការផ្ទះ គម្រោង ប្រឡង" icon={PieIcon}>
          {categoryChart.length === 0 ? (
            <EmptyState icon={PieIcon} title="មិនទាន់មានកិច្ចការនៅឡើយទេ" className="h-full py-4" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="48%"
                  innerRadius={48}
                  outerRadius={80}
                  paddingAngle={3}
                  stroke="none"
                >
                  {categoryChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Semester performance + year progress */}
      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <ChartCard title="លទ្ធផលតាមឆមាស" subtitle="ពិន្ទុបញ្ចប់មធ្យមក្នុងមួយឆមាស" icon={TrendingUp}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={semesterChart} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gradSemester" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a78bfa" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0.55} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
              <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip formatter={(v) => `${Number(v).toFixed(1)}%`} />} />
              <Bar dataKey="average" name="ពិន្ទុមធ្យម" fill="url(#gradSemester)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <Card className="p-5">
          <CardHeader title="វឌ្ឍនភាពឆ្នាំសិក្សា" subtitle="ក្រេឌីត ពិន្ទុមធ្យម និងការបញ្ចប់កិច្ចការក្នុងមួយឆ្នាំ" icon={CalendarClock} />
          <div className="mt-4 space-y-4">
            {(data.year_progress || []).map((year) => {
              const avg = year.average_score !== null && year.average_score !== undefined ? Number(year.average_score) : null;
              const done = year.assignment_count > 0 ? Math.round((year.completed_assignments / year.assignment_count) * 100) : 0;
              return (
                <div key={year.id} className="rounded-xl border border-white/8 bg-night-900/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-100">
                      ឆ្នាំទី {year.year_number} · <span className="text-slate-400">{year.title}</span>
                    </p>
                    <Badge color={year.status === 'active' ? 'violet' : year.status === 'completed' ? 'emerald' : 'slate'}>
                      {YEAR_STATUSES[year.status]?.label || year.status}
                    </Badge>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <p className="text-slate-400">ក្រេឌីត</p>
                      <p className="font-semibold text-white">{year.credits}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">មធ្យមភាគ</p>
                      <p className="font-semibold text-white">{avg !== null ? `${avg.toFixed(1)}%` : '—'}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">កិច្ចការសិក្សា</p>
                      <p className="font-semibold text-white">{year.completed_assignments}/{year.assignment_count}</p>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <ProgressBar value={avg ?? 0} color={year.status === 'active' ? 'violet' : year.status === 'completed' ? 'emerald' : 'blue'} height="h-1.5" />
                    <ProgressBar value={done} color="emerald" height="h-1" />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Goals / Projects / Studio time */}
      <div className="mb-5 grid gap-5 lg:grid-cols-3">
        <ChartCard title="ការសម្រេចគោលដៅសិក្សា" subtitle={`បានបញ្ចប់ ${goalsSummary.completed ?? 0} នៃ ${goalsSummary.total ?? 0} · មធ្យម ${goalsSummary.average_progress ?? 0}%`} icon={Target}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={(data.goals || []).slice(0, 8).map((g) => ({ title: g.title.length > 18 ? `${g.title.slice(0, 17)}…` : g.title, progress: g.progress }))}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="title" width={120} tick={{ ...AXIS_TICK, fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip formatter={(v) => `${v}%`} />} />
              <Bar dataKey="progress" name="វឌ្ឍនភាព" radius={[0, 5, 5, 0]}>
                {(data.goals || []).slice(0, 8).map((goal) => (
                  <Cell key={goal.id} fill={goal.status === 'completed' ? '#10b981' : goal.status === 'paused' ? '#f59e0b' : '#8b5cf6'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="វឌ្ឍនភាពគម្រោង" subtitle={`បានបញ្ចប់ ${projectSummary.completed ?? 0} · កំពុងដំណើរការ ${projectSummary.in_progress ?? 0}`} icon={FolderKanban}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={(data.projects || []).slice(0, 8).map((p) => ({ title: p.title.length > 18 ? `${p.title.slice(0, 17)}…` : p.title, progress: p.progress }))}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="title" width={120} tick={{ ...AXIS_TICK, fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip formatter={(v) => `${v}%`} />} />
              <Bar dataKey="progress" name="វឌ្ឍនភាព" radius={[0, 5, 5, 0]}>
                {(data.projects || []).slice(0, 8).map((project) => (
                  <Cell key={project.id} fill={project.status === 'completed' ? '#10b981' : project.status === 'on_hold' ? '#f59e0b' : '#38bdf8'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="ម៉ោងសិក្សាតាមមុខវិជ្ជា" subtitle={`សរុប ${planSummary.planned_hours ?? 0} ម៉ោងដែលបានគ្រោងទុក`} icon={CalendarClock}>
          {studyHours.length === 0 ? (
            <EmptyState icon={CalendarClock} title="មិនទាន់មានផែនការសិក្សាកំណត់ម៉ោងនៅឡើយទេ" className="h-full py-4" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={studyHours.map((h) => ({ name: h.name === 'General' ? 'ទូទៅ' : h.name, hours: Number(h.hours) || 0, color: h.color || '#8b5cf6' }))}
                margin={{ top: 6, right: 12, left: -22, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                <XAxis dataKey="name" tick={{ ...AXIS_TICK, fontSize: 10 }} axisLine={false} tickLine={false} interval={0} />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${v} ម៉ោង`} />} />
                <Bar dataKey="hours" name="ម៉ោង" radius={[5, 5, 0, 0]}>
                  {studyHours.map((entry) => (
                    <Cell key={entry.name} fill={entry.color || '#8b5cf6'} fillOpacity={0.9} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Study plans by category + payments */}
      <div className="grid gap-5 lg:grid-cols-3">
        <ChartCard title="ផែនការសិក្សាតាមប្រភេទ" subtitle={`បានបញ្ចប់ ${planSummary.completed ?? 0} នៃ ${planSummary.total ?? 0} ផែនការ`} icon={CalendarClock}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={planCategoryChart} margin={{ top: 6, right: 12, left: -22, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
              <XAxis dataKey="name" tick={{ ...AXIS_TICK, fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
              <Bar dataKey="total" name="សរុប" fill="#8b5cf6" fillOpacity={0.45} radius={[5, 5, 0, 0]} />
              <Bar dataKey="completed" name="បានបញ្ចប់" fill="#10b981" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <Card className="p-5 lg:col-span-2">
          <CardHeader
            title="សេចក្តីសង្ខេបការបង់ថ្លៃសិក្សា"
            subtitle={`ផ្ទៀងផ្ទាត់ដោយដៃប៉ុណ្ណោះ — មិនដែលទាក់ទងទៅ API ធនាគារឡើយ · 1 USD = ${rate.toLocaleString('en-US')} ៛`}
            icon={Wallet}
            action={<Link to="/enrollment" className="text-xs text-violet-300 hover:text-violet-200">គ្រប់គ្រងការបង់ប្រាក់</Link>}
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
              <p className="text-[11px] text-slate-400">ថ្លៃសិក្សាសរុប</p>
              <p className="mt-1 text-lg font-semibold text-white">{fmt(payment.total_tuition)}</p>
            </div>
            <div className="rounded-xl border border-white/8 bg-night-900/40 p-3">
              <p className="text-[11px] text-slate-400">ការបង់ប្រាក់បានកត់ត្រា</p>
              <p className="mt-1 text-lg font-semibold text-white">{fmt(payment.total_paid)}</p>
            </div>
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] p-3">
              <p className="text-[11px] text-emerald-300/80">បានផ្ទៀងផ្ទាត់</p>
              <p className="mt-1 text-lg font-semibold text-emerald-200">{fmt(payment.verified_paid)}</p>
            </div>
            <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3">
              <p className="text-[11px] text-amber-300/80">កំពុងរង់ចាំផ្ទៀងផ្ទាត់</p>
              <p className="mt-1 text-lg font-semibold text-amber-200">រង់ចាំ {payment.pending ?? 0}</p>
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>ភាគរយថ្លៃសិក្សាដែលបានផ្ទៀងផ្ទាត់</span>
              <span>
                {payment.total_tuition > 0 ? `${Math.min(100, Math.round((payment.verified_paid / payment.total_tuition) * 100))}%` : '0%'}
              </span>
            </div>
            <div className="mt-1.5">
              <ProgressBar
                value={payment.total_tuition > 0 ? Math.min(100, (payment.verified_paid / payment.total_tuition) * 100) : 0}
                color="emerald"
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              បានកត់ត្រា {payment.transactions ?? 0} ប្រតិបត្តិការ ·{' '}
              បានផ្ទៀងផ្ទាត់ {payment.verified ?? 0} · កំពុងរង់ចាំ {payment.pending ?? 0} · បានបដិសេធ {payment.rejected ?? 0}
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}