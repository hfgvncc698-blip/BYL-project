// A lazy nutrition page can still be loading after the URL has changed.
// Only retry if the router never left the original history entry.
export const navigateWithDomFallback = (navigate, path, delay = 650) => {
  const start = window.location.href;
  const key = window.history.state?.key;
  navigate(path);
  if (decodeURI(window.location.pathname) === path) return;
  window.setTimeout(() => {
    if (window.location.href === start && window.history.state?.key === key) {
      window.location.assign(path);
    }
  }, delay);
};
