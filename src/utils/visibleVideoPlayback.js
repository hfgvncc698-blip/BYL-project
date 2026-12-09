// Keep off-screen/background demonstrations out of the media decoder workload.
export function observeVisibleVideo(video, { document: doc = document, window: win = window } = {}) {
  let disposed = false;
  let inView = !win.IntersectionObserver;
  let pageActive = true;
  const shouldPlay = () => !disposed && pageActive && inView && doc.visibilityState !== 'hidden';
  const sync = () => {
    if (!shouldPlay()) { video.pause(); return; }
    const pending = video.play();
    pending?.then?.(() => { if (!shouldPlay()) video.pause(); }).catch(() => {});
  };
  const observer = win.IntersectionObserver ? new win.IntersectionObserver(entries => {
    inView = entries.some(entry => entry.isIntersecting);
    sync();
  }) : null;
  observer?.observe(video);
  const hide = () => { pageActive = false; sync(); };
  const show = () => { pageActive = true; sync(); };
  const loop = () => {
    if (!shouldPlay()) return;
    if (video.ended || video.currentTime >= 10) { video.currentTime = 0; sync(); }
  };
  doc.addEventListener('visibilitychange', sync);
  win.addEventListener('pagehide', hide);
  win.addEventListener('pageshow', show);
  video.addEventListener('timeupdate', loop);
  video.addEventListener('ended', loop);
  sync();
  return () => {
    disposed = true;
    observer?.disconnect();
    doc.removeEventListener('visibilitychange', sync);
    win.removeEventListener('pagehide', hide);
    win.removeEventListener('pageshow', show);
    video.removeEventListener('timeupdate', loop);
    video.removeEventListener('ended', loop);
    video.pause();
  };
}
