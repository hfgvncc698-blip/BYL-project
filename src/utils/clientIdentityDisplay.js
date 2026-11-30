import { canonicalSharedClientFields, sharedClientFieldPresent } from './sharedClientFields.js';

export function clientDisplayName(profile = {}) {
  profile = profile || {};
  const canonical = canonicalSharedClientFields(profile);
  if (sharedClientFieldPresent(profile,'firstName') || sharedClientFieldPresent(profile,'lastName')) {
    return [canonical.firstName,canonical.lastName].filter(Boolean).join(' ');
  }
  return String(profile.fullName || profile.displayName || profile.name || '').trim();
}

// Read projection only: use the already authorized directory, never change the
// stored appointment or reinterpret a custom/group title.
export function projectCalendarClientNames(events, clients, nutritionTitleFor) {
  const byId = new Map(clients.map(client => [client.id,client]));
  return events.map(event => {
    if (event.type === 'group') return event;
    const client = byId.get(event.clientId);
    if (!client) return event;
    const hasIdentity = sharedClientFieldPresent(client,'firstName') || sharedClientFieldPresent(client,'lastName') || clientDisplayName(client);
    if (!hasIdentity) return event;
    const name = clientDisplayName(client);
    const old = String(event._clientName || event.clientName || '').trim();
    const next = {...event, _clientName:name, clientName:name};
    const nutritionOld = old && nutritionTitleFor?.(old);
    if (nutritionOld && event._sessionTitle === nutritionOld) next._sessionTitle = nutritionTitleFor(name);
    if (nutritionOld && event.title === nutritionOld) next.title = nutritionTitleFor(name);
    else if (old) {
      const candidates = [event._programmeName, 'Nutrition', 'Club', ''].map(part =>
        [old,part,event._sessionTitle].filter(Boolean).join(' - '));
      if (event.title === old) next.title = name;
      else if (candidates.includes(event.title)) {
        next.title = [name,event.title.slice(old.length + 3)].filter(Boolean).join(' - ');
        if (nutritionOld && next._sessionTitle !== event._sessionTitle) next.title = next.title.replace(nutritionOld,next._sessionTitle);
      }
    }
    return next;
  });
}
