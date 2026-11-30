// Keep mounted previews warm without decoding every video in a scrolled catalogue.
// Controlled players retain the user's pause/seek choice across visibility changes.
export function observeVideoPlayback(video, { controlled = false, onPlayable, onError } = {}) {
  let disposed = false;
  let visible = typeof IntersectionObserver === 'undefined';
  let wantsPlayback = true;
  let pendingPlay = false;
  let markedPlayable = false;
  let expectedPauses = 0;
  let visibilityRevision = 0;
  const eligible = () => !disposed && visible && !document.hidden;
  const pause = () => {
    if (!video.paused) {
      expectedPauses += 1;
      video.pause();
    }
  };
  const markPlayable = () => {
    if (!disposed && !markedPlayable) {
      markedPlayable = true;
      onPlayable?.();
    }
  };
  const sync = () => {
    if (!eligible()) { pause(); return; }
    if (!wantsPlayback || !video.paused || pendingPlay) return;
    pendingPlay = true;
    const startedAt = visibilityRevision;
    let policyBlocked = false;
    Promise.resolve().then(() => {
      if (eligible() && wantsPlayback) return video.play();
    }).then(() => {
      if (!eligible()) pause();
      else if (!video.paused) markPlayable();
    }).catch(error => {
      policyBlocked = error?.name === 'NotAllowedError';
      // Visibility changes and autoplay policy are not broken media.
      if (!disposed && error?.name !== 'AbortError' && error?.name !== 'NotAllowedError') onError?.();
    }).finally(() => {
      pendingPlay = false;
      // A quick exit/re-entry may abort the previous play while skipping a new
      // one. Retry once for that visibility change, never loop on policy denial.
      if (!policyBlocked && startedAt !== visibilityRevision && eligible()) sync();
    });
  };
  const onReady = () => { markPlayable(); sync(); };
  const onPause = () => {
    if (expectedPauses) { expectedPauses -= 1; return; }
    if (controlled && eligible()) wantsPlayback = false;
  };
  const onPlay = () => {
    if (!eligible()) { pause(); return; }
    wantsPlayback = true;
  };
  const onMediaError = () => { if (!disposed) onError?.(); };
  video.addEventListener('canplay', onReady);
  video.addEventListener('loadeddata', onReady);
  video.addEventListener('pause', onPause);
  video.addEventListener('play', onPlay);
  video.addEventListener('error', onMediaError);
  const onVisibility = () => { visibilityRevision += 1; sync(); };
  document.addEventListener('visibilitychange', onVisibility);
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.target === video && entry.isIntersecting);
    onVisibility();
  }, { threshold: 0.01 });
  observer?.observe(video);
  if (video.readyState >= 2) onReady();
  else sync();
  return () => {
    disposed = true;
    observer?.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    video.removeEventListener('canplay', onReady);
    video.removeEventListener('loadeddata', onReady);
    video.removeEventListener('pause', onPause);
    video.removeEventListener('play', onPlay);
    video.removeEventListener('error', onMediaError);
    pause();
  };
}
