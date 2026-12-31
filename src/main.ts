import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import './style.css';
import { visions } from './content';
import { runLoader } from './loader';
import { sampleCanvas } from './nav';
import { CubeScene } from './scene';
import './keywords';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const body = document.body;
const hero = $('#home');
const canvas = $<HTMLCanvasElement>('#scene');
const viewer = $('#viewer');
const sheet = $('#sheet');
const toggle = $<HTMLButtonElement>('#sheet-toggle');
const main = $('main');

for (const chip of document.querySelectorAll<HTMLElement>('[data-chip]')) {
  chip.style.backgroundImage = `url("${visions.find((v) => v.id === chip.dataset.chip)!.thumb}")`;
}

// Focus rings only follow people who use the keyboard
let usingKeys = false;
addEventListener('keydown', () => { usingKeys = true; }, true);
addEventListener('pointerdown', () => { usingKeys = false; }, true);

let scene: CubeScene | null = null;
let shown = 0;
let settle = 0;

function fillViewer(index: number) {
  shown = index;
  const v = visions[index];
  const set = (id: string, text: string) => { $(`#sheet-${id}`).textContent = text; };
  set('place', v.place);
  set('title', v.title);
  set('text', v.text);
  set('stat', v.stat);
  set('stat-text', v.statText);
  set('source', v.source);
  set('credit', v.credit);
  $('#sheet-body').scrollTop = 0;

  // The other images, in cube order
  $('#thumbs').replaceChildren(...visions.slice(1).map((_, step) => {
    const i = (index + step + 1) % visions.length;
    const li = document.createElement('li');
    li.style.setProperty('--i', String(step));
    const button = document.createElement('button');
    button.type = 'button';
    const img = document.createElement('img');
    img.src = visions[i].thumb;
    img.alt = '';
    const label = document.createElement('span');
    label.textContent = visions[i].place;
    button.append(img, label);
    button.addEventListener('click', () => go(i));
    li.append(button);
    return li;
  }));
}

/** Tell the image where not to lose tiles: under any text or button, and on its subject. */
function keepClear() {
  const w = innerWidth, h = innerHeight;
  const wide = w >= 700;
  const open = body.classList.contains('sheet-open');
  const sheetW = open && wide ? sheet.offsetWidth : 0;
  const sheetH = open && !wide ? sheet.offsetHeight : 0;
  const pad = parseFloat(getComputedStyle($('.nav')).paddingLeft);
  const navH = $('.nav').offsetHeight;
  const strip = $('#thumbs');
  const gap = 10;
  // Pixels from the top left, at their final place (not while they animate)
  const boxes = [
    [0, 0, pad + $('.nav-home').offsetWidth + gap, navH],
    [w - sheetW - pad - $('#viewer-close').offsetWidth - gap, 0, w - sheetW, navH],
    [0, h - sheetH - (wide ? pad : 0) - strip.offsetHeight - gap, pad + strip.offsetWidth + gap, h - sheetH],
    open ? [w - (sheetW || w), sheetW ? 0 : h - sheetH, w, h] : [w - 130, h - 56 - pad - gap, w, h],
  ];
  scene?.setKeep(
    boxes.map(([x0, y0, x1, y1]) => [x0 / w, 1 - y1 / h, x1 / w, 1 - y0 / h]),
    shown,
    visions[shown].subject,
  );
}
addEventListener('resize', keepClear);

function setSheet(open: boolean) {
  body.classList.toggle('sheet-open', open);
  $('#sheet-toggle-text').textContent = open ? 'Hide details' : 'Details';
  keepClear();
  toggle.setAttribute('aria-expanded', String(open));
}

try {
  scene = new CubeScene(canvas, visions, {
    onFront(index) { $('#face-name').textContent = visions[index].place; },
    onOpen(index) {
      fillViewer(index);
      setSheet(innerWidth >= 700);
      viewer.inert = false;
      main.inert = true;
      body.classList.add('viewing');
      document.documentElement.style.overflow = 'hidden';
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        body.classList.add('settled');
        viewer.focus({ preventScroll: true });
      }, 1500);
    },
    onClose() {
      clearTimeout(settle);
      viewer.inert = true;
      main.inert = false;
      body.classList.remove('viewing', 'settled');
      document.documentElement.style.overflow = '';
      if (usingKeys) $('#enter-face').focus({ preventScroll: true });
    },
    onFrame: sampleCanvas,
  });
} catch (error) {
  console.warn('WebGL is not available, showing a still image instead.', error);
  body.classList.add('no-webgl');
  hero.style.backgroundImage = `url("${visions[0].src}")`;
  $('.face-info').remove();
}

// The loading screen covers the page until every image is here
main.inert = true;
void runLoader(() => scene?.progress ?? 1).then(() => {
  main.inert = false;
  scene?.reveal();
});

function go(index: number) {
  if (scene?.show(index)) {
    fillViewer(index);
    keepClear();
    (usingKeys ? $('#thumbs button') : viewer).focus({ preventScroll: true });
  }
}

$('#viewer-close').addEventListener('click', () => scene?.close());
toggle.addEventListener('click', () => setSheet(!body.classList.contains('sheet-open')));
document.getElementById('enter-face')?.addEventListener('click', () => scene?.enter());
document.getElementById('turn-prev')?.addEventListener('click', () => scene?.turn(-1));
document.getElementById('turn-next')?.addEventListener('click', () => scene?.turn(1));

addEventListener('keydown', (e) => {
  if (!scene || main.inert && !scene.isOpen) return;
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (scene.isOpen) {
    if (e.key === 'Escape') scene.close();
    else if (step) go((shown + step + visions.length) % visions.length);
  } else if (step && scrollY < 10) scene.turn(step);
});

// The menu also works from inside an image
for (const link of document.querySelectorAll<HTMLAnchorElement>('.nav-link')) {
  link.addEventListener('click', () => { scene?.close(); });
}

const onScroll = () => scene?.setRecede(scrollY / hero.offsetHeight);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ---- Scroll gestures
// Scrolling on moves the cube away and brings the next block (native scroll).
// Scrolling back while already at the top pulls the front face closer and enters it.
// One gesture does one thing: the momentum that is left over is ignored.
let lastWheel = 0;
let startedAtTop = false;
let spent = false;
let away = 0;

addEventListener('wheel', (e) => {
  if (!scene || e.ctrlKey) return;
  // The event's own time, so a slow frame does not split one gesture in two
  const now = e.timeStamp;
  if (now - lastWheel > 180) {
    startedAtTop = scrollY <= 1;
    spent = false;
    away = 0;
  }
  lastWheel = now;
  const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;

  if (scene.isOpen) {
    if ((e.target as Element).closest?.('.sheet')) return;
    e.preventDefault();
    if (spent) return;
    away = Math.max(0, away + delta);
    if (away > 160 && !scene.isBusy) { spent = true; scene.close(); }
    return;
  }
  if (spent) { e.preventDefault(); return; }
  if (delta < 0 && startedAtTop && scrollY <= 1) {
    e.preventDefault();
    scene.pullCloser(-delta / 520);
    if (scene.isOpen) spent = true;
  }
}, { passive: false });

let touchY: number | null = null;
canvas.addEventListener('touchstart', (e) => {
  touchY = scrollY <= 1 && e.touches.length === 1 ? e.touches[0].clientY : null;
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (touchY === null) return;
  const y = e.touches[0].clientY;
  if (y > touchY) scene?.pullCloser((y - touchY) / 260);
  touchY = y;
}, { passive: true });
