/* Public dates read as 2 Nov 2026, never as the raw ISO string the database returns.
   The public tournament page used to print t.starts_on.slice(0,10), so a chip read
   "2026-11-02". Kept in its own module so the format is testable and any other
   public surface can use the same label. */
const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function dateLabel(iso?: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return iso.slice(0, 10);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

/* "2 Nov 2026" for a single day, "2 Nov 2026 to 4 Nov 2026" for a range. */
export function dateRangeLabel(start?: string | null, end?: string | null): string {
  if (!start) return '';
  const from = dateLabel(start);
  if (!end || end.slice(0, 10) === start.slice(0, 10)) return from;
  return `${from} to ${dateLabel(end)}`;
}
