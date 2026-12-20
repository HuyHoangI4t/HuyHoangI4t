// Data loading (fetched or sample), streaks, icons, pixel font and photo grid.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import { rng } from './core.mjs';

// ---------- GitHub data ----------
const iso = (d) => d.toISOString().slice(0, 10);

function sampleData(cfg) {
  const rand = rng(`sample:${cfg.username}`);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  // Start on a Sunday so the calendar has whole weeks, like GitHub's.
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  const days = [];
  for (let d = new Date(start); d <= today; d.setUTCDate(d.getUTCDate() + 1)) {
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const r = rand();
    const count = r < (weekend ? 0.55 : 0.3) ? 0 : Math.floor(1 + rand() * rand() * 14);
    days.push({ date: iso(d), count });
  }
  // A guaranteed run so the streak animation has something to show.
  for (let i = days.length - 60; i < days.length - 38; i++) days[i].count ||= 2;
  for (const d of days) d.level = d.count === 0 ? 0 : d.count < 3 ? 1 : d.count < 6 ? 2 : d.count < 9 ? 3 : 4;
  return {
    sample: true,
    totals: { commits: 640, pullRequests: 38, issues: 21, stars: 57, repos: 24, followers: 30 },
    calendar: { total: days.reduce((s, d) => s + d.count, 0), days },
    languages: [
      { name: 'TypeScript', size: 420 },
      { name: 'PHP', size: 260 },
      { name: 'JavaScript', size: 150 },
      { name: 'C++', size: 90 },
      { name: 'HTML', size: 50 },
      { name: 'CSS', size: 30 },
    ],
    repos: [],
  };
}

export function loadData(root, cfg) {
  const file = join(root, 'profile', 'data', 'github.json');
  if (existsSync(file)) {
    const d = JSON.parse(readFileSync(file, 'utf8'));
    return { sample: false, ...d };
  }
  return sampleData(cfg);
}

// ---------- streaks ----------
export function streaks(days) {
  let longest = { len: 0, start: null, end: null, from: -1 };
  let run = 0;
  days.forEach((d, i) => {
    run = d.count > 0 ? run + 1 : 0;
    if (run > longest.len) longest = { len: run, start: days[i - run + 1].date, end: d.date, from: i - run + 1 };
  });
  // Current streak: ends today, or yesterday if nothing has been pushed yet today.
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let current = { len: 0, start: null, end: null };
  let j = i;
  while (j >= 0 && days[j].count > 0) j--;
  if (i - j > 0) current = { len: i - j, start: days[j + 1].date, end: days[i].date };
  return { longest, current };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (m) => MONTHS[m];
export function fmtDate(s, withYear = true) {
  const d = new Date(`${s}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}${withYear ? `, ${d.getUTCFullYear()}` : ''}`;
}
export function fmtRange(a, b) {
  if (!a) return 'no streak yet';
  if (a === b) return fmtDate(a);
  const sameYear = a.slice(0, 4) === b.slice(0, 4);
  return `${fmtDate(a, !sameYear)} - ${fmtDate(b)}`;
}

export const shortHash = (text) => createHash('sha1').update(text).digest('hex').slice(0, 7);

// ---------- icons ----------
const norm = (s) =>
  String(s).toLowerCase().replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/#/g, 'sharp').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const iconIndex = new Map();
for (const [key, icon] of Object.entries(simpleIcons)) {
  if (!key.startsWith('si') || !icon?.path) continue;
  iconIndex.set(icon.slug, icon);
  if (!iconIndex.has(norm(icon.title))) iconIndex.set(norm(icon.title), icon);
}
const ALIASES = { html: 'html5', js: 'javascript', ts: 'typescript', node: 'nodedotjs', nodejs: 'nodedotjs', cpp: 'cplusplus', csharp: 'csharp', golang: 'go', postgres: 'postgresql', tailwind: 'tailwindcss', nextjs: 'nextdotjs', vue: 'vuedotjs', email: 'line:mail', mail: 'line:mail' };

// Simple 24x24 line icons, drawn when simple-icons has no logo.
export const LINE_ICONS = {
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16',
  cup: 'M5 10h11v4a6 6 0 0 1-6 6h0a6 6 0 0 1-5-6zM16 11.5h1.5a2.5 2.5 0 0 1 0 5H15.5M8.5 3c-1 1.5 1 2.5 0 4.5M12.5 3c-1 1.5 1 2.5 0 4.5',
  mail: 'M3 5.5h18v13H3zM3.5 6.5l8.5 6.5 8.5-6.5',
  linkedin: 'M3.5 3.5h17v17h-17zM8 10.5V17M8 7.2v.3M11.5 17v-6.5M11.5 13.5a2.75 2.75 0 0 1 5.5 0V17',
  database: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
  terminal: 'M3.5 4.5h17v15h-17zM7 9l3 3-3 3M12.5 15H17',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
};
function lineIconFor(name) {
  const n = norm(name);
  if (n.includes('java') && !n.includes('script')) return 'cup';
  if (n.includes('mail')) return 'mail';
  if (n.includes('linkedin')) return 'linkedin';
  if (/sql|database|db|mongo|redis/.test(n)) return 'database';
  if (/shell|bash|terminal|cli|zsh|powershell/.test(n)) return 'terminal';
  if (/web|site|blog|portfolio/.test(n)) return 'globe';
  return 'code';
}

// Returns { kind: 'brand', path } or { kind: 'line', path }.
export function findIcon(name, override) {
  const want = override || ALIASES[norm(name)] || norm(name);
  if (String(want).startsWith('line:')) return { kind: 'line', path: LINE_ICONS[want.slice(5)] || LINE_ICONS.code };
  const icon = iconIndex.get(want) || iconIndex.get(norm(want));
  if (icon) return { kind: 'brand', path: icon.path, title: icon.title };
  return { kind: 'line', path: LINE_ICONS[lineIconFor(name)] };
}

// Draws an icon centred at (cx, cy) with the given size. No class: wrap it in a <g> to animate.
export function iconSvg(icon, cx, cy, size, color) {
  const s = size / 24;
  const tr = `translate(${cx - size / 2} ${cy - size / 2}) scale(${s})`;
  if (icon.kind === 'brand') return `<path transform="${tr}" d="${icon.path}" fill="${color}"/>`;
  return `<path transform="${tr}" d="${icon.path}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------- 5x7 pixel font ----------
const GLYPHS = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111', 3: '11111 00010 00100 00010 00001 10001 01110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000', '-': '00000 00000 00000 11111 00000 00000 00000',
  '.': '00000 00000 00000 00000 00000 00000 00100',
};

// Returns the lit cells of the name as [{x, y}] on a grid where each letter is 5 wide plus 1 gap.
export function pixelName(name) {
  const clean = String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9 .-]/g, '')
    .slice(0, 8);
  const cells = [];
  [...clean].forEach((ch, i) => {
    GLYPHS[ch].split(' ').forEach((row, y) => {
      [...row].forEach((bit, x) => bit === '1' && cells.push({ x: i * 6 + x, y }));
    });
  });
  return { text: clean, cells, width: clean.length * 6 - 1 };
}

// ---------- photo grid ----------
// Returns a 40x40 array of levels: -1 = background (empty square), 0..6 = darkest..lightest.
export async function photoGrid(root, cfg, N = 40) {
  const file = cfg.photo && join(root, cfg.photo);
  if (!file || !existsSync(file)) return null;
  let img = sharp(file).rotate();
  const meta = await sharp(file).rotate().metadata();
  if (cfg.photoCrop) {
    const { left = 0, top = 0 } = cfg.photoCrop;
    const size = Math.min(cfg.photoCrop.size ?? Math.min(meta.width, meta.height), meta.width - left, meta.height - top);
    img = img.extract({ left, top, width: size, height: size }).resize(N, N, { fit: 'fill' });
  } else {
    // No crop given: let sharp find the most interesting region (usually the face).
    img = img.resize(N, N, { fit: 'cover', position: sharp.strategy.attention });
  }
  const { data } = await img.flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

  // Background: flood fill from the border with colours close to the border's median colour.
  const border = [];
  for (let i = 0; i < N; i++) border.push(i, (N - 1) * N + i, i * N, i * N + N - 1);
  const med = [0, 1, 2].map((k) => {
    const v = border.map((i) => px(i)[k]).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)];
  });
  const thr = cfg.photoBackgroundThreshold ?? 42;
  const dist = (c) => Math.hypot(c[0] - med[0], c[1] - med[1], c[2] - med[2]);
  const bg = new Uint8Array(N * N);
  if (thr > 0) {
    const queue = border.filter((i) => dist(px(i)) < thr);
    queue.forEach((i) => (bg[i] = 1));
    while (queue.length) {
      const i = queue.pop();
      const x = i % N, y = Math.floor(i / N);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        if (!bg[j] && dist(px(j)) < thr) { bg[j] = 1; queue.push(j); }
      }
    }
  }
  // Equalise: rank foreground pixels by brightness into 7 even groups.
  const fg = [];
  for (let i = 0; i < N * N; i++) if (!bg[i]) fg.push([i, lum(px(i))]);
  fg.sort((a, b) => a[1] - b[1]);
  const levels = new Array(N * N).fill(-1);
  fg.forEach(([i], rank) => (levels[i] = Math.min(6, Math.floor((rank / fg.length) * 7))));
  return levels;
}
