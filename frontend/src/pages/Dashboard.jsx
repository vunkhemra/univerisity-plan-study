import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ListChecks,
  Clock,
  FolderKanban,
  Target,
  Plus,
  ArrowRight,
  BookOpen,
  GraduationCap,
  AlertTriangle,
  Wallet,
  StickyNote,
  CalendarClock,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { dashboardApi } from '../services/resources.js';
import { useAsync } from '../hooks/useAsync.js';
import PageHeader from '../components/common/PageHeader.jsx';
import Card, { CardHeader } from '../components/common/Card.jsx';
import StatCard from '../components/common/StatCard.jsx';
import ProgressBar, { ProgressRing } from '../components/common/ProgressBar.jsx';
import Badge, { StatusBadge } from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import LoadingState, { ErrorState, EmptyState } from '../components/common/States.jsx';
import {
  ASSIGNMENT_CATEGORIES,
  ASSIGNMENT_STATUSES,
  PLAN_STATUSES,
  PRIORITIES,
  YEAR_STATUSES,
} from '../utils/constants.js';
import {
  formatDate,
  formatTime,
  formatLongDate,
  relativeTime,
  daysUntil,
  dayName,
  dayFullName,
} from '../utils/date.js';

function dueTone(deadline, effectiveStatus) {
  if (effectiveStatus === 'overdue') return 'rose';
  if (effectiveStatus === 'completed') return 'emerald';
  const d = daysUntil(deadline);
  if (d === null) return 'slate';
  if (d <= 1) return 'rose';
  if (d <= 4) return 'amber';
  return 'blue';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => dashboardApi.get(), []);

  const stats = useMemo(() => {
    if (!data) return null;
    const counts = data.assignment_counts || {};
    const progress = data.academic_progress || {};
    const total = Number(counts.total) || 0;
    const completed = Number(counts.completed) || 0;
    return {
      counts,
      progress,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }, [data]);

  if (loading && !data) return <LoadingState label="កំពុងផ្ទុកផ្ទាំងគ្រប់គ្រងរបស់អ្នក…" />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;

  const user = data.user || {};
  const today = data.today || {};
  const currentYear = data.current_year;
  const currentSemester = data.current_semester;
  const todayClasses = data.today_classes || [];
  const upcoming = data.upcoming_assignments || [];
  const deadlines = data.upcoming_deadlines || [];
  const overdue = data.overdue_assignments || [];
  const activeProjects = data.active_projects || [];
  const goals = data.study_goals || [];
  const todayPlans = data.today_plans || [];
  const reminders = data.reminders || [];
  const years = data.academic_progress?.years || [];

  const firstName = (user.name || 'និស្សិត').split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'អរុណសួស្តី' : hour < 18 ? 'ទិវាសួស្តី' : 'សាយ័ណ្ហសួស្តី';

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="glass-card relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violet-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-violet-300/80">
              {formatLongDate(today.date || new Date())}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              {greeting}, <span className="text-gradient">{firstName}</span> 👋
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              {user.university || 'សាកលវិទ្យាល័យរបស់អ្នក'} · {user.major || 'មិនទាន់កំណត់ជំនាញ'}
              {user.student_id ? ` · ${user.student_id}` : ''}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {currentYear ? (
                <Badge color="violet" dot>
                  ឆ្នាំទី {currentYear.year_number} · {currentYear.title}
                </Badge>
              ) : null}
              {currentSemester ? (
                <Badge color="blue" dot>
                  {currentSemester.title}
                  {currentSemester.start_date ? ` · ចាប់ពី ${formatDate(currentSemester.start_date)}` : ''}
                </Badge>
              ) : null}
              {user.year_level ? <Badge color="slate">កម្រិតឆ្នាំទី {user.year_level}</Badge> : null}
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <div className="glass-card flex items-center gap-4 px-4 py-3">
              <ProgressRing value={stats.completionRate} size={64} stroke={6} color="#8b5cf6" />
              <div>
                <p className="text-xs text-slate-400">កិច្ចការបានបញ្ចប់</p>
                <p className="text-sm font-semibold text-white">
                  {stats.counts.completed ?? 0} នៃ {stats.counts.total ?? 0}
                </p>
                <p className="text-[11px] text-slate-500">{stats.counts.overdue ?? 0} ហួសកំណត់</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={Plus} onClick={() => navigate('/assignments')}>
                កិច្ចការថ្មី
              </Button>
              <Button size="sm" variant="secondary" icon={CalendarClock} onClick={() => navigate('/planner')}>
                រៀបចំផែនការសិក្សា
              </Button>
              <Button size="sm" variant="secondary" icon={Wallet} onClick={() => navigate('/enrollment')}>
                ការបង់ប្រាក់
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stat cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="កំពុងរង់ចាំ និងកំពុងធ្វើ"
          value={(Number(stats.counts.pending) || 0) + (Number(stats.counts.in_progress) || 0)}
          sub={`${stats.counts.in_progress ?? 0} កំពុងធ្វើ`}
          icon={ListChecks}
          tone="blue"
        />
        <StatCard
          label="ហួសកំណត់"
          value={stats.counts.overdue ?? 0}
          sub={overdue.length ? `បន្ទាប់៖ ${overdue[0]?.title}` : 'រួចរាល់ទាំងអស់ 🎉'}
          icon={AlertTriangle}
          tone={Number(stats.counts.overdue) > 0 ? 'rose' : 'emerald'}
        />
        <StatCard
          label="កិច្ចការផ្ទះកំពុងរង់ចាំ"
          value={data.pending_homework ?? 0}
          sub="កិច្ចការផ្ទះមិនទាន់បញ្ចប់"
          icon={BookOpen}
          tone="amber"
        />
        <StatCard
          label="ក្រេឌីតទទួលបាន"
          value={stats.progress.total_credits ?? 0}
          sub={
            stats.progress.average_score !== null && stats.progress.average_score !== undefined
              ? `មធ្យមភាគមានទម្ងន់ ${Number(stats.progress.average_score).toFixed(1)}%`
              : `${stats.progress.subject_count ?? 0} មុខវិជ្ជាបានតាមដាន`
          }
          icon={GraduationCap}
          tone="violet"
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        {/* Left column */}
        <div className="space-y-5 xl:col-span-2">
          {/* Today's schedule */}
          <Card className="p-5">
            <CardHeader
              title="កាលវិភាគសាកលវិទ្យាល័យថ្ងៃនេះ"
              subtitle={today.day_of_week !== undefined ? `${dayFullName(today.day_of_week)} · កាលវិភាគប្រចាំសប្តាហ៍` : 'កាលវិភាគប្រចាំសប្តាហ៍'}
              icon={CalendarDays}
              action={
                <Link to="/schedule" className="inline-flex items-center gap-1 text-xs text-violet-300 hover:text-violet-200">
                  កាលវិភាគពេញ <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="mt-4">
              {todayClasses.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="គ្មានម៉ោងរៀនថ្ងៃនេះទេ"
                  description="រីករាយនឹងថ្ងៃទំនេរ ឬប្រើពេលនេះដើម្បីធ្វើកិច្ចការ និងរៀបចំផែនការសិក្សា។"
                  className="py-8"
                />
              ) : (
                <ul className="space-y-2.5">
                  {todayClasses.map((slot) => (
                    <li
                      key={slot.id}
                      className="flex items-center gap-3 rounded-xl border border-white/8 bg-night-900/40 px-3 py-2.5"
                      style={{ borderLeftColor: slot.subject_color || '#8b5cf6', borderLeftWidth: 3 }}
                    >
                      <div className="w-20 shrink-0 text-center">
                        <p className="text-sm font-semibold text-slate-100">{formatTime(slot.start_time)}</p>
                        <p className="text-[11px] text-slate-500">{formatTime(slot.end_time)}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-medium leading-snug text-slate-100">
                          <span className="mr-1.5 text-violet-300">{slot.subject_code}</span>
                          {slot.subject_name}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                          {slot.credits ? <span>{slot.credits} ក្រេឌីត</span> : null}
                          {slot.teacher_display ? <span className="break-words">{slot.teacher_display}</span> : null}
                          {slot.classroom ? (
                            <span className="inline-flex items-center gap-1 break-words">
                              <MapPin className="h-3 w-3 shrink-0" /> {slot.classroom}
                            </span>
                          ) : null}
                        </p>
                        {slot.notes ? <p className="mt-0.5 break-words text-[11px] text-slate-500">{slot.notes}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {/* Upcoming deadlines */}
          <Card className="p-5">
            <CardHeader
              title="កាលបរិច្ឆេទផុតកំណត់ជិតមកដល់"
              subtitle="កិច្ចការ កិច្ចការផ្ទះ គម្រោង និងការប្រឡងដែលជិតដល់ថ្ងៃកំណត់"
              icon={Clock}
              action={
                <Link to="/assignments" className="inline-flex items-center gap-1 text-xs text-violet-300 hover:text-violet-200">
                  កិច្ចការទាំងអស់ <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="mt-4">
              {deadlines.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="គ្មានកាលបរិច្ឆេទផុតកំណត់ជិតមកដល់ទេ" description="អ្នកបានបញ្ចប់ការងារទាំងអស់ហើយ។" className="py-8" />
              ) : (
                <ul className="divide-y divide-white/6">
                  {deadlines.map((item) => {
                    const tone = dueTone(item.deadline, item.effective_status);
                    return (
                      <li key={item.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                        <span
                          className="h-8 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: item.subject_color || '#8b5cf6' }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-100">{item.title}</p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-400">
                            {item.subject_code ? `${item.subject_code} · ` : ''}
                            {ASSIGNMENT_CATEGORIES[item.category]?.short || item.category}
                            {' · '}
                            {formatDate(item.deadline)} {formatTime(item.deadline)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Badge color={tone}>{relativeTime(item.deadline)}</Badge>
                          {item.effective_status !== 'pending' ? (
                            <StatusBadge map={ASSIGNMENT_STATUSES} value={item.effective_status} />
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>

          {/* Pending homework + active projects */}
          <div className="grid gap-5 md:grid-cols-2">
            <Card className="p-5">
              <CardHeader title="កិច្ចការផ្ទះកំពុងរង់ចាំ" subtitle={`${data.pending_homework ?? 0} មិនទាន់បញ្ចប់`} icon={BookOpen} />
              <div className="mt-4">
                {(data.homework_items || []).length === 0 ? (
                  <EmptyState icon={CheckCircle2} title="គ្មានកិច្ចការផ្ទះកំពុងរង់ចាំទេ" description="កិច្ចការផ្ទះទាំងអស់បានបញ្ចប់ហើយ។" className="py-6" />
                ) : (
                  <ul className="space-y-2">
                    {data.homework_items.map((item) => (
                      <li key={item.id} className="rounded-xl border border-white/8 bg-night-900/40 px-3 py-2.5">
                        <p className="truncate text-sm text-slate-100">{item.title}</p>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span>{item.subject_code || 'ទូទៅ'}</span>
                          <Badge color={dueTone(item.deadline, item.effective_status)}>{relativeTime(item.deadline)}</Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <CardHeader
                title="គម្រោងកំពុងដំណើរការ"
                subtitle="កំពុងធ្វើ និងបានរៀបចំផែនការ"
                icon={FolderKanban}
                action={
                  <Link to="/projects" className="text-xs text-violet-300 hover:text-violet-200">
                    មើលទាំងអស់
                  </Link>
                }
              />
              <div className="mt-4">
                {activeProjects.length === 0 ? (
                  <EmptyState icon={FolderKanban} title="គ្មានគម្រោងកំពុងដំណើរការទេ" description="បង្កើតគម្រោងដើម្បីចាប់ផ្តើមតាមដានវឌ្ឍនភាព។" className="py-6" />
                ) : (
                  <ul className="space-y-3">
                    {activeProjects.map((project) => (
                      <li key={project.id}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm text-slate-100">{project.title}</p>
                          <span className="text-xs font-medium text-slate-300">{project.progress}%</span>
                        </div>
                        <div className="mt-1.5">
                          <ProgressBar value={project.progress} color={project.subject_color || 'violet'} height="h-1.5" />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                          <span>{project.subject_code || 'ផ្ទាល់ខ្លួន'}</span>
                          <span>{project.deadline ? `កំណត់ ${formatDate(project.deadline)}` : 'គ្មានកាលបរិច្ឆេទកំណត់'}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Study goals */}
          <Card className="p-5">
            <CardHeader
              title="គោលដៅសិក្សា"
              subtitle={`បានបញ្ចប់ ${data.goals_summary?.completed ?? 0} នៃ ${data.goals_summary?.total ?? 0}`}
              icon={Target}
              action={
                <Link to="/planner" className="text-xs text-violet-300 hover:text-violet-200">
                  គ្រប់គ្រង
                </Link>
              }
            />
            <div className="mt-4">
              {goals.length === 0 ? (
                <EmptyState icon={Target} title="គ្មានគោលដៅកំពុងដំណើរការទេ" description="កំណត់គោលដៅសិក្សាក្នុងផែនការសិក្សា។" className="py-6" />
              ) : (
                <ul className="space-y-3">
                  {goals.map((goal) => (
                    <li key={goal.id}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm text-slate-100">{goal.title}</p>
                        <span className="shrink-0 text-xs font-medium text-slate-300">{goal.progress}%</span>
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar value={goal.progress} color="emerald" height="h-1.5" />
                      </div>
                      {goal.target_date ? (
                        <p className="mt-1 text-[11px] text-slate-500">គោលដៅ {formatDate(goal.target_date)}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {/* Today's study plan */}
          <Card className="p-5">
            <CardHeader
              title="ផែនការសិក្សាថ្ងៃនេះ"
              subtitle="វគ្គសិក្សាដែលបានកំណត់សម្រាប់ថ្ងៃនេះ"
              icon={CalendarClock}
              action={
                <Link to="/planner" className="text-xs text-violet-300 hover:text-violet-200">
                  ផែនការ
                </Link>
              }
            />
            <div className="mt-4">
              {todayPlans.length === 0 ? (
                <EmptyState icon={CalendarClock} title="គ្មានផែនការសម្រាប់ថ្ងៃនេះទេ" description="បន្ថែមវគ្គសិក្សាក្នុងផែនការសិក្សា។" className="py-6" />
              ) : (
                <ul className="space-y-2">
                  {todayPlans.map((plan) => (
                    <li key={plan.id} className="flex items-center gap-2.5 rounded-xl border border-white/8 bg-night-900/40 px-3 py-2">
                      <span className="h-7 w-1 shrink-0 rounded-full" style={{ backgroundColor: plan.subject_color || '#8b5cf6' }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-slate-100">{plan.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {plan.start_time ? `${formatTime(plan.start_time)}${plan.end_time ? `–${formatTime(plan.end_time)}` : ''}` : 'មិនបានកំណត់ម៉ោង'}
                          {plan.subject_code ? ` · ${plan.subject_code}` : ''}
                        </p>
                      </div>
                      <Badge color={PLAN_STATUSES[plan.status]?.color || 'slate'}>
                        {PLAN_STATUSES[plan.status]?.label || plan.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {/* Reminders */}
          <Card className="p-5">
            <CardHeader title="ការរំលឹក" subtitle="ការរំលឹកដែលមិនទាន់បញ្ចប់" icon={Clock} />
            <div className="mt-4">
              {reminders.length === 0 ? (
                <p className="text-xs text-slate-500">គ្មានការរំលឹកដែលមិនទាន់បញ្ចប់ទេ។</p>
              ) : (
                <ul className="space-y-2">
                  {reminders.map((reminder) => (
                    <li key={reminder.id} className="flex items-start justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate text-slate-100">{reminder.title}</p>
                        {reminder.notes ? <p className="truncate text-[11px] text-slate-500">{reminder.notes}</p> : null}
                      </div>
                      <Badge color="violet">{relativeTime(reminder.remind_at)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {/* Academic progress overview */}
          <Card className="p-5">
            <CardHeader
              title="វឌ្ឍនភាពការសិក្សា"
              subtitle="ក្រេឌីត និងពិន្ទុមធ្យមក្នុងមួយឆ្នាំ"
              icon={GraduationCap}
              action={
                <Link to="/journey" className="text-xs text-violet-300 hover:text-violet-200">
                  ដំណើរសិក្សា
                </Link>
              }
            />
            <div className="mt-4 space-y-3">
              {years.map((year) => {
                const avg = year.average_score !== null && year.average_score !== undefined ? Number(year.average_score) : null;
                return (
                  <div key={year.id}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200">
                        ឆ្នាំទី {year.year_number}
                        <span className="ml-2 text-slate-500">{year.credits} ក្រេឌីត</span>
                      </span>
                      <span className="text-slate-400">{avg !== null ? `${avg.toFixed(1)}%` : '—'}</span>
                    </div>
                    <div className="mt-1.5">
                      <ProgressBar
                        value={avg ?? 0}
                        color={year.status === 'active' ? 'violet' : year.status === 'completed' ? 'emerald' : 'blue'}
                        height="h-1.5"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {year.subject_count} មុខវិជ្ជា · បានដាក់ពិន្ទុ {year.graded_count} · {YEAR_STATUSES[year.status]?.label || year.status}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Quick links */}
          <Card className="p-5">
            <CardHeader title="សកម្មភាពរហ័ស" subtitle="ចូលទៅកាន់ម៉ូឌុលណាមួយភ្លាមៗ" icon={Plus} />
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[
                { to: '/assignments', label: 'កិច្ចការ', icon: ListChecks },
                { to: '/schedule', label: 'កាលវិភាគ', icon: CalendarDays },
                { to: '/subjects', label: 'មុខវិជ្ជា', icon: BookOpen },
                { to: '/groups', label: 'កិច្ចការក្រុម', icon: FolderKanban },
                { to: '/notes', label: 'កំណត់ចំណាំ', icon: StickyNote },
                { to: '/reports', label: 'របាយការណ៍', icon: GraduationCap },
              ].map(({ to, label, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => navigate(to)}
                  className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/3 px-3 py-2.5 text-left text-xs text-slate-200 transition hover:border-violet-400/30 hover:bg-violet-500/10"
                >
                  <Icon className="h-4 w-4 text-violet-300" />
                  {label}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}