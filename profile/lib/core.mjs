// Shared building blocks: colours, animation timeline, font embedding, card frame.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);

// ---------- small helpers ----------
export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const r2 = (n) => Math.round(n * 100) / 100;
export const CHAR_W = 0.6; // JetBrains Mono advance width in em
export const textWidth = (s, size) => [...String(s)].length * size * CHAR_W;

export function truncate(s, maxChars) {
  const a = [...String(s)];
  return a.length <= maxChars ? String(s) : a.slice(0, Math.max(1, maxChars - 3)).join('') + '...';
}

export function wrap(s, maxChars, maxLines = 99) {
  const words = String(s).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if ([...next].length <= maxChars) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = [...w].length > maxChars ? truncate(w, maxChars) : w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = truncate(kept[maxLines - 1] + ' ' + lines[maxLines].split(' ')[0], maxChars - 1);
    if (!kept[maxLines - 1].endsWith('...')) kept[maxLines - 1] += '...';
    return kept;
  }
  return lines;
}

export function fmt(n) {
  if (n >= 100000) return `${Math.round(n / 1000)}k`;
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString('en-US');
}

// Deterministic random numbers so renders don't change unless the data does.
export function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

// ---------- colours ----------
const hexToRgb = (h) => {
  const x = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
};
const rgbToHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mix = (a, b, t) => {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
};

// n colours spread evenly along a list of colour stops.
export function ramp(stops, n) {
  if (n === 1) return [stops[stops.length - 1]];
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(Math.floor(t), stops.length - 2);
    out.push(mix(stops[k], stops[k + 1], t - k));
  }
  return out;
}

export function makeThemes(colors) {
  const t = {};
  for (const mode of ['light', 'dark']) {
    const c = colors[mode];
    const sq = c.squares;
    const accents = c.accents || [sq[4], sq[3], sq[2], sq[1]];
    t[mode] = {
      mode,
      bg: c.background,
      border: c.border,
      text: c.text,
      muted: c.secondary,
      sq, // 0 = empty ... 4 = full
      accents,
      accent: sq[3],
      strong: mode === 'light' ? sq[3] : sq[4],
      shades7: ramp(sq.slice(1), 7), // weakest -> strongest
    };
  }
  return t;
}

// ---------- animation timeline ----------
// Every card loops over T seconds: build -> hold -> clear -> build again.
// Each animated element gets a class whose keyframes are: hidden until `start`,
// animate in over `dur`, hold the finished state, clear near the end of the loop.
// Elements are never given a static hidden state, so with no animation (or with
// prefers-reduced-motion) the card shows its finished state.
export const FX = {
  pop: { from: 'opacity:0;transform:scale(0)', mid: 'opacity:1;transform:scale(1.25)', to: 'opacity:1;transform:scale(1)', box: true },
  fade: { from: 'opacity:0', to: 'opacity:1' },
  rise: { from: 'opacity:0;transform:translateY(10px)', to: 'opacity:1;transform:translateY(0)' },
  drop: { from: 'opacity:0;transform:translateY(-70px)', mid: 'opacity:1;transform:translateY(3px)', to: 'opacity:1;transform:translateY(0)', ease: 'cubic-bezier(.5,0,.75,0)' },
  flip: { from: 'opacity:0;transform:scaleX(0)', mid: 'opacity:1;transform:scaleX(-0.6)', to: 'opacity:1;transform:scaleX(1)', box: true },
  grow: { from: 'transform:scaleX(0)', to: 'transform:scaleX(1)', box: true, origin: 'left center' },
  draw: { from: 'stroke-dashoffset:1', to: 'stroke-dashoffset:0', ease: 'linear' },
  light: { from: 'opacity:0', mid: 'opacity:1', to: 'opacity:1', ease: 'ease-out' },
};

export class Timeline {
  constructor(T = 12) {
    this.T = T;
    this.defs = new Map();
  }
  // Returns a class name for effect `fx` starting at `start` seconds, lasting `dur`.
  cls(fx, start, dur = 0.5) {
    const s = Math.round(Math.min(start, this.T * 0.6) * 20) / 20;
    const d = Math.max(0.05, Math.round(dur * 20) / 20);
    const key = `${fx}|${s}|${d}`;
    if (!this.defs.has(key)) this.defs.set(key, { id: `a${this.defs.size.toString(36)}`, fx, s, d });
    return this.defs.get(key).id;
  }
  // A one-off pass (like a light sweep) that is invisible at rest.
  sweep(start, dur, fromX, toX) {
    const key = `sweep|${start}|${dur}|${fromX}|${toX}`;
    if (!this.defs.has(key)) this.defs.set(key, { id: `a${this.defs.size.toString(36)}`, sweep: true, s: start, d: dur, fromX, toX });
    return this.defs.get(key).id;
  }
  css() {
    const T = this.T;
    const p = (sec) => `${r2((sec / T) * 100)}%`;
    let css = '';
    for (const def of this.defs.values()) {
      const { id, s, d } = def;
      if (def.sweep) {
        css += `@keyframes ${id}{0%,${p(s)}{opacity:0;transform:translateX(${def.fromX}px)}` +
          `${p(s + d * 0.15)},${p(s + d * 0.85)}{opacity:1}` +
          `${p(s + d)},100%{opacity:0;transform:translateX(${def.toX}px)}}` +
          `.${id}{animation:${id} ${T}s linear infinite both}`;
        continue;
      }
      const fx = FX[def.fx];
      // Clear in the same order things were built, finishing well before the loop restarts.
      const exitStart = Math.min(94, 89 + (s / T) * 8);
      const exitEnd = exitStart + 2.5;
      const pct = (x) => `${r2(x)}%`;
      css += `@keyframes ${id}{0%,${p(s)}{${fx.from}}` +
        (fx.mid ? `${p(s + d * 0.65)}{${fx.mid}}` : '') +
        `${p(s + d)},${pct(exitStart)}{${fx.to}}${pct(exitEnd)},100%{${fx.from}}}` +
        `.${id}{animation:${id} ${T}s ${fx.ease || 'cubic-bezier(.2,.7,.3,1)'} infinite both` +
        (fx.box ? `;transform-box:fill-box;transform-origin:${fx.origin || 'center'}` : '') + '}';
    }
    return css;
  }
}

// ---------- font embedding ----------
const fontDir = dirname(require.resolve('@fontsource/jetbrains-mono/package.json'));

function parseRanges(str) {
  return str.split(',').map((part) => {
    const [a, b] = part.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });
}

const faceCache = {};
function facesFor(weight) {
  if (faceCache[weight]) return faceCache[weight];
  const css = readFileSync(join(fontDir, `${weight}.css`), 'utf8');
  const faces = [];
  for (const block of css.split('@font-face').slice(1)) {
    const file = /url\(\.\/(files\/[^)]+\.woff2)\)/.exec(block)?.[1];
    const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
    if (file && range) faces.push({ file: join(fontDir, file), name: file, ranges: parseRanges(range) });
  }
  // Prefer the basic latin file, then latin-ext, then the rest.
  const rank = (f) => (/-latin-\d/.test(f.name) ? 0 : /-latin-ext-/.test(f.name) ? 1 : 2);
  faces.sort((a, b) => rank(a) - rank(b));
  return (faceCache[weight] = faces);
}

const FAMILY = 'JBMono';
export const FONT_STACK = `${FAMILY},'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;

export class Fonts {
  constructor() {
    this.used = { 400: new Set(), 700: new Set() };
  }
  add(text, weight = 400) {
    for (const ch of String(text)) this.used[weight].add(ch);
  }
  async css() {
    let out = '';
    for (const weight of [400, 700]) {
      const chars = [...this.used[weight]];
      if (!chars.length) continue;
      const buckets = new Map();
      for (const ch of chars) {
        const cp = ch.codePointAt(0);
        const face = facesFor(weight).find((f) => f.ranges.some(([a, b]) => cp >= a && cp <= b));
        if (!face) continue;
        if (!buckets.has(face)) buckets.set(face, []);
        buckets.get(face).push(ch);
      }
      for (const [face, list] of buckets) {
        list.sort();
        const subset = await subsetFont(readFileSync(face.file), list.join(''), { targetFormat: 'woff2' });
        const range = list.map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase()}`).join(',');
        out += `@font-face{font-family:${FAMILY};font-weight:${weight};font-style:normal;` +
          `src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2');unicode-range:${range}}`;
      }
    }
    return out;
  }
}

// ---------- card ----------
export class Card {
  constructor({ w, h, theme, title, alt, T = 12 }) {
    Object.assign(this, { w, h, theme, title, alt });
    this.tl = new Timeline(T);
    this.fonts = new Fonts();
    this.parts = [];
    this.defs = [];
    this.extraCss = '';
    this.sample = false;
  }
  push(...s) {
    this.parts.push(...s);
  }
  cls(fx, start, dur) {
    return this.tl.cls(fx, start, dur);
  }
  // Text element. Registers its characters for the embedded font subset.
  text(x, y, str, { size = 16, weight = 400, fill = this.theme.text, anchor, cls, opacity, extra = '' } = {}) {
    this.fonts.add(str, weight);
    const a = anchor ? ` text-anchor="${anchor}"` : '';
    const w = weight !== 400 ? ` font-weight="${weight}"` : '';
    const c = cls ? ` class="${cls}"` : '';
    const o = opacity != null ? ` opacity="${opacity}"` : '';
    return `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}" fill="${fill}"${w}${a}${c}${o}${extra}>${esc(str)}</text>`;
  }
  // Text whose characters appear one by one, like typing.
  typed(x, y, str, start, step, opts = {}) {
    const size = opts.size ?? 16;
    let out = '';
    [...str].forEach((ch, i) => {
      if (ch === ' ') return;
      out += this.text(x + i * size * CHAR_W, y, ch, { ...opts, cls: this.cls('fade', start + i * step, 0.1) });
    });
    return out;
  }
  sq(x, y, s, fill, { rx = Math.max(1.5, s * 0.2), cls, extra = '' } = {}) {
    return `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(s)}" height="${r2(s)}" rx="${r2(rx)}" fill="${fill}"${cls ? ` class="${cls}"` : ''}${extra}/>`;
  }
  // Standard title bar: three squares and a muted path-like title.
  header(label, { start = 0 } = {}) {
    const t = this.theme;
    const c = this.cls('pop', start, 0.4);
    let out = '';
    [t.sq[2], t.sq[3], t.sq[4]].forEach((f, i) => (out += this.sq(28 + i * 18, 26, 12, f, { rx: 2.5, cls: this.cls('pop', start + i * 0.08, 0.4) })));
    out += this.text(92, 37, label, { size: 15, fill: t.muted, cls: this.cls('fade', start + 0.2, 0.4) });
    void c;
    if (this.sample) out += this.sampleLabel();
    return out;
  }
  sampleLabel() {
    const t = this.theme;
    const label = 'Sample data';
    const w = textWidth(label, 12) + 20;
    const x = this.w - 24 - w;
    return `<g><rect x="${r2(x)}" y="20" width="${r2(w)}" height="24" rx="4" fill="none" stroke="${t.muted}" stroke-dasharray="3 3"/>` +
      this.text(x + w / 2, 36, label, { size: 12, fill: t.muted, anchor: 'middle' }) + '</g>';
  }
  async render() {
    const t = this.theme;
    const titleText = this.title;
    const fontCss = await this.fonts.css();
    const css =
      fontCss +
      `text{font-family:${FONT_STACK};white-space:pre}` +
      this.tl.css() +
      this.extraCss +
      '@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}';
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-labelledby="title desc">` +
      `<title id="title">${esc(titleText)}</title><desc id="desc">${esc(this.alt)}</desc>` +
      `<style>${css}</style>` +
      (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '') +
      `<rect x="0.5" y="0.5" width="${this.w - 1}" height="${this.h - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>` +
      this.parts.join('') +
      '</svg>\n'
    );
  }
}
