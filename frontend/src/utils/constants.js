/**
 * Shared label + colour dictionaries for enum values used by the API.
 */

export const ASSIGNMENT_CATEGORIES = {
  individual: { label: 'Individual Assignment', short: 'Individual', color: 'violet' },
  group: { label: 'Group Assignment', short: 'Group', color: 'blue' },
  homework: { label: 'Homework', short: 'Homework', color: 'amber' },
  project: { label: 'Project', short: 'Project', color: 'emerald' },
  exam: { label: 'Exam', short: 'Exam', color: 'rose' },
};

export const ASSIGNMENT_STATUSES = {
  pending: { label: 'Pending', color: 'amber' },
  in_progress: { label: 'In Progress', color: 'blue' },
  completed: { label: 'Completed', color: 'emerald' },
  overdue: { label: 'Overdue', color: 'rose' },
};

export const PRIORITIES = {
  low: { label: 'Low', color: 'slate' },
  medium: { label: 'Medium', color: 'blue' },
  high: { label: 'High', color: 'rose' },
};

export const GROUP_STATUSES = {
  planned: { label: 'Planned', color: 'slate' },
  in_progress: { label: 'In Progress', color: 'blue' },
  completed: { label: 'Completed', color: 'emerald' },
};

export const PROJECT_STATUSES = {
  planned: { label: 'Planned', color: 'slate' },
  in_progress: { label: 'In Progress', color: 'blue' },
  completed: { label: 'Completed', color: 'emerald' },
  on_hold: { label: 'On Hold', color: 'amber' },
};

export const VERIFICATION_STATUSES = {
  pending: { label: 'Pending', color: 'amber' },
  verified: { label: 'Verified', color: 'emerald' },
  rejected: { label: 'Rejected', color: 'rose' },
};

export const PLAN_TYPES = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export const PLAN_CATEGORIES = {
  study: 'Study',
  revision: 'Revision',
  exam_prep: 'Exam Prep',
  reading: 'Reading',
  practice: 'Practice',
  other: 'Other',
};

export const PLAN_STATUSES = {
  planned: { label: 'Planned', color: 'slate' },
  in_progress: { label: 'In Progress', color: 'blue' },
  completed: { label: 'Completed', color: 'emerald' },
};

export const GOAL_STATUSES = {
  active: { label: 'Active', color: 'blue' },
  completed: { label: 'Completed', color: 'emerald' },
  paused: { label: 'Paused', color: 'amber' },
};

export const GRADE_TYPES = {
  assignment: 'Assignment',
  quiz: 'Quiz',
  midterm: 'Midterm',
  final: 'Final',
  project: 'Project',
  other: 'Other',
};

export const ACHIEVEMENT_CATEGORIES = {
  award: 'Award',
  scholarship: 'Scholarship',
  certification: 'Certification',
  honor: 'Honor',
  competition: 'Competition',
  other: 'Other',
};

export const YEAR_STATUSES = {
  upcoming: { label: 'Upcoming', color: 'slate' },
  active: { label: 'Active', color: 'blue' },
  completed: { label: 'Completed', color: 'emerald' },
};

export const LETTER_GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];

export const SUBJECT_COLORS = [
  '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#a78bfa', '#ec4899',
];

export const DAY_OPTIONS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
];