// Little celebrations for Discover: confetti for a Must, a grey puff for Not interested, a stamp over the card.
// Drawn on one canvas over the whole screen that ignores clicks. Nothing moves for people who ask for less motion.

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let cv = null, g = null, parts = [], running = false, dpr = 1;

function layer() {
  if (!cv) {
    cv = document.createElement('canvas');
    cv.id = 'fx';
    cv.setAttribute('aria-hidden', 'true');
    document.body.append(cv);
    g = cv.getContext('2d');
  }
  dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== innerWidth * dpr || cv.height !== innerHeight * dpr) { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
}

function shape(p) {
  const s = p.size;
  g.beginPath();
  if (p.shape === 'rect') { g.rect(-s / 2, -s / 4, s, s / 2); } else if (p.shape === 'circle') { g.arc(0, 0, s / 2, 0, 7); } else if (p.shape === 'star') {
    for (let k = 0; k < 10; k++) { const r = k % 2 ? s / 4.2 : s / 1.8, a = k * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath();
  } else {                                                    // heart
    g.moveTo(0, s * 0.35);
    g.bezierCurveTo(-s * 0.9, -s * 0.2, -s * 0.35, -s * 0.85, 0, -s * 0.3);
    g.bezierCurveTo(s * 0.35, -s * 0.85, s * 0.9, -s * 0.2, 0, s * 0.35);
  }
  g.fill();
}

function frame(now) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => now - p.born < p.ttl);
  for (const p of parts) {
    // move by the real time since the last frame, in small steps, so a slow phone shows the same flight
    for (let left = Math.min(0.6, (now - (p.last ?? p.born)) / 1000); left > 0; left -= 0.016) {
      const dt = Math.min(0.016, left);
      p.vy += p.grav * dt; p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.grow) p.size += p.grow * dt;
    }
    p.last = now;
    const age = (now - p.born) / p.ttl;
    g.globalAlpha = Math.max(0, p.fade ? 1 - age : age < 0.7 ? 1 : (1 - age) / 0.3) * p.alpha;
    g.fillStyle = p.color;
    g.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
    g.rotate(p.rot);
    if (p.flip) g.scale(1, Math.cos(now / 90 + p.seed));     // paper turning in the air
    shape(p);
  }
  if (parts.length) requestAnimationFrame(frame);
  else { running = false; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }
}
function add(list) {
  layer();
  const now = performance.now();
  for (const p of list) parts.push({ born: now, rot: 0, vr: 0, drag: 0.6, grav: 0, alpha: 1, seed: Math.random() * 9, ...p });
  if (!running) { running = true; requestAnimationFrame(frame); }
}
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

const PARTY = ['#ff5f86', '#ffd166', '#53cfe0', '#8ef0a0', '#b9a1f2', '#f08fd0', '#ffffff', '#ff9d7a'];
// a big burst upwards from (x, y)
export function confetti(x, y, { n = 110, power = 1, colors = PARTY, shapes = ['rect', 'rect', 'circle', 'star', 'heart'] } = {}) {
  if (calm()) return;
  add(Array.from({ length: n }, () => {
    const a = rnd(-Math.PI * 0.92, -Math.PI * 0.08), v = rnd(380, 980) * power * Math.max(1, Math.sqrt(innerHeight / 800));
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 1150, drag: 1.3, size: rnd(7, 13), color: pick(colors), shape: pick(shapes), vr: rnd(-9, 9), ttl: rnd(1300, 2100), flip: true };
  }));
}
// a few small stars
export function sparkle(x, y, colors = ['#f08fd0', '#ffd166', '#ffffff']) {
  if (calm()) return;
  add(Array.from({ length: 22 }, () => {
    const a = rnd(0, Math.PI * 2), v = rnd(120, 380);
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, grav: 260, drag: 2.2, size: rnd(6, 11), color: pick(colors), shape: 'star', vr: rnd(-5, 5), ttl: rnd(650, 1000), fade: true };
  }));
}
// grey smoke clouds, for "not for us"
export function puff(x, y) {
  if (calm()) return;
  add(Array.from({ length: 16 }, () => {
    const a = rnd(0, Math.PI * 2), v = rnd(40, 190);
    return { x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 40, drag: 2.6, size: rnd(16, 30), grow: rnd(30, 60), color: pick(['#6d7a82', '#8a969c', '#55626a']), shape: 'circle', alpha: 0.55, ttl: rnd(600, 900), fade: true };
  }));
}

// a word that lands on the card like a rubber stamp
export function stamp(text, cls, over) {
  if (calm() || !over) return;
  const r = over.getBoundingClientRect(), s = document.createElement('div');
  s.className = `stamp ${cls}`;
  s.textContent = text;
  s.style.left = `${r.left + r.width / 2}px`;
  s.style.top = `${r.top + Math.min(r.height * 0.4, 260)}px`;
  document.body.append(s);
  setTimeout(() => s.remove(), 1100);
}

// a short buzz on phones that can
export const buzz = pattern => { try { navigator.vibrate?.(pattern); } catch { /* not supported */ } };
