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
    tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 16}px)`;
  });
  el.addEventListener('mouseleave', () => tip.classList.remove('is-visible'));
});

// Play brand videos only while visible; pause them off-screen.
// Some browsers (iOS/Safari, low-power or data-saver modes) refuse autoplay. When that
// happens the poster stays up, so retry the visible videos on the first click, tap or key.
const videos = document.querySelectorAll('.card__video');
const visible = new Set();
let autoplayBlocked = false;

function tryPlay(v) {
  v.muted = true; // required for autoplay
  const p = v.play();
  if (p) p.catch(() => { autoplayBlocked = true; });
}

const io = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) { visible.add(target); tryPlay(target); }
    else { visible.delete(target); target.pause(); }
  });
}, { rootMargin: '300px 0px', threshold: 0 }); // start a little before the card scrolls into view
videos.forEach((v) => io.observe(v));

['pointerdown', 'touchstart', 'keydown'].forEach((evt) =>
  addEventListener(evt, () => {
    if (!autoplayBlocked) return;
    autoplayBlocked = false;
    visible.forEach(tryPlay);
  }, { passive: true })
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
