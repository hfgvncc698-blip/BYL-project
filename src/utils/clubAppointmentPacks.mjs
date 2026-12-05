// Read current server balances, never forecast or recompute attendance in the UI.
export function appointmentPacksUrl({open, enabled = true, loading, event, coach = false}) {
  if (!open || !enabled || loading || !event?.id || !event?.clientId || !['sport','nutrition'].includes(event.type)) return '';
  const client = encodeURIComponent(event.clientId);
  return coach ? `/clubs/coach-clients/${client}/session-packs` : `/clubs/client-administration/${client}/session-packs`;
}
export function appointmentPacks(packs, event) {
  const date = new Date(event?.startsAt || event?.start);
  if (!Number.isFinite(date.getTime())) return [];
  const day = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit'}).format(date);
  const type = event.type === 'sport' ? 'individual' : event.type === 'nutrition' ? 'nutrition' : null;
  return (Array.isArray(packs) ? packs : []).filter(p => p.type === type && !p.cancelled && !p.deleted && p.state !== 'cancelled'
    && p.start <= day && (!p.end || day <= p.end))
    // Do not retain administrative or financial data in this presentation state.
    .map(({id,name,remaining,quantity,reserved,available,state}) => ({id,name,remaining,quantity,reserved,available,state}));
}
export function requestAppointmentPacks(request, url, event, onResult, timeoutMs = 20000) {
  const controller = new AbortController();
  let active = true;
  const timer = setTimeout(() => {
    if (!active) return;
    active = false; controller.abort();
    onResult({status:'error', packs:[]});
  }, timeoutMs);
  Promise.resolve().then(() => active ? request(url, {signal:controller.signal}) : null).then(data => {
    clearTimeout(timer);
    if (active) onResult({status:'ready', packs:appointmentPacks(data?.packs,event)});
  }).catch(() => { clearTimeout(timer); if (active) onResult({status:'error', packs:[]}); });
  return () => {active = false; clearTimeout(timer); controller.abort();};
}
