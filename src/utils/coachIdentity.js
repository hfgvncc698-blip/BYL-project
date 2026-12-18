import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, updateCurrentUser } from 'firebase/auth';
import { doc, getFirestore, onSnapshot } from 'firebase/firestore';
import app, { auth } from '../firebaseConfig';
import { apiFetch } from './api';

const identity = () => getAuth(initializeApp(app.options, 'byl-identity'));

async function principal() {
  const active = auth.currentUser;
  if (!active) throw Error('reconnect');
  if (!/^cs_[a-f0-9]{32}$/.test(active.uid)) return active;
  const vault = identity();
  await vault.authStateReady();
  const { claims } = await active.getIdTokenResult();
  if (!vault.currentUser || vault.currentUser.uid !== claims.coachRootUid) throw Error('reconnect');
  return vault.currentUser;
}

// Use the original login even when the displayed workspace is a club alias.
export async function watchInvitations(uid, signal, invalidate) {
  const root = await principal();
  if (signal.aborted || auth.currentUser?.uid !== uid) return;
  const marker = doc(getFirestore(root.auth.app), 'coachSpaceSignals', root.uid);
  const stop = onSnapshot(marker, { includeMetadataChanges: true }, snapshot => {
    if (signal.aborted || snapshot.metadata.fromCache || auth.currentUser?.uid !== uid) return;
    if (snapshot.exists()) invalidate(snapshot.data().revision);
  }, () => {
    // Menu opening and foreground refresh still work if live updates are unavailable.
  });
  signal.addEventListener('abort', stop, { once: true });
}

export async function identityRequest(path = '/coach-spaces', body) {
  const root = await principal();
  const token = await root.getIdToken();
  return apiFetch('/clubs' + path, {
    headers: { Authorization: 'Bearer ' + token },
    ...(body && { method: 'POST', body: JSON.stringify(body) }),
  });
}

export async function openSpace(space) {
  const active = auth.currentUser;
  const root = await principal();
  if (space.uid === root.uid) {
    await root.getIdToken(true);
    if (active !== auth.currentUser) throw Error('reconnect');
    return updateCurrentUser(auth, root);
  }
  const { token } = await identityRequest('/coach-spaces/' + encodeURIComponent(space.uid) + '/token', {});
  if (active !== auth.currentUser) throw Error('reconnect');
  if (active === root) await updateCurrentUser(identity(), root);
  if (active !== auth.currentUser) throw Error('reconnect');
  // firebaseConfig locks the previous session and reloads all open tabs.
  return signInWithCustomToken(auth, token);
}
