// Short numbers: 987, 12.3K, 4.56M ... 1.2Qa, then scientific.
const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'];
export function fmt(n) {
  if (!Number.isFinite(n)) return '0';
  const s = n < 0 ? '-' : ''; n = Math.abs(n);
  if (n < 10 && n % 1 > 0.05) return s + n.toFixed(1);
  if (n < 1000) return s + Math.floor(n);
  if (n < 1e4) return s + Math.floor(n).toLocaleString('en-US');
  let i = 0;
  while (n >= 999.95 && i < UNITS.length) { n /= 1000; i++; }
  if (i >= UNITS.length) return s + (n * 1000 ** i).toExponential(2);
  return s + (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + UNITS[i];
}
export function clock(sec) {
  const s = Math.floor(sec); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : m ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}
