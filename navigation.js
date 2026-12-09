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
