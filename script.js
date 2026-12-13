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
