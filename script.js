// Blurb that follows the mouse over elements with a data-follow attribute.
const tip = document.createElement('div');
tip.className = 'follow-tip';
document.body.appendChild(tip);

document.querySelectorAll('[data-follow]').forEach((el) => {
  el.addEventListener('mouseenter', () => {
    if (openCard) return; // no blurb while a case study is open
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

// Case study: clicking a project box opens it in place (same tab); Esc or the close button returns.
const caseEl = document.createElement('div');
caseEl.className = 'case';
caseEl.hidden = true;
caseEl.innerHTML = `
  <div class="case__backdrop"></div>
  <button class="case__close" type="button" aria-label="Close case study">
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
  </button>
  <article class="case__panel" role="dialog" aria-modal="true" aria-labelledby="case-title">
    <div class="case__media"></div>
    <div class="case__body">
      <div class="case__head">
        <h2 id="case-title"></h2>
        <p class="case__blurb"></p>
        <p class="case__soon">Full case study coming soon.</p>
      </div>
      <div class="case__content"></div>
    </div>
    <div class="case__more"></div>
  </article>`;
document.body.appendChild(caseEl);
const panel = caseEl.querySelector('.case__panel');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let openCard = null;
let closing = false;
let finishClose = null; // finishes an in-progress close right away

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

// The panel is always laid out at its final size. To make it look like box `r`, scale it
// uniformly and crop it with clip-path, so animating costs a transform, not a re-layout.
// The panel's shape when it looks like the card (rect r). Only the media part of the panel is
// shown, cropped the way the card crops it, so the hand-off to the real card has no jump.
function morph(r, to, radius, mediaH = to.height) {
  const s = Math.max(r.width / to.width, r.height / mediaH);
  const wx = (to.width - r.width / s) / 2;
  const wy = (mediaH - r.height / s) / 2;
  const bottom = to.height - wy - r.height / s;
  return {
    transform: `translate(${r.left - to.left - wx * s}px, ${r.top - to.top - wy * s}px) scale(${s})`,
    clipPath: `inset(${wy}px ${wx}px ${bottom}px ${wx}px round ${radius / s}px)`,
  };
}
const FULL = { transform: 'none', clipPath: 'inset(0px round 24px)' }; // the picture card, at rest
// The outer card is always laid out full size too; to look like box `r` it shows only a window of
// itself shaped like `r` (clip-path), and the window grows to the whole card. P is its resting rect.
function sheet(r, P) {
  const t = r.top - P.top, l = r.left - P.left;
  return { clipPath: `inset(${t}px ${P.width - l - r.width}px ${P.height - t - r.height}px ${l}px round 32px)` };
}
const FULL_SHEET = { clipPath: 'inset(0px round 32px)' };

function openCase(card) {
  if (finishClose) finishClose(); // clicking another box mid-close: wrap that close up first
  if (openCard) return;
  openCard = card;
  tip.style.transition = 'none'; // hide the blurb at once instead of fading it over the opening panel
  tip.classList.remove('is-visible');
  void tip.offsetWidth;
  tip.style.transition = '';
  // Most boxes open the same picture they show. A box with data-expand-video opens a different
  // video instead (CoCo: the box plays the website, the opened page shows the design system).
  const swap = card.dataset.expandVideo;
  let media;
  if (swap) {
    media = document.createElement('video');
    media.src = swap;
    media.poster = card.dataset.expandPoster || '';
    media.preload = 'auto';
    media.setAttribute('aria-label', card.getAttribute('aria-label') + ' design system');
  } else {
    media = card.querySelector('video, img').cloneNode(true);
  }
  const startAt = !swap && card.querySelector('video') ? card.querySelector('video').currentTime : 0;
  if (media.tagName === 'VIDEO') {
    // Carry on from the moment the card's video was at, instead of starting over.
    const openedAt = performance.now();
    const expected = () => (startAt + (performance.now() - openedAt) / 1000) % (media.duration || Infinity);
    const seek = () => { try { media.currentTime = expected(); } catch (e) {} };
    // Chrome and Safari can restart a fresh video when it starts loading, so check a few times.
    ['loadedmetadata', 'loadeddata', 'canplay', 'playing'].forEach((evt) =>
      media.addEventListener(evt, () => { if (Math.abs(media.currentTime - expected()) > 0.4) seek(); }, { once: true })
    );
    media.removeAttribute('preload');
    media.autoplay = true;
    media.muted = true;
    media.loop = true;
    media.playsInline = true;
  }
  caseEl.querySelector('.case__media').replaceChildren(media);
  // More cards under the main picture: data-more-videos lists extra clips, one card each.
  const more = caseEl.querySelector('.case__more');
  moreObserver && moreObserver.disconnect();
  more.replaceChildren(...(card.dataset.moreVideos || '').split(/\s+/).filter(Boolean).map((src) => {
    const box = document.createElement('div');
    box.className = 'case__extra';
    const v = document.createElement('video');
    v.dataset.src = src;
    v.poster = src.replace('assets/videos/', 'assets/img/posters/').replace(/\.mp4$/, '.jpg');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('aria-label', card.getAttribute('aria-label') + ' video');
    box.append(v);
    return box;
  }));
  caseEl.querySelector('h2').textContent = card.getAttribute('aria-label');
  caseEl.querySelector('.case__blurb').textContent = card.dataset.follow || '';
  // Boxes with a case study (data-case) show its text under the picture; the rest say it's coming.
  const tpl = card.dataset.case && document.getElementById('case-' + card.dataset.case);
  caseEl.querySelector('.case__content').replaceChildren(...(tpl ? [tpl.content.cloneNode(true)] : []));
  caseEl.querySelector('.case__soon').hidden = !!tpl;
  caseEl.hidden = false;
  document.documentElement.style.overflow = 'hidden';
  videos.forEach((v) => v.pause()); // one playing video at a time keeps the panel smooth
  if (media.tagName === 'VIDEO') { const p = media.play(); if (p) p.catch(() => {}); }

  const src = card.querySelector('video, img');
  const nw = swap ? +card.dataset.expandRatio || 1 : src.videoWidth || src.naturalWidth;
  const nh = swap ? 1 : src.videoHeight || src.naturalHeight;
  const cr = card.getBoundingClientRect();
  // The picture is a box of its own, as wide as the screen allows (even margins all round) and as
  // tall as the asset's own shape needs, so nothing is cropped. Picture and text scroll together.
  panel.style.setProperty('--ratio', nw && nh ? nw / nh : cr.width / cr.height);
  panel.scrollTop = 0;
  const mediaBox = caseEl.querySelector('.case__media');
  const to = mediaBox.getBoundingClientRect();
  const P = panel.getBoundingClientRect();
  const ms = reduceMotion.matches ? 0 : 550;
  // Card within a card: the box grows into the outer card, and the box's picture settles into
  // place inside it as a card of its own.
  panel.classList.add('is-morphing');
  panel.animate([sheet(cr, P), FULL_SHEET], { duration: ms, easing: EASE }).finished.then(
    () => { if (!closing) panel.classList.remove('is-morphing'); }, () => {});
  mediaBox.animate([morph(cr, to, 32, to.height), FULL], { duration: ms, easing: EASE });
  caseEl.querySelector('.case__backdrop').animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' });
  const late = { duration: ms * 0.6, delay: ms * 0.4, easing: 'ease-out', fill: 'backwards' };
  [caseEl.querySelector('.case__more'), caseEl.querySelector('.case__body')].forEach((el) =>
    el.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], late));
  caseEl.querySelector('.case__close').animate([{ opacity: 0 }, { opacity: 1 }], late);
  if (swap && ms) {
    // Different picture from the box: cross-fade into it, keeping the box visible underneath for a moment.
    panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms * 0.4, easing: 'ease-out', fill: 'backwards' });
    setTimeout(() => { if (openCard === card && !closing) card.style.visibility = 'hidden'; }, ms * 0.4);
  } else {
    card.style.visibility = 'hidden';
  }
  watchMore();
  caseEl.querySelector('.case__close').focus({ preventScroll: true });
}

let moreObserver = null;
function watchMore() {
  const vids = [...caseEl.querySelectorAll('.case__extra video')];
  if (!vids.length) return;
  moreObserver = new IntersectionObserver((entries) => entries.forEach((en) => {
    const v = en.target;
    if (en.isIntersecting) {
      if (!v.src) v.src = v.dataset.src;
      const p = v.play(); if (p) p.catch(() => {});
    } else v.pause();
  }), { root: panel, rootMargin: '200px 0px' });
  vids.forEach((v) => moreObserver.observe(v));
}

function closeCase() {
  if (!openCard || closing) return;
  closing = true;
  const card = openCard;
  const mediaBox = caseEl.querySelector('.case__media');
  // Scrolled down, the picture is off screen, so there is nothing to shrink back: just fade out.
  const scrolled = panel.scrollTop > 8;
  const from = mediaBox.getBoundingClientRect();
  const P = panel.getBoundingClientRect();
  const to = card.getBoundingClientRect();
  const ms = reduceMotion.matches ? 0 : scrolled ? 220 : 450;
  // The panel's video keeps playing while it shrinks, so park the card's video where the
  // panel's will be when the animation ends. Then the card carries on without a rewind.
  const panelVideo = caseEl.querySelector('.case__media video');
  const cardVideo = card.querySelector('video');
  if (panelVideo && cardVideo && !card.dataset.expandVideo) {
    try {
      let t = panelVideo.currentTime + ms / 1000;
      if (cardVideo.duration) t %= cardVideo.duration;
      cardVideo.currentTime = t;
    } catch (e) {}
  }
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    finishClose = null;
    // Drop the close animations (fill: forwards) so they can't override the next open.
    caseEl.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    caseEl.hidden = true;
    panel.classList.remove('is-morphing');
    card.style.visibility = '';
    document.documentElement.style.overflow = '';
    caseEl.querySelector('.case__media').replaceChildren();
    moreObserver && moreObserver.disconnect();
    caseEl.querySelector('.case__more').replaceChildren(); // also stops the extra videos
    openCard = null;
    closing = false;
    card.focus({ preventScroll: true });
    retryVisible(); // resume the visible card videos
  };
  finishClose = done;
  setTimeout(done, ms + 150); // animations pause in hidden tabs, so don't rely on them to finish
  caseEl.querySelector('.case__backdrop').animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
  [caseEl.querySelector('.case__more'), caseEl.querySelector('.case__body'), caseEl.querySelector('.case__close')].forEach((el) =>
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * 0.4, fill: 'forwards' }));
  if (card.dataset.expandVideo && !scrolled && ms) {
    // Cross-fade back to the website video in the box as the picture settles into it.
    panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * 0.4, delay: ms * 0.6, fill: 'forwards' });
    setTimeout(() => { if (!finished) card.style.visibility = ''; }, ms * 0.6);
  }
  let shrink;
  if (scrolled) {
    shrink = panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
  } else {
    // The outer card closes down into the box while the picture settles back into it.
    panel.classList.add('is-morphing');
    panel.animate([FULL_SHEET, sheet(to, P)], { duration: ms, easing: EASE, fill: 'forwards' });
    shrink = mediaBox.animate([FULL, morph(to, from, 32, from.height)], { duration: ms, easing: EASE, fill: 'forwards' });
  }
  shrink.finished.then(done, done);
}

document.querySelectorAll('.card[tabindex]').forEach((card) => {
  card.setAttribute('role', 'button');
  card.addEventListener('click', () => openCase(card));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCase(card); }
  });
});
caseEl.querySelector('.case__close').addEventListener('click', closeCase);
// Anywhere outside the outer card and the close button (the margin round it) closes it.
caseEl.addEventListener('click', (e) => { if (!e.target.closest('.case__panel, .case__close')) closeCase(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCase(); });

// Play brand videos only while visible; pause them off-screen.
// Safari rejects play() while the page is hidden (background tab, restored tab) and in
// low-power mode, so a rejected video is retried when the page becomes visible, when the
// video has data, and on the first user gesture. The poster stays up until then.
const videos = document.querySelectorAll('.card__video');
const visible = new Set();

function tryPlay(v) {
  if (openCard || !v.paused) return; // background videos stay paused while a case study is open
  v.defaultMuted = true; // Safari checks the muted attribute/default, not just the property
  v.muted = true;
  const p = v.play();
  if (p) p.then(() => { v.dataset.err = ''; }).catch((e) => { v.dataset.err = e.name; });
}
const retryVisible = () => visible.forEach(tryPlay);

const io = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) { visible.add(target); tryPlay(target); }
    else { visible.delete(target); target.pause(); }
  });
}, { rootMargin: '80px 0px', threshold: 0.1 }); // only decode what is actually on screen
videos.forEach((v) => {
  v.defaultMuted = true;
  v.muted = true;
  io.observe(v);
  ['loadeddata', 'canplay'].forEach((evt) =>
    v.addEventListener(evt, () => { if (visible.has(v)) tryPlay(v); })
  );
});

// Keep only nearby videos loaded: attach a video's data half a screen before it scrolls in,
// and release it again once it is far away, so a few videos are in memory instead of all.
const attach = (v) => {
  if (v.getAttribute('src')) return;
  v.src = v.dataset.src;
  v.load();
};
const detach = (v) => {
  if (!v.getAttribute('src') || v === openCard?.querySelector('video')) return;
  v.pause();
  v.removeAttribute('src');
  v.load(); // drops the buffered data; the poster stays visible
};
const nearIO = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => { if (isIntersecting) attach(target); });
}, { rootMargin: '50% 0px' });
const farIO = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => { if (!isIntersecting) detach(target); });
}, { rootMargin: '150% 0px' });
videos.forEach((v) => { nearIO.observe(v); farIO.observe(v); });

// Last resort: keep nudging visible videos that Safari still holds paused.
setInterval(retryVisible, 1500);

document.addEventListener('visibilitychange', () => { if (!document.hidden) retryVisible(); });
addEventListener('pageshow', retryVisible);
['pointerdown', 'touchend', 'click', 'keydown'].forEach((evt) =>
  addEventListener(evt, retryVisible, { passive: true })
);

// Back to top.
document.querySelector('.to-top').addEventListener('click', (e) => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  // The arrow flies up out of the button and comes back in from below.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    e.currentTarget.querySelector('svg').animate(
      [
        { transform: 'translateY(0)', opacity: 1, offset: 0 },
        { transform: 'translateY(-26px)', opacity: 0, offset: 0.4 },
        { transform: 'translateY(26px)', opacity: 0, offset: 0.41 },
        { transform: 'translateY(0)', opacity: 1, offset: 1 },
      ],
      { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }
});

// Nav: filter the boxes by tag (each box lists its tags in data-tags).
const links = [...document.querySelectorAll('.nav__link')];
const grid = document.querySelector('.grid');
const boxes = [...grid.querySelectorAll('.card')];
let filterTimer;
function applyFilter(name) {
  const all = name === 'all';
  boxes.forEach((box) => {
    const tags = (box.dataset.tags || '').split(' ');
    box.hidden = !all && !tags.includes(name);
  });
  grid.classList.toggle('is-filtered', !all);
  grid.dataset.view = name;
  links.forEach((l) => {
    const on = l.dataset.filter === name;
    l.classList.toggle('is-active', on);
    if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
  });
}
function setFilter(name, push = true) {
  if (push) history.replaceState(null, '', name === 'all' ? location.pathname : '#' + name);
  if (reduceMotion.matches) { applyFilter(name); window.scrollTo(0, 0); return; }
  grid.classList.add('is-switching'); // fade out, swap, then boxes rise in one after another
  clearTimeout(filterTimer);
  filterTimer = setTimeout(() => {
    applyFilter(name);
    window.scrollTo(0, 0);
    grid.classList.remove('is-switching');
    boxes.filter((b) => !b.hidden).forEach((b, i) =>
      b.animate(
        [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
        { duration: 420, delay: i * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      )
    );
  }, 180);
}
links.forEach((l) => l.addEventListener('click', (e) => {
  e.preventDefault();
  setFilter(l.dataset.filter);
}));
const fromHash = location.hash.slice(1);
if (links.some((l) => l.dataset.filter === fromHash && fromHash !== 'all')) {
  applyFilter(fromHash);
  window.scrollTo(0, 0);
}

// Light / dark toggle (header button). Light is the default.
const themeBtn = document.querySelector('.header__button');
const sunIcon = themeBtn.querySelector('.theme-icon--sun');
const moonIcon = themeBtn.querySelector('.theme-icon--moon');
// Decode the moon up front so the very first click doesn't wait on it.
if (moonIcon.decode) moonIcon.decode().catch(() => {});
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === 'dark';
  sunIcon.classList.toggle('is-hidden', dark);
  moonIcon.classList.toggle('is-hidden', !dark);
  themeBtn.setAttribute('aria-pressed', String(dark));
  themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
let themeTimer;
let themeRun = 0; // counts clicks, so an older animation never clears a newer one's state
themeBtn.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  // Fade the colors for a moment (see .theme-fade in styles.css), then go back to normal.
  document.documentElement.classList.add('theme-fade');
  clearTimeout(themeTimer);
  themeTimer = setTimeout(() => document.documentElement.classList.remove('theme-fade'), 600);
  const from = next === 'dark' ? sunIcon : moonIcon; // the one that sets
  const to = next === 'dark' ? moonIcon : sunIcon; // the one that rises
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A click always switches right away. If the last switch is still playing, remember where each
  // icon is, stop the old animations (burst, stars), and swing on from those spots, so nothing jumps.
  const busy = themeBtn.classList.contains('is-switching');
  const pose = (el) => {
    const cs = getComputedStyle(el), m = new DOMMatrix(cs.transform);
    const angle = Math.atan2(m.b, m.a) * 180 / Math.PI;
    return { transform: `rotate(${angle}deg)`, opacity: cs.opacity, angle };
  };
  const fromStart = busy ? pose(from) : { transform: 'rotate(0deg)', opacity: 1, angle: 0 };
  const toStart = busy ? pose(to) : { transform: 'rotate(-85deg)', opacity: 0, angle: -85 };
  themeBtn.getAnimations({ subtree: true }).filter((a) => !('transitionProperty' in a)).forEach((a) => a.cancel());
  const run = ++themeRun;
  applyTheme(next);
  try { localStorage.setItem('theme', next); } catch (e) {}
  if (reduce) { themeBtn.classList.remove('is-switching'); return; }
  // While anything is playing, hover sways are held back (see .is-switching in styles.css).
  themeBtn.classList.add('is-switching');
  const anims = [];
  // The icons ride a wheel: one swings off to the right while the other swings in from the left.
  const opts = { duration: 650, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' };
  anims.push(from.animate([fromStart, { transform: 'rotate(85deg)', opacity: 0 }], opts));
  // The wheel only ever turns clockwise, even when clicked fast. An icon that was still swinging out
  // (right side) carries on out of sight, around, and swings back in from the left.
  anims.push(to.animate(toStart.angle > 0.5
    ? [toStart, { transform: 'rotate(85deg)', opacity: 0, offset: 0.25 }, { transform: 'rotate(275deg)', opacity: 0, offset: 0.45 }, { transform: 'rotate(360deg)', opacity: 1 }]
    : [toStart, { transform: 'rotate(0deg)', opacity: 1 }], opts));
  // Day: once the sun is in the middle, its rays stretch long, turn a little, and settle back.
  if (next === 'light') {
    // The rays stretch long (straight ones longest) while the whole burst turns an eighth of a
    // turn, then everything eases back. Eight rays look the same every 45deg, so it ends seamlessly.
    const burst = { duration: 1100, delay: 450, easing: 'linear' };
    anims.push(sunIcon.querySelector('.sun-rays').animate(
      [{ transform: 'rotate(0deg)', easing: 'ease-in-out' }, { transform: 'rotate(45deg)' }], burst));
    sunIcon.querySelectorAll('.sun-rays path').forEach((ray, n) => anims.push(ray.animate(
      [{ transform: 'scaleY(1)', easing: 'ease-in-out' }, { transform: `scaleY(${n % 2 ? 2.2 : 3.2})`, easing: 'ease-in-out' }, { transform: 'scaleY(1)' }], burst)));
  }
  // Night: a few stars twinkle in the button as the moon rises.
  if (next === 'dark') {
    [[24, 26], [72, 20], [80, 66], [28, 76]].forEach(([x, y], n) => {
      const star = document.createElement('span');
      star.className = 'theme-star';
      star.style.left = x + '%';
      star.style.top = y + '%';
      themeBtn.appendChild(star);
      const a = star.animate(
        [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)', offset: 0.4 }, { opacity: 0, transform: 'scale(0.6)' }],
        { duration: 900, delay: 250 + n * 110, easing: 'ease-in-out', fill: 'backwards' }
      );
      a.finished.then(() => star.remove(), () => star.remove());
      anims.push(a);
    });
  }
  // Once everything has finished (and no newer click took over), hover sways are allowed again.
  Promise.allSettled(anims.map((a) => a.finished)).then(() => { if (run === themeRun) themeBtn.classList.remove('is-switching'); });
});

// ?debug=1 shows a small panel with each video's playback state (for tracking down a browser that won't autoplay).
if (new URLSearchParams(location.search).has('debug')) {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;margin:0;max-width:92vw;max-height:45vh;overflow:auto;padding:10px 12px;border-radius:12px;background:rgba(20,22,58,.92);color:#fff;font:11px/1.4 ui-monospace,monospace;white-space:pre-wrap';
  document.body.appendChild(box);
  const log = [];
  window.addEventListener('error', (e) => log.push('ERROR ' + e.message));
  ['pointerdown', 'click', 'keydown', 'touchend'].forEach((evt) =>
    addEventListener(evt, () => log.push(evt + ' -> retrying ' + visible.size + ' visible video(s)'), { passive: true }));
  setInterval(() => {
    const rows = [...videos].map((v) => {
      const name = (v.dataset.src || v.getAttribute('src') || '?').split('/').pop().replace('.mp4', '');
      return name.padEnd(20) + (v.getAttribute('src') ? 'src ' : 'NOSRC ') + (v.paused ? 'PAUSED ' : 'PLAYING ') + 'ready=' + v.readyState + ' t=' + v.currentTime.toFixed(1) + (visible.has(v) ? ' visible' : '') + (v.dataset.err ? ' err=' + v.dataset.err : '');
    });
    box.textContent = 'UA ' + navigator.userAgent.slice(-40) + '\nvisible=' + visible.size + ' openCard=' + !!openCard + '\n' + rows.join('\n') + '\n' + log.slice(-6).join('\n');
  }, 500);
}
