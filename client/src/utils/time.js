const UNITS = [
  ['year', 31536000], ['month', 2592000], ['week', 604800],
  ['day', 86400], ['hour', 3600], ['minute', 60],
];
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

// "just now", "5 minutes ago", "yesterday", ...
export function timeAgo(date, now = Date.now()) {
  const seconds = Math.round((new Date(date).getTime() - now) / 1000);
  // Round the magnitude, not the signed value (Math.round(-1.5) is -1 in JS).
  const round = (n) => Math.sign(n) * Math.round(Math.abs(n));
  if (Math.abs(seconds) < 45) return 'just now';
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size || unit === 'minute') return rtf.format(round(seconds / size), unit);
  }
  return 'just now';
}
