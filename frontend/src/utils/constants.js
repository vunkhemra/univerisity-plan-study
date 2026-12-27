/**
 * Shared label + colour dictionaries for enum values used by the API.
 */

export const ASSIGNMENT_CATEGORIES = {
  individual: { label: 'កិច្ចការបុគ្គល', short: 'បុគ្គល', color: 'violet' },
  group: { label: 'កិច្ចការក្រុម', short: 'ក្រុម', color: 'blue' },
  homework: { label: 'កិច្ចការផ្ទះ', short: 'កិច្ចការផ្ទះ', color: 'amber' },
  project: { label: 'គម្រោង', short: 'គម្រោង', color: 'emerald' },
  exam: { label: 'ការប្រឡង', short: 'ប្រឡង', color: 'rose' },
};

export const ASSIGNMENT_STATUSES = {
  pending: { label: 'កំពុងរង់ចាំ', color: 'amber' },
  in_progress: { label: 'កំពុងធ្វើ', color: 'blue' },
  completed: { label: 'បានបញ្ចប់', color: 'emerald' },
  overdue: { label: 'ហួសកំណត់', color: 'rose' },
};

export const PRIORITIES = {
  low: { label: 'ទាប', color: 'slate' },
  medium: { label: 'មធ្យម', color: 'blue' },
  high: { label: 'ខ្ពស់', color: 'rose' },
};

export const GROUP_STATUSES = {
  planned: { label: 'បានរៀបចំផែនការ', color: 'slate' },
  in_progress: { label: 'កំពុងដំណើរការ', color: 'blue' },
  completed: { label: 'បានបញ្ចប់', color: 'emerald' },
};

export const PROJECT_STATUSES = {
  planned: { label: 'បានរៀបចំផែនការ', color: 'slate' },
  in_progress: { label: 'កំពុងដំណើរការ', color: 'blue' },
  completed: { label: 'បានបញ្ចប់', color: 'emerald' },
  on_hold: { label: 'ផ្អាកបណ្តោះអាសន្ន', color: 'amber' },
};

export const VERIFICATION_STATUSES = {
  pending: { label: 'កំពុងរង់ចាំ', color: 'amber' },
  verified: { label: 'បានផ្ទៀងផ្ទាត់', color: 'emerald' },
  rejected: { label: 'បានបដិសេធ', color: 'rose' },
};

export const PLAN_TYPES = {
  daily: 'ប្រចាំថ្ងៃ',
  weekly: 'ប្រចាំសប្តាហ៍',
  monthly: 'ប្រចាំខែ',
};

export const PLAN_CATEGORIES = {
  study: 'សិក្សា',
  revision: 'រំលឹកមេរៀន',
  exam_prep: 'ត្រៀមប្រឡង',
  reading: 'អានសៀវភៅ',
  practice: 'អនុវត្ត',
  other: 'ផ្សេងៗ',
};

export const PLAN_STATUSES = {
  planned: { label: 'បានរៀបចំផែនការ', color: 'slate' },
  in_progress: { label: 'កំពុងធ្វើ', color: 'blue' },
  completed: { label: 'បានបញ្ចប់', color: 'emerald' },
};

export const GOAL_STATUSES = {
  active: { label: 'កំពុងដំណើរការ', color: 'blue' },
  completed: { label: 'បានបញ្ចប់', color: 'emerald' },
  paused: { label: 'បានផ្អាក', color: 'amber' },
};

export const GRADE_TYPES = {
  assignment: 'កិច្ចការ',
  quiz: 'សំណួរខ្លី (Quiz)',
  midterm: 'ប្រឡងពាក់កណ្តាលឆមាស',
  final: 'ប្រឡងបញ្ចប់ឆមាស',
  project: 'គម្រោង',
  other: 'ផ្សេងៗ',
};

export const ACHIEVEMENT_CATEGORIES = {
  award: 'ពានរង្វាន់',
  scholarship: 'អាហារូបករណ៍',
  certification: 'វិញ្ញាបនបត្រ',
  honor: 'កិត្តិយស',
  competition: 'ការប្រកួតប្រជែង',
  other: 'ផ្សេងៗ',
};

export const YEAR_STATUSES = {
  upcoming: { label: 'នឹងមកដល់', color: 'slate' },
  active: { label: 'កំពុងសិក្សា', color: 'blue' },
  completed: { label: 'បានបញ្ចប់', color: 'emerald' },
};

export const LETTER_GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];

export const SUBJECT_COLORS = [
  '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#a78bfa', '#ec4899',
];

export const DAY_OPTIONS = [
  { value: 1, label: 'ថ្ងៃចន្ទ' },
  { value: 2, label: 'ថ្ងៃអង្គារ' },
  { value: 3, label: 'ថ្ងៃពុធ' },
  { value: 4, label: 'ថ្ងៃព្រហស្បតិ៍' },
  { value: 5, label: 'ថ្ងៃសុក្រ' },
  { value: 6, label: 'ថ្ងៃសៅរ៍' },
  { value: 0, label: 'ថ្ងៃអាទិត្យ' },
];