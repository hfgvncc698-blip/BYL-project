import { useEffect, useSyncExternalStore } from "react";
import { onPrivateSessionChange, privateSessionVersion } from "../utils/privateSession";

const subscribers = new Set();
const subscribe = callback => {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
};
let summary = null;
let pending = null;
let expiration;

function publish(next) {
  summary = next;
  subscribers.forEach(callback => callback());
}

onPrivateSessionChange(() => {
  clearTimeout(expiration);
  pending = null;
  publish(null);
});

// Retain only counts and expiration times, never the invitation or club details.
export function updateSpaceSummary(uid, data) {
  pending = null;
  const active = data.spaces.filter(space => space.status === "active");
  const deadlines = data.invitations.map(invite => invite.expiresAt);
  const primaryClub = active.some(space => space.primary && space.clubId);
  const hasIndependent = active.some(space => !space.clubId);
  function update() {
    clearTimeout(expiration);
    const now = Date.now();
    const valid = deadlines.filter(time => time > now);
    publish({
      uid, count: valid.length, visible: active.length > 1 || valid.length > 0,
      canCreate: primaryClub && !hasIndependent,
    });
    if (valid.length) expiration = setTimeout(update, Math.min(...valid) - now);
  }
  update();
}

// Share the in-flight request with the spaces page, without caching club details.
const detailSubscribers = new Set();
export function subscribeSpaceDetails(uid, onData, onError) {
  const listener = { uid, onData, onError };
  detailSubscribers.add(listener);
  refreshSpaces(uid);
  return () => { detailSubscribers.delete(listener); };
}

export async function refreshSpaces(uid, invalidate = false) {
  // A signal supersedes a GET started before the invitation was committed.
  if (pending && !invalidate) return;
  const version = privateSessionVersion();
  const ticket = {};
  pending = ticket;
  try {
    const { identityRequest } = await import("../utils/coachIdentity");
    if (pending !== ticket) return;
    const data = await identityRequest();
    if (pending !== ticket || version !== privateSessionVersion()) return;
    updateSpaceSummary(uid, data);
    for (const listener of detailSubscribers) {
      if (listener.uid === uid) listener.onData(data);
    }
  } catch (error) {
    // A transient failure must not erase a confirmed result for this session.
    if (pending !== ticket || version !== privateSessionVersion()) return;
    pending = null;
    for (const listener of detailSubscribers) {
      if (listener.uid === uid) listener.onError(error);
    }
  }
}

export function useCoachSpaces(user, enabled = true, { menuOpen = false, live = false } = {}) {
  const uid = user?.role === "coach" && user.accountType !== "club_owner" && user.clubRole !== "owner" ? user.uid : null;
  const current = useSyncExternalStore(subscribe, () => summary);
  useEffect(() => {
    if (!uid || !enabled) return;
    let controller;
    let revision;
    const stop = () => controller?.abort();
    const load = () => {
      stop();
      if (document.hidden) return;
      refreshSpaces(uid);
      if (!live) return;
      controller = new AbortController();
      const { signal } = controller;
      import("../utils/coachIdentity").then(({ watchInvitations }) => {
        if (signal.aborted) return;
        return watchInvitations(uid, signal, next => {
          if (next === revision) return;
          revision = next;
          refreshSpaces(uid, true);
        });
      }).catch(() => { /* Keep the normal menu refresh on identity failure. */ });
    };
    const unsubscribe = onPrivateSessionChange(stop);
    load();
    document.addEventListener("visibilitychange", load);
    return () => {
      stop();
      unsubscribe();
      document.removeEventListener("visibilitychange", load);
    };
  }, [uid, enabled, live]);
  useEffect(() => {
    if (uid && enabled && menuOpen) refreshSpaces(uid);
  }, [uid, enabled, menuOpen]);
  return uid && current?.uid === uid ? current : null;
}
