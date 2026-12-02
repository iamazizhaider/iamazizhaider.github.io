const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let still = reduced;

// power-gated die: at most three blocks lit
const MAX = 3, blocks = $$('.block'), cells = $$('.cells i');
let live = [blocks[0]];
const name = (b) => b.querySelector('.head b').textContent;
function draw(msg) {
  const sum = root.classList.contains('summary');
  blocks.forEach((b) => {
    const on = live.includes(b);
    b.classList.toggle('on', on && !sum);
    b.querySelector('.head').setAttribute('aria-expanded', String(on || sum));
  });
  cells.forEach((c, i) => c.classList.toggle('on', i < live.length));
  $('#n').textContent = live.length;
  if (msg !== undefined) $('#say').textContent = msg;
}
blocks.forEach((b) => {
  b.querySelectorAll('.chips li').forEach((li, k) => li.style.setProperty('--k', k));
  b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', e.clientX - r.left + 'px');
    b.style.setProperty('--y', e.clientY - r.top + 'px');
  });
  b.addEventListener('click', (e) => {
    if (root.classList.contains('summary') || e.target.closest('a, .body')) return;
    if (live.includes(b)) {
      live = live.filter((x) => x !== b);
      return draw(name(b) + ' powered down.');
    }
    live.push(b);
    const old = live.length > MAX ? live.shift() : null;
    draw(name(b) + ' powered up.' + (old ? ' ' + name(old) + ' went dark.' : ''));
  });
});
$('#sum').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  const s = root.classList.toggle('summary');
  btn.setAttribute('aria-pressed', String(s));
  btn.textContent = s ? 'Back to the die' : 'Skip to summary';
  draw(s ? 'Summary: every block shown.' : 'Back on the die.');
});
draw();

// scroll reveal and progress bar
const seen = new IntersectionObserver((entries) => entries.forEach((x) => {
  if (x.isIntersecting) { x.target.classList.add('seen'); seen.unobserve(x.target); }
}), { threshold: 0.08 });
$$('.reveal').forEach((el) => seen.observe(el));
const bar = $('.progress');
addEventListener('scroll', () => {
  const max = root.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
}, { passive: true });

// RV32 GCD running in the hero (an illustration, simulated here)
const rows = $$('#asm li');
const pairs = [[48, 18], [270, 192], [105, 45]];
const stages = $$('.stages i');
let pc = 0, a0 = 48, a1 = 18, cycle = 0, pair = 0;
function show(result) {
  rows.forEach((r, i) => r.classList.toggle('pc', i === pc));
  $('#a0').textContent = a0; $('#a1').textContent = a1; $('#cyc').textContent = cycle;
  $('#res').textContent = result || 'running';
}
function step() {
  if (still) return;
  let next = pc + 1, result = '';
  if (pc === 0 && a0 === a1) next = 6;
  else if (pc === 1 && a0 < a1) next = 4;
  else if (pc === 2) a0 -= a1;
  else if (pc === 4) a1 -= a0;
  else if (pc === 3 || pc === 5) next = 0;
  else if (pc === 6) { pair = (pair + 1) % pairs.length; [a0, a1] = pairs[pair]; next = 0; cycle = -1; }
  pc = next; cycle++;
  if (pc === 6) result = 'gcd = ' + a0;
  show(result);
  stages.forEach((s, i) => s.animate([{ opacity: 0.55 }, { opacity: 1 }, { opacity: 0.55 }], { duration: 380, delay: i * 70 }));
}
if (reduced) { pc = 6; a0 = a1 = 6; show('gcd = 6'); } else show();
setInterval(() => { if (!document.hidden) step(); }, 800);

// signal pulses travelling along circuit traces behind the hero
const cv = $('#field'), g = cv.getContext('2d');
let traces = [], frame = 0, visible = true, col = {};
function colours() {
  const cs = getComputedStyle(root);
  col = { trace: cs.getPropertyValue('--trace').trim(), a: cs.getPropertyValue('--pulse-a').trim(), b: cs.getPropertyValue('--pulse-b').trim() };
}
function size() {
  cv.width = cv.clientWidth; cv.height = cv.clientHeight;
  traces = Array.from({ length: Math.round(cv.width / 90) + 4 }, (_, i) => {
    const y = Math.random() * cv.height, bend = Math.random() * cv.width, y2 = y + (Math.random() - 0.5) * 160;
    return { pts: [[0, y], [bend, y], [bend + Math.abs(y2 - y), y2], [cv.width, y2]], p: Math.random(), v: 0.0010 + Math.random() * 0.0022, hot: i % 3 === 0 };
  });
  paint();
}
function at(pts, p) {
  const len = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
  let d = p * len.reduce((a, b) => a + b, 0);
  for (let i = 0; i < len.length; i++) {
    if (d <= len[i]) { const t = d / (len[i] || 1); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; }
    d -= len[i];
  }
  return pts[pts.length - 1];
}
function paint() {
  g.clearRect(0, 0, cv.width, cv.height);
  traces.forEach((t) => {
    g.strokeStyle = col.trace; g.lineWidth = 1; g.beginPath();
    t.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    if (still) return;
    g.fillStyle = t.hot ? col.b : col.a;
    for (let k = 0; k < 14; k++) {
      const q = t.p - k * 0.004; if (q < 0) break;
      const [x, y] = at(t.pts, q); g.globalAlpha = 0.85 * (1 - k / 14); g.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    g.globalAlpha = 1;
  });
}
function tick() {
  cancelAnimationFrame(frame);
  if (still || !visible) return;
  traces.forEach((t) => { t.p = (t.p + t.v) % 1; });
  paint(); frame = requestAnimationFrame(tick);
}
new IntersectionObserver(([x]) => { visible = x.isIntersecting; tick(); }).observe(cv);
addEventListener('resize', () => { size(); tick(); });
colours(); size(); tick();

// project carousel: one at a time, loops at both ends
const car = $('#car'), slides = $$('.slide');
const dots = slides.map(() => car.querySelector('.dots').appendChild(document.createElement('i')));
let cur = 0;
const track = car.querySelector('.slides');
function go(next, dir) {
  const i = (next + slides.length) % slides.length;
  const old = slides[cur], el = slides[i];
  cur = i;
  slides.forEach((s) => s.getAnimations().forEach((a) => a.cancel()));
  slides.forEach((s, k) => { s.classList.toggle('cur', k === cur); s.classList.remove('leaving'); });
  dots.forEach((d, k) => d.classList.toggle('on', k === cur));
  if (!dir) return;
  $('#slidesay').textContent = `Project ${cur + 1} of ${slides.length}: ${el.querySelector('h3').textContent}`;
  if (reduced || old === el) return;
  // both cards move together, like one strip, so there is no gap or jump between them
  const shift = track.clientWidth + 24, timing = { duration: 700, easing: 'cubic-bezier(.65,0,.25,1)' };
  old.classList.add('leaving');
  el.animate([{ transform: `translate3d(${dir * shift}px,0,0)` }, { transform: 'translate3d(0,0,0)' }], timing);
  old.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${-dir * shift}px,0,0)` }], timing)
    .finished.then(() => old.classList.remove('leaving'), () => {});
}
car.querySelector('.prev').addEventListener('click', () => go(cur - 1, -1));
car.querySelector('.next').addEventListener('click', () => go(cur + 1, 1));
car.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') go(cur - 1, -1);
  if (e.key === 'ArrowRight') go(cur + 1, 1);
});
let startX = null;
car.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
car.addEventListener('touchend', (e) => {
  const dx = startX === null ? 0 : e.changedTouches[0].clientX - startX;
  if (Math.abs(dx) > 50) go(cur - Math.sign(dx), -Math.sign(dx));
  startX = null;
});
go(0);

// contact and newsletter forms.
// Both post to one Google Apps Script web app: contact messages are emailed to the owner,
// newsletter addresses are saved in a Google Sheet. Paste the web app URL (ending in /exec) here.
const FORM_ENDPOINT = 'https://script.google.com/macros/s/AKfycbw57iTRw5WMkKQblaFgo_IS7QTblC2LbNSkd7jxjc4DChH-mN2p3PqhbTVY4PElHJI3sQ/exec';
const MAIL = 'mazizhaider@outlook.com';
function wire(form, done) {
  const hint = form.querySelector('.hint'), button = form.querySelector('[type=submit]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!FORM_ENDPOINT) { hint.textContent = `This form isn't connected yet. Please email ${MAIL}.`; return; }
    button.disabled = true; hint.textContent = 'Sending…';
    try {
      // a plain URL-encoded body keeps this a simple cross-origin request
      const r = await fetch(FORM_ENDPOINT, { method: 'POST', body: new URLSearchParams(new FormData(form)) });
      if (!(await r.json()).ok) throw new Error('rejected');
      form.reset(); hint.textContent = done;
    } catch { hint.textContent = `That didn't go through. Please email ${MAIL}.`; }
    button.disabled = false;
  });
}
wire($('#consultform'), 'Message sent. Thank you, I will reply by email.');
wire($('#newsform'), 'Thanks for subscribing.');
