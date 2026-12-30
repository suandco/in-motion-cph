import { keywords, visions, type Keyword } from './content';
import { reducedMotion } from './scene';

interface Node {
  data: Keyword;
  el: HTMLButtonElement;
  w: number;
  h: number;
  x: number;
  y: number;
  scale: number;
  opacity: number;
  phase: number;
}

const field = document.querySelector<HTMLElement>('#field')!;
const canvas = document.querySelector<HTMLCanvasElement>('#field-lines')!;
const list = document.querySelector<HTMLElement>('#field-words')!;
const card = document.querySelector<HTMLElement>('#word-card')!;
const ctx = canvas.getContext('2d')!;
const narrow = matchMedia('(max-width: 699px)');
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let width = 0;
let height = 0;
let active: Node | null = null;
/** Where the open card sits, in field pixels. */
const box = { x: 0, y: 0, w: 0, h: 0 };
let running = false;
const mouse = { x: 0.5, y: 0.5, inside: false };

const nodes: Node[] = keywords.map((data, i) => {
  const li = document.createElement('li');
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = data.word;
  el.dataset.kind = data.kind;
  li.append(el);
  list.append(li);
  return { data, el, w: 0, h: 0, x: 0, y: 0, scale: 1, opacity: 1, phase: i * 2.4 };
});

// Each word is tied to its two nearest neighbours
const edges: [Node, Node][] = [];
for (const a of nodes) {
  const near = nodes
    .filter((b) => b !== a)
    .sort((p, q) => Math.hypot(p.data.x - a.data.x, p.data.y - a.data.y) - Math.hypot(q.data.x - a.data.x, q.data.y - a.data.y));
  for (const b of near.slice(0, 2)) {
    if (!edges.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) edges.push([a, b]);
  }
}

function open(node: Node | null) {
  if (node === active) return;
  active = node;
  card.classList.toggle('open', !!node);
  if (!node) return;
  const [word, text, source] = card.children;
  word.textContent = node.data.word;
  text.textContent = node.data.text;
  source.textContent = node.data.source ?? '';
  card.dataset.kind = node.data.kind;
  if (narrow.matches) return;
  // Line up the card with the word, inside the field
  const strong = card.offsetWidth;
  const x = Math.min(width - strong - 16, Math.max(16, node.x - strong / 2));
  const y = Math.min(height - card.offsetHeight - 16, Math.max(0, node.y - 42));
  card.style.transform = `translate(${x}px, ${y}px)`;
  Object.assign(box, { x, y, w: strong, h: card.offsetHeight });
  burst(x + strong / 2, y);
}

/** Small squares of the images fly up, like tiles that are still loading. */
function burst(x: number, y: number) {
  if (reducedMotion) return;
  for (let i = 0; i < 9; i++) {
    const tile = document.createElement('span');
    tile.className = 'burst';
    tile.style.backgroundImage = `url("${visions[i % visions.length].thumb}")`;
    tile.style.backgroundPosition = `${Math.random() * 100}% ${40 + Math.random() * 60}%`;
    field.append(tile);
    const dx = (Math.random() - 0.5) * 230;
    const at = (px: number, py: number, s: number) => `translate(${x - 15 + px}px, ${y - 15 + py}px) scale(${s})`;
    tile.animate(
      [
        { transform: at(dx * 0.2, 10, 0.2), opacity: 1 },
        { transform: at(dx * 0.8, -70 - Math.random() * 60, 1), opacity: 1, offset: 0.45 },
        { transform: at(dx, -150 - Math.random() * 90, 0.5), opacity: 0 },
      ],
      { duration: 900 + Math.random() * 600, delay: i * 35, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'both' },
    ).onfinish = () => tile.remove();
  }
}

for (const node of nodes) {
  node.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(node); });
  node.el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') open(null); });
  node.el.addEventListener('focus', () => { if (node.el.matches(':focus-visible')) open(node); });
  node.el.addEventListener('blur', () => open(null));
  node.el.addEventListener('click', () => open(node));
}
addEventListener('pointerdown', (e) => {
  if (!(e.target as Element).closest?.('#field-words button')) open(null);
});
field.addEventListener('pointermove', (e) => {
  const r = field.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width;
  mouse.y = (e.clientY - r.top) / r.height;
  mouse.inside = e.pointerType === 'mouse';
});
field.addEventListener('pointerleave', () => { mouse.inside = false; });

const restScale = (n: Node) => 0.42 + n.data.depth * 0.85;

function measure() {
  width = field.clientWidth;
  height = field.clientHeight;
  const dpr = Math.min(2, devicePixelRatio);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const n of nodes) {
    if (narrow.matches) {
      n.el.style.cssText = `font-size:${Math.round(23 + n.data.depth * 27)}px`;
      continue;
    }
    n.el.style.fontSize = '';
    n.w = n.el.offsetWidth;
    n.h = n.el.offsetHeight;
    n.x = n.data.x * width;
    n.y = n.data.y * height;
  }
}

function frame(now: number) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (narrow.matches || !width) return;
  const t = reducedMotion ? 0 : now / 1000;
  const mx = mouse.inside ? mouse.x : 0.5;
  const my = mouse.inside ? mouse.y : 0.5;

  for (const n of nodes) {
    const { depth } = n.data;
    // Near words move more than far ones
    let x = n.data.x * width + Math.sin(t * 0.32 + n.phase) * (5 + depth * 9) - (mx - 0.5) * depth * 60;
    let y = n.data.y * height + Math.cos(t * 0.27 + n.phase * 1.3) * (4 + depth * 7) - (my - 0.5) * depth * 36;
    let scale = restScale(n);
    let opacity = 0.5 + depth * 0.5;

    if (mouse.inside) {
      const d = Math.hypot(n.x - mx * width, n.y - my * height);
      const close = Math.max(0, 1 - d / 280);
      scale += close * 0.28;
      opacity = Math.min(1, opacity + close * 0.5);
    }
    if (active && active !== n) {
      // Make room for the open card
      const dx = n.x - active.x, dy = n.y - (active.y + 50);
      const d = Math.hypot(dx, dy) || 1;
      const push = Math.max(0, 1 - d / 420) * 110;
      x += (dx / d) * push;
      y += (dy / d) * push;
      opacity *= 0.6;
      // Slide sideways if the card would still cover the word
      const hw = (n.w * n.scale) / 2 + 10, hh = (n.h * n.scale) / 2;
      if (y + hh > box.y && y - hh < box.y + box.h && x + hw > box.x && x - hw < box.x + box.w) {
        x = dx > 0 ? box.x + box.w + hw : box.x - hw;
      }
    }
    // The open word holds still under the pointer
    if (active !== n) {
      n.x = lerp(n.x, x, 0.07);
      n.y = lerp(n.y, y, 0.07);
      n.scale = lerp(n.scale, scale, 0.1);
      const half = (n.w * n.scale) / 2 + 8;
      n.x = Math.min(width - half, Math.max(half, n.x));
      const tall = (n.h * n.scale) / 2;
      n.y = Math.min(height - tall - 4, Math.max(tall, n.y));
    }
    n.opacity = lerp(n.opacity, opacity, 0.1);
    n.el.style.transform = `translate(${n.x - n.w / 2}px, ${n.y - n.h / 2}px) scale(${n.scale})`;
    n.el.style.opacity = n.opacity.toFixed(3);
  }

  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = 1;
  for (const [a, b] of edges) {
    const lit = active && (a === active || b === active);
    ctx.strokeStyle = lit ? '#1d22b8' : '#d3d6ea';
    // Stop the line short of both words
    const dx = b.x - a.x, dy = b.y - a.y;
    const trim = (n: Node) => Math.min(
      (n.w * n.scale) / 2 / Math.max(0.001, Math.abs(dx)),
      (n.h * n.scale) / 2 / Math.max(0.001, Math.abs(dy)),
    );
    const s = trim(a), e = 1 - trim(b);
    if (s >= e) continue;
    ctx.beginPath();
    ctx.moveTo(a.x + dx * s, a.y + dy * s);
    ctx.lineTo(a.x + dx * e, a.y + dy * e);
    ctx.stroke();
  }
}

new ResizeObserver(measure).observe(field);
void document.fonts.ready.then(measure);
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) open(null);
  if (entry.isIntersecting && !running) {
    running = true;
    requestAnimationFrame(frame);
  } else if (!entry.isIntersecting) running = false;
}).observe(field);
