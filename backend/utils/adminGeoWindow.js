function parseGeoWindow(value, today) {
  const key = String(value || 'today');
  if (['today', '7d', '30d', 'all'].includes(key)) return { key, day: null };
  if (!/^date:\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const day = key.slice(5);
  const parsed = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day || day > today || day < '2000-01-01') return null;
  return { key, day };
}
module.exports = { parseGeoWindow };
