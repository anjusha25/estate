/**
 * Shared Indian Rupee (INR) currency & Indian locale formatting utilities.
 * Produces Indian numbering format: ₹1,000 | ₹25,000 | ₹1,00,000 | ₹10,00,000 | ₹1,00,00,000.
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency = 'INR',
  locale = 'en-IN'
): string {
  const numeric = typeof amount === 'string' ? Number(amount) : (amount ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(safeValue);
}

export function formatCurrencyExact(
  amount: number | string | null | undefined,
  currency = 'INR',
  locale = 'en-IN'
): string {
  const numeric = typeof amount === 'string' ? Number(amount) : (amount ?? 0);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeValue);
}

export function formatDate(value: string | Date, locale = 'en-IN'): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
