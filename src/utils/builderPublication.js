// Coordinate UI stages only. Persistence and retry IDs remain owned by the
// existing confirmed creation/assignment operations.
export async function runBuilderPublication({ lock, saved, version, mode, save, assign, onSaved }) {
  if (lock.current) return { status: 'busy' };
  lock.current = true;
  try {
    let publication = saved;
    if (!publication || publication.editVersion !== version()) {
      publication = await save();
      if (!publication) return { status: 'save-unconfirmed' };
      onSaved(publication);
    }
    if (publication.editVersion !== version()) return { status: 'changed' };
    if (mode === 'library') return { status: 'saved', publication };
    const assigned = await assign(publication);
    return { status: assigned ? 'assigned' : 'assignment-unconfirmed', publication };
  } finally {
    lock.current = false;
  }
}
