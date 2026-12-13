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
const videos = document.querySelectorAll('.card__video');
const io = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) target.play().catch(() => {});
    else target.pause();
  });
}, { threshold: 0.25 });
videos.forEach((v) => io.observe(v));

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
