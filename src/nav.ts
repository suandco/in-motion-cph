// The menu has no background. Every letter reads the brightness of what is
// behind it and picks black or white, whichever has more contrast.

const letters: { el: HTMLSpanElement; link: HTMLElement }[] = [];
const links = [...document.querySelectorAll<HTMLElement>('.nav-link')];
const sections = [...document.querySelectorAll<HTMLElement>('[data-section]')];
let lastSample = 0;

for (const link of links) {
  const text = link.textContent!.trim();
  link.setAttribute('aria-label', text);
  link.replaceChildren(...[...text].map((char) => {
    const el = document.createElement('span');
    el.textContent = char;
    el.setAttribute('aria-hidden', 'true');
    letters.push({ el, link });
    return el;
  }));
}

const linear = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
/** Above this luminance black text has more contrast than white (WCAG). */
const FLIP = 0.179;

const cssLuminance = (el: Element) => {
  const [r, g, b] = getComputedStyle(el).backgroundColor.match(/\d+/g)!.map(Number);
  return 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
};

function paint(luminance: (rect: DOMRect) => number) {
  const tones = new Map<HTMLElement, number>();
  for (const { el, link } of letters) {
    const light = luminance(el.getBoundingClientRect()) < FLIP;
    el.classList.toggle('light', light);
    tones.set(link, (tones.get(link) ?? 0) + (light ? 1 : -1));
  }
  tones.forEach((tone, link) => link.classList.toggle('light', tone > 0));
}

/** Call right after rendering, while the drawing buffer can still be read. */
export function sampleCanvas(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
  const now = performance.now();
  if (now - lastSample < 140) return;
  const box = canvas.getBoundingClientRect();
  const nav = links[0].getBoundingClientRect();
  if (box.bottom < nav.bottom) return;
  lastSample = now;

  // Read one strip behind the whole menu, then average it per letter
  const scale = gl.drawingBufferHeight / box.height;
  const top = Math.max(0, Math.round((nav.top + 10 - box.top) * scale));
  const h = Math.max(1, Math.round((nav.height - 20) * scale));
  const w = gl.drawingBufferWidth;
  const pixels = new Uint8Array(w * h * 4);
  gl.readPixels(0, gl.drawingBufferHeight - top - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

  paint((rect) => {
    let sum = 0, n = 0;
    const from = Math.max(0, Math.floor(rect.left * scale));
    const to = Math.min(w, Math.ceil(rect.right * scale));
    for (let y = 0; y < h; y += 3) {
      for (let x = from; x < to; x += 3) {
        const i = (y * w + x) * 4;
        const lum = 0.2126 * linear[pixels[i]] + 0.7152 * linear[pixels[i + 1]] + 0.0722 * linear[pixels[i + 2]];
        // Transparent pixels show the white page
        sum += lum + 1 - pixels[i + 3] / 255;
        n++;
      }
    }
    return n ? sum / n : 1;
  });
}

function onScroll() {
  const middle = innerHeight / 2;
  const navY = links[0].getBoundingClientRect().bottom;
  let current = sections[0], behind = sections[0];
  for (const s of sections) {
    const { top } = s.getBoundingClientRect();
    if (top <= middle) current = s;
    if (top <= navY) behind = s;
  }
  for (const link of links) {
    if (link.getAttribute('href') === `#${current.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  if (behind !== sections[0]) {
    const lum = cssLuminance(behind);
    paint(() => lum);
  }
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();
