/**
 * Date / formatting helpers used across pages.
 * All API timestamps are ISO-8601 UTC strings ("2026-12-21T09:00:00Z").
 */

const DAY_NAMES = ['ថ្ងៃអាទិត្យ', 'ថ្ងៃចន្ទ', 'ថ្ងៃអង្គារ', 'ថ្ងៃពុធ', 'ថ្ងៃព្រហស្បតិ៍', 'ថ្ងៃសុក្រ', 'ថ្ងៃសៅរ៍'];
const DAY_SHORT = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហ', 'សុក្រ', 'សៅរ៍'];
const MONTH_NAMES = [
  'មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា',
  'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ',
];
const MONTH_SHORT = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];

export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function addMonths(date, months) {
  const d = new Date(date);
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  return d;
}

/** Monday-based week start (ISO). */
export function startOfWeek(date = new Date()) {
  const d = startOfDay(date);
  const day = (d.getDay() + 6) % 7;
  return addDays(d, -day);
}

export function sameDay(a, b) {
  const da = parseDate(a);
  const db = parseDate(b);
  if (!da || !db) return false;
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

/** "YYYY-MM-DD" in local time - the format HTML date inputs and the API expect. */
export function toDateInput(value) {
  const d = parseDate(value) || new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** "YYYY-MM-DDTHH:MM" in local time for <input type="datetime-local">. */
export function toDateTimeInput(value) {
  const d = parseDate(value) || new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}T${hh}:${mm}`;
}

/** Converts a datetime-local input value into an ISO UTC string for the API. */
export function fromDateTimeInput(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function formatDate(value, { month = 'short', year = true } = {}) {
  const d = parseDate(value);
  if (!d) return '—';
  const monthLabelText = month === 'long' ? MONTH_NAMES[d.getMonth()] : MONTH_SHORT[d.getMonth()];
  const parts = [String(d.getDate()), monthLabelText];
  if (year) parts.push(String(d.getFullYear()));
  return parts.join(' ');
}

export function formatLongDate(value) {
  const d = parseDate(value);
  if (!d) return '—';
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatTime(value) {
  if (!value) return '';
  // DB TIME columns come back as "08:00:00".
  const parts = String(value).split(':');
  if (parts.length >= 2 && !String(value).includes('T')) {
    return `${parts[0].padStart(2, '0')}:${parts[1]}`;
  }
  const d = parseDate(value);
  if (!d) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatDateTime(value) {
  const d = parseDate(value);
  if (!d) return '—';
  return `${formatDate(d)} · ${formatTime(d)}`;
}

export function dayName(dayOfWeek) {
  return DAY_SHORT[Number(dayOfWeek) % 7] ?? '';
}

export function dayFullName(dayOfWeek) {
  return DAY_NAMES[Number(dayOfWeek) % 7] ?? '';
}

export function monthLabel(date) {
  const d = parseDate(date) || new Date();
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export function relativeTime(value) {
  const d = parseDate(value);
  if (!d) return '';
  const diff = d.getTime() - Date.now();
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60000);
  const hours = Math.round(abs / 3600000);
  const days = Math.round(abs / 86400000);
  let text;
  if (minutes < 1) text = 'ទើបតែឥឡូវនេះ';
  else if (minutes < 60) text = `${minutes} នាទី`;
  else if (hours < 24) text = `${hours} ម៉ោង`;
  else if (days < 14) text = `${days} ថ្ងៃ`;
  else return formatDate(d);
  if (text === 'ទើបតែឥឡូវនេះ') return text;
  return diff >= 0 ? `ក្នុង ${text} ទៀត` : `${text} មុន`;
}

export function daysUntil(value) {
  const d = parseDate(value);
  if (!d) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

/** Builds a 6-week (42 day) grid for a month view, Monday-first. */
export function monthGrid(monthDate) {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export const USD_TO_KHR_RATE = 4000;

export function formatCurrency(amount, currency = 'USD') {
  const n = Number(amount) || 0;
  if (currency === 'KHR') {
    const riels = Math.round(n * USD_TO_KHR_RATE);
    return `${riels.toLocaleString('en-US', { maximumFractionDigits: 0 })} ៛`;
  }
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

export function formatCurrencyPrecise(amount, currency = 'USD') {
  const n = Number(amount) || 0;
  if (currency === 'KHR') {
    const riels = Math.round(n * USD_TO_KHR_RATE);
    return `${riels.toLocaleString('en-US', { maximumFractionDigits: 0 })} ៛`;
  }
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function initials(name) {
  if (!name) return '?';
  return String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export { DAY_NAMES, DAY_SHORT, MONTH_NAMES, MONTH_SHORT };