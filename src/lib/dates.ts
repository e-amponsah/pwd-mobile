export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** "today", "yesterday", "3 days ago", else a date. */
export function relativeDay(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
}

/** KNUST runs two semesters: roughly Jan–Jul and Aug–Dec. */
export function currentSemesterStart(now = new Date()) {
  const y = now.getFullYear();
  return now.getMonth() >= 7 ? new Date(y, 7, 1) : new Date(y, 0, 1);
}
