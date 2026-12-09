(() => {
  const boot = document.querySelector('.crt-boot');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  if (motion.matches || (location.hash && !reloaded)) return;

  try {
    if (!reloaded && sessionStorage.getItem('crt-boot-seen')) return;
    sessionStorage.setItem('crt-boot-seen', '1');
  } catch {
    // The intro also works when browser storage is unavailable.
  }

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const skip = boot.querySelector('button');

  function finish() {
    const restoreFocus = document.activeElement === skip;
    const section = document.getElementById(location.hash.slice(1));
    boot.hidden = true;
    listeners.abort();
    section?.scrollIntoView({ behavior: 'instant' });
    if (restoreFocus) (section || document.getElementById('home'))?.focus({ preventScroll: true });
  }

  boot.addEventListener('animationend', event => {
    if (event.target === boot && !event.pseudoElement) finish();
  }, options);
  boot.addEventListener('click', finish, options);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') finish();
  }, options);
  document.addEventListener('focusin', event => {
    if (!boot.contains(event.target)) finish();
  }, options);
  motion.addEventListener('change', event => {
    if (event.matches) finish();
  }, options);

  boot.hidden = false;
})();
