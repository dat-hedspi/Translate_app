import { t } from '../i18n';

/** Ngày giờ theo giờ máy: dd/mm/yyyy HH:mm (giống phần đầu memo). */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return t('memo.duration.lessThanMinute');
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return t('memo.duration.minutes', { m });
  return m === 0 ? t('memo.duration.hours', { h }) : t('memo.duration.hoursMinutes', { h, m });
}
