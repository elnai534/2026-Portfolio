// Blurb that follows the mouse over elements with a data-follow attribute.
const tip = document.createElement('div');
tip.className = 'follow-tip';
document.body.appendChild(tip);

document.querySelectorAll('[data-follow]').forEach((el) => {
  el.addEventListener('mouseenter', () => {
    tip.textContent = el.dataset.follow;
    tip.classList.add('is-visible');
  });
  el.addEventListener('mousemove', (e) => {
    const x = Math.min(e.clientX + 16, innerWidth - tip.offsetWidth - 12);
    const y = Math.min(e.clientY + 16, innerHeight - tip.offsetHeight - 12);
    tip.style.transform = `translate(${x}px, ${y}px)`;
  });
  el.addEventListener('mouseleave', () => tip.classList.remove('is-visible'));
});

// Play brand videos only while visible; pause them off-screen.
// Safari rejects play() while the page is hidden (background tab, restored tab) and in
// low-power mode, so a rejected video is retried when the page becomes visible, when the
// video has data, and on the first user gesture. The poster stays up until then.
const videos = document.querySelectorAll('.card__video');
const visible = new Set();

function tryPlay(v) {
  if (!v.paused) return;
  v.muted = true; // required for autoplay
  const p = v.play();
  if (p) p.catch(() => {});
}
const retryVisible = () => visible.forEach(tryPlay);

const io = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) { visible.add(target); tryPlay(target); }
    else { visible.delete(target); target.pause(); }
  });
}, { rootMargin: '300px 0px', threshold: 0 }); // start a little before the card scrolls into view
videos.forEach((v) => {
  io.observe(v);
  v.addEventListener('loadeddata', () => { if (visible.has(v)) tryPlay(v); });
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) retryVisible(); });
addEventListener('pageshow', retryVisible);
['pointerdown', 'touchend', 'click', 'keydown'].forEach((evt) =>
  addEventListener(evt, retryVisible, { passive: true })
);

// Back to top.
document.querySelector('.to-top').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Nav: highlight the section in view.
const links = [...document.querySelectorAll('.nav__link')];
const sections = ['about', 'work', 'side-quests'].map((id) => document.getElementById(id));
function setActive(link) {
  links.forEach((l) => l.classList.toggle('is-active', l === link));
}
function updateNav() {
  if (window.scrollY < 80) return setActive(links[0]);
  let current = links[1];
  sections.forEach((sec, i) => {
    if (sec.getBoundingClientRect().top <= 140) current = links[i + 1];
  });
  setActive(current);
}
window.addEventListener('scroll', updateNav, { passive: true });
updateNav();

// Light / dark toggle (header button). Light is the default.
const themeBtn = document.querySelector('.header__button');
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === 'dark';
  themeBtn.setAttribute('aria-pressed', String(dark));
  themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
themeBtn.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('theme', next); } catch (e) {}
});
