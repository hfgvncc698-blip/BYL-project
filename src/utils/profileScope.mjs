// Firestore map keys are unordered. Compare their values without treating a
// new insertion order as a change of access. Keep arrays ordered, preserve
// JSON/toJSON semantics (including Firestore Timestamps), and do not omit
// any of the scope fields chosen by AuthContext.
export function serializeProfileScope(fields) {
  return JSON.stringify(fields, (_key, value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return value;
    }
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
  });
}
