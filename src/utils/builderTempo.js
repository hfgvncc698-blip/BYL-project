// Presentation only: never rewrite a legacy tempo until the coach edits it.
export function tempoPhases(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw === '0') return ['0', '0', '0', '0'];
  const parts = /^[\dXx]{3,4}$/.test(raw) ? raw.split('') : raw.split(/\s*[-–/]\s*/);
  if ((parts.length === 3 || parts.length === 4) && parts.every(p => /^(?:\d+(?:[.,]\d+)?|x)$/i.test(p))) {
    return [...parts, ...Array(4 - parts.length).fill('0')];
  }
  return null;
}
export function serializeTempoPhases(parts) {
  if (parts.length !== 4 || !parts.every(p => /^(?:\d+(?:[.,]\d+)?|x)$/i.test(p))) return null;
  return parts.map(p => p.replace(',', '.').toUpperCase()).join('-');
}
export function normalizeTempoPhase(value) {
  const text = String(value).replace(',', '.');
  if (!text || text === '.') return '0';
  return text.replace(/^\./, '0.').replace(/\.$/, '').toUpperCase();
}
