const navigation = document.querySelector('.site-nav');
const sectionLinks = [...navigation.querySelectorAll('a[href^="#"]')];
const sections = [...document.querySelectorAll('#content section')].filter(
  section => sectionLinks.some(link => link.hash === '#' + section.id)
);
let pendingFrame = null;

function markCurrentLink() {
  pendingFrame = null;
  let currentSection = '#home';
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= innerHeight * .35) {
      currentSection = '#' + section.id;
    }
  }
  if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) {
    currentSection = '#' + sections.at(-1).id;
  }
  for (const link of sectionLinks) {
    if (link.hash === currentSection) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function scheduleCurrentLink() {
  if (pendingFrame === null) pendingFrame = requestAnimationFrame(markCurrentLink);
}
window.addEventListener('scroll', scheduleCurrentLink, { passive: true });
window.addEventListener('resize', scheduleCurrentLink);
window.addEventListener('hashchange', scheduleCurrentLink);
markCurrentLink();

navigation.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const destination = document.getElementById(link.hash.slice(1));
  if (!destination) return;
  destination.focus({ preventScroll: true });
});

// CV banner: only after the computer, and never beside the page's own CV button or over the contact links.
(() => {
  const banner = document.getElementById('cv-banner');
  const hero = document.getElementById('hero-container');
  if (!banner || !hero || !('IntersectionObserver' in window)) return;
  const toggle = banner.querySelector('.cv-banner-toggle');
  function setCollapsed(collapsed) {
    const label = collapsed ? toggle.dataset.show : toggle.dataset.hide;
    banner.classList.toggle('is-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  }
  // The choice lasts for the visit, including a switch between English and Spanish.
  try { setCollapsed(sessionStorage.getItem('cv-banner') === 'collapsed'); } catch {}
  // Old-TV effect: the picture opens from a bright line and shuts back into it.
  const card = banner.querySelector('.cv-banner-body');
  const name = banner.querySelector('.cv-banner-name');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const FULL = 'inset(0px 0px 0px 0px)';
  const LINE = 'inset(calc(100% - 25px) 0px 21px 0px)';
  const DOT = 'inset(calc(100% - 25px) 21px 21px calc(100% - 25px))';
  let running = [];
  function play(element, frames, options) {
    const animation = element.animate(frames, options);
    running.push(animation);
    return animation;
  }
  function stopEffect() {
    running.forEach(animation => animation.cancel());
    running = [];
  }
  function tvOn() {
    stopEffect();
    if (calm.matches || !banner.animate) return;
    const { color, backgroundColor } = getComputedStyle(banner);
    play(banner, [
      { clipPath: DOT, backgroundColor: color, easing: 'ease-out' },
      { clipPath: LINE, backgroundColor: color, offset: .4, easing: 'cubic-bezier(.2, .9, .3, 1)' },
      { clipPath: FULL, backgroundColor: color, offset: .7 },
      { clipPath: FULL, backgroundColor },
    ], 520);
    play(card, [{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 520);
    play(name, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }],
      { duration: 640, delay: 460, fill: 'backwards', easing: `steps(${name.textContent.length})` });
  }
  function tvOff() {
    stopEffect();
    if (calm.matches || !banner.animate) { setCollapsed(true); return; }
    const { color, backgroundColor } = getComputedStyle(banner);
    play(card, [{ opacity: 1 }, { opacity: 0, offset: .3 }, { opacity: 0 }], 380);
    play(banner, [
      { clipPath: FULL, backgroundColor, easing: 'ease-in' },
      { clipPath: LINE, backgroundColor: color, offset: .5, easing: 'ease-in' },
      { clipPath: DOT, backgroundColor: color },
    ], 380).onfinish = () => {
      stopEffect();
      setCollapsed(true);
      play(banner, [{ backgroundColor: color, transform: 'scale(.5)' }, { backgroundColor, transform: 'scale(1)' }],
        { duration: 260, easing: 'cubic-bezier(.2, .9, .3, 1.3)' });
    };
  }
  let wantCollapsed = banner.classList.contains('is-collapsed');
  toggle.addEventListener('click', () => {
    const collapsed = wantCollapsed = !wantCollapsed;
    if (collapsed) {
      tvOff();
    } else {
      setCollapsed(false);
      tvOn();
    }
    try { sessionStorage.setItem('cv-banner', collapsed ? 'collapsed' : 'open'); } catch {}
  });
  const inView = new Map([[hero, true]]);
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => inView.set(entry.target, entry.isIntersecting));
    const visible = ![...inView.values()].some(Boolean);
    const entering = visible && !banner.classList.contains('is-visible');
    banner.classList.toggle('is-visible', visible);
    if (entering && !wantCollapsed) tvOn();
  });
  [hero, document.querySelector('.quick-cv'), document.getElementById('contact')].forEach(el => el && observer.observe(el));
})();
