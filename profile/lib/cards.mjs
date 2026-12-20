// Redesigned square-pixel card layouts (Bento / Editorial / Ring / Heatmap style).
// Every card builds, holds, clears, and loops via CSS keyframes with prefers-reduced-motion support.
import { Card, CHAR_W, esc, fmt, mix, r2, ramp, rng, textWidth, truncate, wrap } from './core.mjs';
import { findIcon, fmtRange, iconSvg, monthName, pixelName, shortHash, streaks } from './data.mjs';

const FULL = 1280;
const HALF = 630;

// Vibrant multi-color language accents derived from the theme palette
function langShade(t, lang) {
  const a = t.accents;
  const map = {
    TypeScript: a[5], // indigo/blue
    PHP: a[6],        // violet/purple
    'C++': a[0],      // rose/coral
    JavaScript: a[2], // amber/gold
    SVG: a[3],        // emerald/mint
    HTML: a[1],       // orange
    CSS: a[4],        // cyan/sky
    Java: a[7],       // pink/magenta
  };
  return map[lang] || a[4];
}

// ---------- 1. header (asymmetric bento hero: name LEFT, framed portrait RIGHT) ----------
export function header(ctx, t) {
  const { cfg, photo } = ctx;
  const name = pixelName(cfg.name);
  const card = new Card({
    w: FULL, h: 420, theme: t,
    title: `${cfg.name} - ${cfg.role}`,
    alt: `${name.text}: ${cfg.role}. ${cfg.location}. Portrait drawn as a grid of squares.`,
  });
  const rand = rng(`bento-header:${cfg.username}`);

  // Left hero bento panel
  const px = 28, py = 28, pw = 816, ph = 364;
  card.push(`<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="12" fill="${t.bg}" stroke="${t.border}"/>`);

  // Calm background matrix across left panel with soft pastel specks
  const gCols = 40, gRows = 16, gStep = 19, gSq = 12;
  const gx0 = px + 30, gy0 = py + 52;
  let bgGrid = '';
  for (let r = 0; r < gRows; r++) {
    for (let c = 0; c < gCols; c++) {
      const v = rand();
      const fill = v < 0.80 ? t.sq[0] : mix(t.sq[0], t.accents[(c + r) % t.accents.length], t.mode === 'light' ? 0.35 : 0.28);
      bgGrid += card.sq(gx0 + c * gStep, gy0 + r * gStep, gSq, fill, { rx: 2, cls: card.cls('fade', 0.1 + (c / gCols) * 0.9, 0.35) });
    }
  }
  card.push(`<g opacity="0.65">${bgGrid}</g>`);

  // Top terminal pill
  const pillText = `> whoami  ·  @${cfg.username}`;
  const pillW = textWidth(pillText, 14) + 66;
  card.push(
    `<g class="${card.cls('fade', 0.1, 0.4)}">` +
      `<rect x="${px + 28}" y="${py + 22}" width="${r2(pillW)}" height="30" rx="6" fill="${t.sq[0]}" stroke="${t.border}"/>` +
      card.sq(px + 42, py + 32, 9, t.strong, { rx: 2 }) +
      card.text(px + 60, py + 42, pillText, { size: 14, fill: t.muted }) +
      `</g>`,
  );

  // Giant 3D-extruded rainbow pixel name centered in left panel
  const gc = Math.min(24, Math.floor((pw - 100) / Math.max(1, name.width)));
  const gs = Math.round(gc * 0.82);
  const nameTotalW = name.width * gc - (gc - gs);
  const nx = px + Math.round((pw - nameTotalW) / 2);
  const ny = py + 84;
  const nameRamp = ramp([t.accents[4], t.accents[5], t.accents[6], t.accents[7], t.accents[0], t.accents[1]], Math.max(2, name.width));
  let shadow = '', lit = '', clip = '';
  for (const p of name.cells) {
    const x = nx + p.x * gc;
    const y = ny + p.y * gc;
    const d = 0.6 + (p.x / Math.max(1, name.width)) * 1.4 + p.y * 0.03;
    const cMain = nameRamp[Math.min(nameRamp.length - 1, p.x)];
    const cShadow = mix(cMain, t.mode === 'light' ? '#FFFFFF' : '#000000', t.mode === 'light' ? 0.55 : 0.45);
    shadow += card.sq(x + 4, y + 4, gs, cShadow, { rx: 3, cls: card.cls('pop', d, 0.35) });
    lit += card.sq(x, y, gs, cMain, { rx: 3, cls: card.cls('pop', d + 0.08, 0.35) });
    clip += `<rect x="${x}" y="${y}" width="${gs}" height="${gs}" rx="3"/>`;
  }
  card.defs.push(
    `<clipPath id="hnm">${clip}</clipPath>`,
    `<linearGradient id="hsw" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/>` +
      `<stop offset="0.5" stop-color="#fff" stop-opacity="${t.mode === 'light' ? 0.68 : 0.55}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
  );
  card.push(`<g opacity="0.65">${shadow}</g><g>${lit}</g>`);
  card.push(
    `<g clip-path="url(#hnm)"><g transform="skewX(-16)"><rect x="${nx - 160}" y="${ny - 10}" width="160" height="${7 * gc + 20}" fill="url(#hsw)" opacity="0" ` +
      `class="${card.tl.sweep(3.2, 1.5, 0, nameTotalW + 340)}"/></g></g>`,
  );

  // Role text underneath the name inside left panel
  const roleLines = wrap(cfg.role, Math.floor((pw - 72) / (21 * CHAR_W)), 2);
  const ry = ny + 7 * gc + 40;
  roleLines.forEach((line, i) => {
    card.push(card.text(px + 36, ry + i * 30, line, { size: 21, fill: t.text, cls: card.cls('rise', 2.2 + i * 0.14, 0.45) }));
  });

  // Bottom rainbow mini accent bar inside left panel
  const by = py + ph - 26;
  for (let i = 0; i < 16; i++) {
    const fill = i < t.accents.length ? t.accents[i] : t.accents[i % t.accents.length];
    card.push(card.sq(px + 36 + i * 14, by - 7, 9, i < 12 ? fill : t.sq[0], { rx: 2, cls: card.cls('pop', 2.6 + i * 0.04, 0.3) }));
  }
  card.push(card.text(px + pw - 36, by + 2, 'status: building', { size: 13, fill: t.muted, anchor: 'end', cls: card.cls('fade', 2.9, 0.4) }));

  // Right framed portrait badge (40x40 rounded squares)
  const rx = 872, ryPanel = 28, rw = 380, rh = 364;
  card.push(`<rect x="${rx}" y="${ryPanel}" width="${rw}" height="${rh}" rx="12" fill="${t.sq[0]}" stroke="${t.border}"/>`);

  // Corner pixel brackets around portrait in vibrant accents
  const corners = [
    [rx + 18, ryPanel + 18, t.accents[4]], [rx + rw - 30, ryPanel + 18, t.accents[6]],
    [rx + 18, ryPanel + rh - 52, t.accents[3]], [rx + rw - 30, ryPanel + rh - 52, t.accents[0]],
  ];
  corners.forEach(([cx, cy, cf], i) => {
    card.push(card.sq(cx, cy, 10, cf, { rx: 2, cls: card.cls('pop', 0.4 + i * 0.1, 0.35) }));
  });

  const N = 40, cell = 7.4, s = 6.3;
  const gridPx = N * cell - (cell - s);
  const ox = rx + (rw - gridPx) / 2;
  const oy = ryPanel + 24;
  let levels = photo;
  if (!levels) {
    const h = rng(`face:${cfg.username}`);
    const pat = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => h() > 0.5));
    levels = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const pxx = Math.floor(x / 8), pyy = Math.floor(y / 8);
      const on = pat[pyy][pxx < 3 ? pxx : 4 - pxx];
      levels.push(on ? (pyy + pxx) % 3 : -1);
    }
  }
  let pg = '';
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const lvl = levels[y * N + x];
      const fill = lvl < 0 ? t.bg : t.mode === 'light' ? t.shades7[6 - lvl] : t.shades7[lvl];
      pg += card.sq(ox + x * cell, oy + y * cell, s, fill, { rx: 1.4, cls: card.cls('pop', 0.25 + ((x + y) / 78) * 1.9 + rand() * 0.12, 0.4) });
    }
  }
  card.push(`<g>${pg}</g>`);

  // Location strip below portrait
  const locY = ryPanel + rh - 18;
  const pin = ['01110', '11011', '11111', '01110', '00100'];
  const pinX = rx + 102;
  let pinSvg = '';
  pin.forEach((row, r) => [...row].forEach((b, c) => b === '1' && (pinSvg += card.sq(pinX + c * 3.4, locY - 14 + r * 3.4, 2.8, t.strong, { rx: 0.6 }))));
  card.push(`<g class="${card.cls('pop', 2.6, 0.35)}">${pinSvg}</g>`);
  card.push(card.text(pinX + 26, locY, cfg.location, { size: 15, fill: t.muted, cls: card.cls('fade', 2.7, 0.4) }));

  return card;
}

// ---------- 2. about (2x2 bento commit cards) ----------
export function about(ctx, t) {
  const items = (ctx.cfg.about || []).slice(0, 4);
  const cols = 2, gapX = 24, gapY = 20;
  const tileW = (FULL - 80 - gapX) / cols;
  const tileH = 112;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const card = new Card({
    w: FULL, h: 92 + rows * tileH + (rows - 1) * gapY + 26, theme: t,
    title: 'About - commit cards',
    alt: 'About me: ' + items.map((i) => `${i.message} (${i.date})`).join('; '),
  });
  card.push(card.header('~/journal  commit log cards'));

  // Subtle connecting square dots between left and right columns
  for (let r = 0; r < rows; r++) {
    const cy = 72 + r * (tileH + gapY) + tileH / 2 - 3;
    card.push(card.sq(40 + tileW + gapX / 2 - 3, cy, 6, t.sq[2], { rx: 1.5, cls: card.cls('pop', 0.9 + r * 0.4, 0.35) }));
  }

  items.forEach((it, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 40 + col * (tileW + gapX);
    const y = 72 + row * (tileH + gapY);
    const d = 0.25 + i * 0.25;
    const hash = shortHash(`${it.message}\n${it.date}`);
    const tileAccent = [t.accents[0], t.accents[4], t.accents[3], t.accents[2]][i % 4];

    let g = `<rect x="${r2(x)}" y="${y}" width="${r2(tileW)}" height="${tileH}" rx="10" fill="${t.sq[0]}" stroke="${i === 0 ? tileAccent : t.border}" stroke-width="${i === 0 ? 1.8 : 1}"/>`;
    // Top-left commit square node + hash
    g += card.sq(x + 18, y + 18, 12, tileAccent, { rx: 2.5 });
    g += card.text(x + 40, y + 29, hash, { size: 15, fill: tileAccent, weight: 700 });
    if (i === 0) {
      g += `<rect x="${x + 114}" y="${y + 13}" width="58" height="22" rx="4" fill="${tileAccent}"/>`;
      g += card.text(x + 143, y + 29, 'HEAD', { size: 12, weight: 700, fill: t.mode === 'light' ? '#FFFFFF' : '#0D0A1A', anchor: 'middle' });
    }
    // Right-aligned date badge
    const dateW = textWidth(it.date, 13) + 18;
    g += `<rect x="${r2(x + tileW - 18 - dateW)}" y="${y + 13}" width="${r2(dateW)}" height="22" rx="4" fill="${t.bg}" stroke="${t.border}"/>`;
    g += card.text(x + tileW - 18 - dateW / 2, y + 28, it.date, { size: 13, fill: t.muted, anchor: 'middle' });

    // Message wrapped neatly
    const lines = wrap(it.message, Math.floor((tileW - 44) / (17 * CHAR_W)), 2);
    lines.forEach((line, li) => {
      g += card.text(x + 18, y + 64 + li * 25, line, { size: 17, fill: t.text });
    });

    // Tiny square activity bar in bottom-right corner
    for (let k = 0; k < 4; k++) {
      g += card.sq(x + tileW - 58 + k * 10, y + tileH - 18, 6, k <= (3 - i) ? tileAccent : t.border, { rx: 1.2 });
    }
    card.push(`<g class="${card.cls('rise', d, 0.45)}">${g}</g>`);
  });

  return card;
}

// ---------- 3. stack (centered horizontal pixel-chip pill wall) ----------
export function stack(ctx, t) {
  const items = (ctx.cfg.stack || []).slice(0, 16).map((s) => (typeof s === 'string' ? { name: s } : s));
  // Split neatly into balanced rows (5, 5, 3 for 13 items)
  const rows = [];
  const rowCounts = items.length === 13 ? [5, 5, 3] : items.length <= 6 ? [items.length] : null;
  if (rowCounts) {
    let idx = 0;
    for (const c of rowCounts) rows.push(items.slice(idx, (idx += c)));
  } else {
    const perRow = Math.ceil(items.length / 2);
    for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow));
  }

  const chipH = 56, gapX = 14, gapY = 14;
  const h = 74 + rows.length * (chipH + gapY) + 18;
  const card = new Card({
    w: FULL, h, theme: t,
    title: 'Tech stack',
    alt: 'Tech stack: ' + items.map((i) => i.name).join(', '),
  });
  card.push(card.header(`~/toolbox  ${items.length} technologies`));

  let globalIdx = 0;
  rows.forEach((rowItems, ri) => {
    const widths = rowItems.map((it) => Math.max(150, Math.round(textWidth(it.name, 16) + 84)));
    const totalW = widths.reduce((a, b) => a + b, 0) + gapX * (rowItems.length - 1);
    let x = (FULL - totalW) / 2;
    const y = 74 + ri * (chipH + gapY);

    rowItems.forEach((it, ci) => {
      const w = widths[ci];
      const icon = findIcon(it.name, it.icon);
      const d = 0.25 + globalIdx * 0.09;
      const accent = t.accents[globalIdx % t.accents.length];
      const chipBorder = mix(t.border, accent, 0.45);
      card.push(
        `<g class="${card.cls('pop', d, 0.4)}">` +
          `<rect x="${r2(x)}" y="${y}" width="${w}" height="${chipH}" rx="10" fill="${t.sq[0]}" stroke="${chipBorder}"/>` +
          card.sq(x + 12, y + chipH / 2 - 4, 8, accent, { rx: 2 }) +
          iconSvg(icon, x + 42, y + chipH / 2, 26, accent) +
          card.text(x + 64, y + chipH / 2 + 6, it.name, { size: 16, fill: t.text }) +
          `</g>`,
      );
      x += w + gapX;
      globalIdx++;
    });
  });

  return card;
}

// ---------- 4. stats (half width: horizontal segmented square bars) ----------
export function stats(ctx, t) {
  const { data } = ctx;
  const tot = data.totals;
  const items = [
    ['commits', tot.commits],
    ['PRs', tot.pullRequests],
    ['issues', tot.issues],
    ['stars', tot.stars],
    ['repos', tot.repos],
  ];
  const card = new Card({
    w: HALF, h: 370, theme: t,
    title: 'GitHub stats',
    alt: (data.sample ? 'Sample data. ' : '') + 'GitHub stats (all time): ' + items.map(([k, v]) => `${fmt(v)} ${k}`).join(', '),
  });
  card.sample = data.sample;
  card.push(card.header('~/metrics  all time, log scale'));

  const max = Math.max(1, ...items.map(([, v]) => v));
  const segs = 18, segCell = 19, segS = 14;
  const barX = 142, startY = 92, stepY = 48;
  const rowColors = [t.accents[0], t.accents[4], t.accents[2], t.accents[6], t.accents[3]];

  items.forEach(([label, v], i) => {
    const y = startY + i * stepY;
    const filled = v > 0 ? Math.max(1, Math.round((segs * Math.log(v + 1)) / Math.log(max + 1))) : 0;
    const cEnd = rowColors[i % rowColors.length];
    const cStart = mix(cEnd, t.accents[(i + 5) % t.accents.length], 0.35);
    const barShades = ramp([cStart, cEnd], segs);
    card.push(card.text(40, y + 13, label, { size: 16, fill: t.muted, cls: card.cls('fade', 0.2 + i * 0.14, 0.35) }));
    for (let k = 0; k < segs; k++) {
      const sx = barX + k * segCell;
      card.push(card.sq(sx, y, segS, t.sq[0], { rx: 3 }));
      if (k < filled) {
        card.push(card.sq(sx, y, segS, barShades[k], { rx: 3, cls: card.cls('pop', 0.35 + i * 0.2 + k * 0.045, 0.3) }));
      }
    }
    card.push(
      card.text(HALF - 40, y + 14, fmt(v), {
        size: 19, weight: 700, anchor: 'end', fill: cEnd,
        cls: card.cls('rise', 0.45 + i * 0.2 + filled * 0.04, 0.35),
      }),
    );
  });

  // Rainbow pixel ruler baseline
  for (let i = 0; i < 45; i++) {
    card.push(card.sq(40 + i * 12, 336, 6, i % 5 === 0 ? t.accents[Math.floor(i / 5) % t.accents.length] : t.sq[0], { rx: 1 }));
  }
  return card;
}

// ---------- 5. languages (half width: square-pixel donut ring + legend) ----------
export function languages(ctx, t) {
  const { data } = ctx;
  const all = (data.languages || []).filter((l) => l.size > 0);
  const total = all.reduce((s, l) => s + l.size, 0);
  let list = all.slice(0, 6).map((l) => ({ name: l.name, size: l.size }));
  const rest = all.slice(6).reduce((s, l) => s + l.size, 0);
  if (rest > 0) list.push({ name: 'Other', size: rest, other: true });
  if (total > 0) {
    list.forEach((l) => ((l.exact = (l.size / total) * 100), (l.n = Math.floor(l.exact))));
    let left = 100 - list.reduce((s, l) => s + l.n, 0);
    [...list].sort((a, b) => (b.exact - b.n) - (a.exact - a.n)).forEach((l) => left-- > 0 && l.n++);
    list = list.filter((l) => l.n > 0);
  }
  list.forEach((l, i) => (l.color = l.other ? mix(t.sq[0], t.muted, 0.4) : langShade(t, l.name) || t.accents[i % t.accents.length]));

  const card = new Card({
    w: HALF, h: 370, theme: t,
    title: 'Languages',
    alt: (data.sample ? 'Sample data. ' : '') + 'Languages by code size: ' + (list.length ? list.map((l) => `${l.name} ${l.n}%`).join(', ') : 'no data'),
  });
  card.sample = data.sample;
  card.push(card.header('~/code  language share'));

  // Ring made of 40 rounded squares
  const cx = 180, cy = 214, radius = 98, count = 40, sqSize = 13;
  const ringOwners = [];
  if (list.length) {
    let rem = count;
    list.forEach((l, i) => {
      const k = i === list.length - 1 ? rem : Math.max(1, Math.round((l.n / 100) * count));
      const take = Math.min(k, rem);
      for (let j = 0; j < take; j++) ringOwners.push(l);
      rem -= take;
    });
  }
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius - sqSize / 2;
    const y = cy + Math.sin(angle) * radius - sqSize / 2;
    const owner = ringOwners[i];
    card.push(card.sq(x, y, sqSize, t.sq[0], { rx: 3 }));
    if (owner) {
      card.push(card.sq(x, y, sqSize, owner.color, { rx: 3, cls: card.cls('pop', 0.25 + i * 0.045, 0.35) }));
    }
  }
  // Center readout inside ring
  const top = list[0];
  if (top) {
    card.push(
      `<g class="${card.cls('fade', 1.1, 0.45)}">` +
        card.text(cx, cy - 12, truncate(top.name, 10), { size: 14, fill: t.muted, anchor: 'middle' }) +
        card.text(cx, cy + 26, `${top.n}%`, { size: 36, weight: 700, fill: top.color, anchor: 'middle' }) +
        `</g>`,
    );
  }

  // Vertical legend with mini 8-square bars
  const lx = 338;
  list.forEach((l, i) => {
    const y = 96 + i * 42;
    const miniFilled = Math.max(1, Math.round((l.n / (top?.n || 100)) * 8));
    let row = card.sq(lx, y - 11, 12, l.color, { rx: 2.5 });
    row += card.text(lx + 20, y, truncate(l.name, 14), { size: 15, fill: t.text });
    row += card.text(HALF - 40, y, `${l.n}%`, { size: 15, fill: t.muted, anchor: 'end' });
    for (let k = 0; k < 8; k++) {
      row += card.sq(lx + 20 + k * 14, y + 7, 10, k < miniFilled ? l.color : t.sq[0], { rx: 2 });
    }
    card.push(`<g class="${card.cls('rise', 0.5 + i * 0.16, 0.4)}">${row}</g>`);
  });
  return card;
}

// ---------- 6. streak (top 3 KPI tiles + full-width heatmap below) ----------
export function streak(ctx, t) {
  const { data } = ctx;
  const days = data.calendar.days;
  const { longest, current } = streaks(days);
  const card = new Card({
    w: FULL, h: 356, theme: t, T: 14,
    title: 'Contribution streak',
    alt:
      (data.sample ? 'Sample data. ' : '') +
      `${fmt(data.calendar.total)} contributions in the last year. Current streak: ${current.len} days. ` +
      `Longest streak: ${longest.len} days (${fmtRange(longest.start, longest.end)}).`,
  });
  card.sample = data.sample;
  card.push(card.header('~/activity  the last year'));

  // Top 3 KPI tiles across full width
  const tileW = 386, tileGap = 21, ty = 64, tileH = 84;
  const kpis = [
    ['TOTAL CONTRIBUTIONS', fmt(data.calendar.total), days.length ? fmtRange(days[0].date, days[days.length - 1].date) : '', t.accents[4], false],
    ['CURRENT STREAK', `${current.len} ${current.len === 1 ? 'day' : 'days'}`, fmtRange(current.start, current.end), t.accents[3], false],
    ['LONGEST STREAK', `${longest.len} ${longest.len === 1 ? 'day' : 'days'}`, fmtRange(longest.start, longest.end), t.accents[0], true],
  ];
  kpis.forEach(([label, val, dates, accentColor, accent], i) => {
    const x = 40 + i * (tileW + tileGap);
    let g = `<rect x="${x}" y="${ty}" width="${tileW}" height="${tileH}" rx="10" fill="${t.sq[0]}" stroke="${accent ? accentColor : mix(t.border, accentColor, 0.4)}" stroke-width="${accent ? 1.8 : 1}"/>`;
    g += card.sq(x + 18, ty + 18, 9, accentColor, { rx: 2 });
    g += card.text(x + 36, ty + 27, label, { size: 12, fill: t.muted });
    g += card.text(x + 18, ty + 62, val, { size: 28, weight: 700, fill: accentColor });
    g += card.text(x + tileW - 18, ty + 60, dates, { size: 13, fill: t.muted, anchor: 'end' });
    card.push(`<g class="${card.cls('rise', 0.2 + i * 0.16, 0.45)}">${g}</g>`);
  });

  // Full-width contribution heatmap centered underneath
  const w0 = days.length ? new Date(`${days[0].date}T00:00:00Z`).getUTCDay() : 0;
  const cols = Math.ceil((days.length + w0) / 7);
  const cell = 21, s = 16;
  const mapW = cols * cell - (cell - s);
  const gx = Math.round((FULL - mapW) / 2);
  const gy = 186;
  const pos = (i) => {
    const col = Math.floor((i + w0) / 7);
    const row = (i + w0) % 7;
    return { x: gx + col * cell, y: gy + row * cell, col, row };
  };

  // Snake animation timing (pure CSS keyframes, 14s loop, no JS)
  const T = card.tl.T;
  const snakeStart = 0.6;
  const snakeDur = 10.6;
  const totalSlots = cols * 7;
  const stepFrac = (row, col) => (row * cols + (row % 2 === 0 ? col : cols - 1 - col)) / Math.max(1, totalSlots - 1);

  // Build exact serpentine CSS keyframes for the snake segments (zig-zag left->right, right->left)
  const pPct = (sec) => `${r2((sec / T) * 100)}%`;
  const rowDur = snakeDur / 7;
  const snakeStops = [];
  for (let row = 0; row < 7; row++) {
    const y = r2(gy + row * cell);
    const xL = r2(gx);
    const xR = r2(gx + (cols - 1) * cell);
    const t0 = snakeStart + row * rowDur;
    const tTurn = t0 + rowDur * 0.90;
    const tNext = t0 + rowDur;
    const fromX = row % 2 === 0 ? xL : xR;
    const toX = row % 2 === 0 ? xR : xL;
    if (row === 0) snakeStops.push(`0%,${pPct(t0)}{transform:translate(${fromX}px,${y}px);opacity:0}`);
    if (row === 0) snakeStops.push(`${pPct(t0 + 0.12)}{transform:translate(${fromX}px,${y}px);opacity:1}`);
    snakeStops.push(`${pPct(tTurn)}{transform:translate(${toX}px,${y}px);opacity:1}`);
    if (row < 6) {
      const nextY = r2(gy + (row + 1) * cell);
      snakeStops.push(`${pPct(tNext)}{transform:translate(${toX}px,${nextY}px);opacity:1}`);
    } else {
      snakeStops.push(`${pPct(tTurn + 0.25)},100%{transform:translate(${toX}px,${y}px);opacity:0}`);
    }
  }
  const snakeCss =
    `@keyframes snk{${snakeStops.join('')}}` +
    `.snk{animation:snk ${T}s linear infinite both;opacity:0}` +
    `.snk-eat{transform-box:fill-box;transform-origin:center}` +
    `@media (prefers-reduced-motion:reduce){.snake-wrap{display:none!important}}`;

  // Per-square eat keyframes (shared buckets for compact SVG size)
  const eatBuckets = new Set();
  const eatCls = (sec) => {
    const q = Math.round(sec * 10) / 10;
    const id = `e${Math.round(q * 10)}`;
    if (!eatBuckets.has(id)) {
      eatBuckets.add(id);
      const tEat = pPct(Math.max(0.2, q - 0.08));
      const tGone = pPct(Math.min(T - 2.2, q + 0.16));
      const tBack0 = pPct(Math.min(T - 1.6, 11.7 + ((q - snakeStart) / snakeDur) * 1.1));
      const tBack1 = pPct(Math.min(T - 0.4, 12.1 + ((q - snakeStart) / snakeDur) * 1.1));
      eatStyle.push(
        `@keyframes ${id}{0%,${tEat}{opacity:1;transform:scale(1)}` +
          `${tGone},${tBack0}{opacity:0;transform:scale(0.15)}` +
          `${tBack1},100%{opacity:1;transform:scale(1)}}` +
          `.${id}{animation:${id} ${T}s ease-out infinite both}`,
      );
    }
    return id;
  };
  const eatStyle = [];

  let g = '';
  let lastLabel = -9;
  days.forEach((d, i) => {
    const p = pos(i);
    // Base empty cell stays visible underneath when the snake eats the active square
    g += card.sq(p.x, p.y, s, t.sq[0], { rx: 3 });
    if ((d.level ?? 0) > 0) {
      const eatAt = snakeStart + stepFrac(p.row, p.col) * snakeDur;
      g += card.sq(p.x, p.y, s, t.sq[d.level], { rx: 3, cls: `snk-eat ${eatCls(eatAt)}` });
    }
    const dt = new Date(`${d.date}T00:00:00Z`);
    if ((dt.getUTCDate() <= 7 && (i + w0) % 7 === 0) || i === 0) {
      if (p.col - lastLabel >= 2) {
        g += card.text(p.x, gy - 10, monthName(dt.getUTCMonth()), { size: 12, fill: t.muted });
        lastLabel = p.col;
      }
    }
  });
  card.push(g);

  // Longest streak outline highlights stay subtly crisp
  if (longest.len > 0) {
    let o = '';
    for (let k = 0; k < longest.len; k++) {
      const p = pos(longest.from + k);
      const eatAt = snakeStart + stepFrac(p.row, p.col) * snakeDur;
      o += card.sq(p.x, p.y, s, 'none', {
        rx: 3,
        cls: `snk-eat ${eatCls(eatAt)}`,
        extra: ` stroke="${t.text}" stroke-width="1.4"`,
      });
    }
    card.push(o);
  }

  // Glowing rainbow snake: head with tiny eyes + 5 tapering body segments
  const headColor = t.mode === 'light' ? '#10B981' : '#34D399';
  const bodyColors = [
    t.accents[4], // cyan
    t.accents[5], // indigo
    t.accents[6], // violet
    t.accents[7], // pink
    t.accents[0], // coral
  ];
  const eyeColor = t.mode === 'light' ? '#064E3B' : '#0D0A1A';
  let snakeMarkup = `<g class="snake-wrap">`;
  for (let b = bodyColors.length - 1; b >= 0; b--) {
    const segS = Math.max(8, s - (b + 1) * 1.4);
    const off = (s - segS) / 2;
    const delay = ((b + 1) * 0.085).toFixed(3);
    snakeMarkup += `<g class="snk" style="animation-delay:${delay}s">` +
      `<rect x="${r2(off)}" y="${r2(off)}" width="${r2(segS)}" height="${r2(segS)}" rx="${r2(segS * 0.3)}" fill="${bodyColors[b]}"/></g>`;
  }
  snakeMarkup += `<g class="snk">` +
    `<rect x="-1" y="-1" width="${s + 2}" height="${s + 2}" rx="5" fill="${headColor}" stroke="${t.bg}" stroke-width="1.2"/>` +
    `<rect x="3" y="3.5" width="3" height="3" rx="1" fill="${eyeColor}"/>` +
    `<rect x="${s - 6}" y="3.5" width="3" height="3" rx="1" fill="${eyeColor}"/>` +
    `</g></g>`;
  card.push(snakeMarkup);
  // Inject snake CSS into card's extra stylesheet hook
  card.extraCss = (card.extraCss || '') + snakeCss + eatStyle.join('');

  // Centered compact legend underneath
  const ly = gy + 7 * cell + 8;
  const legX = Math.round(FULL / 2 - 155);
  let leg = card.text(legX, ly + 10, 'Less', { size: 12, fill: t.muted });
  t.sq.forEach((c, i) => (leg += card.sq(legX + 42 + i * 16, ly, 12, c, { rx: 2.2 })));
  leg += card.text(legX + 42 + 5 * 16 + 6, ly + 10, 'More', { size: 12, fill: t.muted });
  leg += card.sq(legX + 190, ly, 12, t.strong, { rx: 2.2, extra: ` stroke="${t.text}" stroke-width="1.4"` });
  leg += card.text(legX + 210, ly + 10, 'longest streak', { size: 12, fill: t.muted });
  card.push(leg);

  return card;
}

// ---------- 7. projects (heading + 6 pinned repo cards in 3x2 grid) ----------
export function projectsHeading(ctx, t) {
  const n = (ctx.cfg.projects || []).slice(0, 6).length;
  const card = new Card({ w: FULL, h: 96, theme: t, title: 'Pinned repositories', alt: `Pinned repositories: ${n} selected projects` });
  card.push(card.header('~/pinned  selected work'));
  card.push(card.text(40, 76, 'Pinned Repositories', { size: 26, weight: 700, cls: card.cls('rise', 0.25, 0.45) }));
  const badgeX = 40 + textWidth('Pinned Repositories', 26) + 22;
  card.push(`<rect x="${r2(badgeX)}" y="54" width="60" height="24" rx="5" fill="${t.sq[0]}" stroke="${t.border}"/>`);
  card.push(card.text(badgeX + 30, 71, `${n} repos`, { size: 12, fill: t.muted, anchor: 'middle' }));
  for (let i = 0; i < 12; i++) {
    card.push(card.sq(FULL - 40 - (12 - i) * 18, 60, 12, t.accents[i % t.accents.length], { rx: 2.5, cls: card.cls('pop', 0.35 + i * 0.06, 0.3) }));
  }
  return card;
}

export function project(ctx, t, p) {
  const { data } = ctx;
  const repo = !data.sample ? (data.repos || []).find((r) => r.name.toLowerCase() === p.name.toLowerCase()) : null;
  const card = new Card({
    w: HALF, h: 210, theme: t,
    title: p.name,
    alt: `${p.name}: ${p.description} Language: ${p.language}. Tags: ${(p.tags || []).join(', ')}.` + (repo ? ` ${repo.stars} stars.` : ''),
  });

  // Top segmented rainbow pixel accent stripe
  const lColor = langShade(t, p.language);
  for (let i = 0; i < 20; i++) {
    const fill = i < 10 ? t.accents[i % t.accents.length] : t.sq[0];
    card.push(card.sq(24 + i * 10, 18, 6, fill, { rx: 1.5, cls: card.cls('pop', 0.1 + i * 0.025, 0.3) }));
  }

  // Top row: repo icon + name + "Public" pill badge
  const icon = findIcon(p.language || 'code', p.icon || 'line:code');
  card.push(
    `<g class="${card.cls('fade', 0.2, 0.35)}">` +
      `<rect x="24" y="38" width="38" height="38" rx="8" fill="${t.sq[0]}" stroke="${mix(t.border, lColor, 0.55)}"/>` +
      iconSvg(icon, 43, 57, 20, lColor) +
      card.text(76, 65, truncate(p.name, 26), { size: 22, weight: 700, fill: t.text }) +
      `</g>`,
  );
  card.push(
    `<g class="${card.cls('fade', 0.35, 0.35)}">` +
      `<rect x="${HALF - 90}" y="44" width="66" height="24" rx="12" fill="none" stroke="${t.border}"/>` +
      card.text(HALF - 57, 60, 'Public', { size: 12, fill: t.muted, anchor: 'middle' }) +
      `</g>`,
  );

  // Description
  wrap(p.description, Math.floor((HALF - 48) / (16 * CHAR_W)), 2).forEach((line, i) => {
    card.push(card.text(24, 108 + i * 24, line, { size: 16, fill: t.muted, cls: card.cls('rise', 0.4 + i * 0.1, 0.4) }));
  });

  // Bottom metadata bar: language dot + tags + real stars/forks
  const by = 178;
  let x = 24;
  card.push(
    `<g class="${card.cls('fade', 0.7, 0.35)}">` +
      card.sq(x, by - 12, 12, langShade(t, p.language), { rx: 3 }) +
      card.text(x + 20, by, p.language, { size: 14, fill: t.text }) +
      `</g>`,
  );
  x += 20 + textWidth(p.language, 14) + 18;
  (p.tags || []).slice(0, 3).forEach((tag, j) => {
    const w = textWidth(tag, 12) + 16;
    if (x + w > HALF - (repo ? 120 : 24)) return;
    card.push(
      `<g class="${card.cls('pop', 0.85 + j * 0.12, 0.35)}">` +
        `<rect x="${r2(x)}" y="${by - 16}" width="${r2(w)}" height="22" rx="4" fill="${t.sq[0]}" stroke="${t.border}"/>` +
        card.text(x + w / 2, by - 1, tag, { size: 12, fill: t.muted, anchor: 'middle' }) +
        `</g>`,
    );
    x += w + 8;
  });

  if (repo) {
    let rx = HALF - 24;
    if ((repo.forks ?? 0) > 0) {
      const fl = fmt(repo.forks);
      rx -= textWidth(fl, 13);
      card.push(
        `<g class="${card.cls('fade', 1.15, 0.35)}">` +
          card.text(rx, by, fl, { size: 13, fill: t.muted }) +
          `<path transform="translate(${r2(rx - 18)} ${by - 12}) scale(0.62)" fill="none" stroke="${t.muted}" stroke-width="2" d="M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9"/>` +
          `</g>`,
      );
      rx -= 30;
    }
    if (repo.stars > 0) {
      const sl = fmt(repo.stars);
      rx -= textWidth(sl, 13);
      card.push(
        `<g class="${card.cls('fade', 1.1, 0.35)}">` +
          card.text(rx, by, sl, { size: 13, fill: t.muted }) +
          `<path transform="translate(${r2(rx - 19)} ${by - 12}) scale(0.62)" fill="${t.muted}" d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"/>` +
          `</g>`,
      );
    }
  }
  return card;
}

// ---------- 8. links (stamp badges with handle subtitles) ----------
const LINK_META = {
  instagram: { label: 'Instagram', icon: 'instagram' },
  github: { label: 'GitHub', icon: 'github' },
  linkedin: { label: 'LinkedIn', icon: 'line:linkedin' },
  email: { label: 'Email', icon: 'line:mail' },
};
function linkSubtitle(key, url) {
  if (key === 'email') return url.replace(/^mailto:/, '').split('@')[0];
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    return key === 'instagram' ? `@${last}` : last;
  } catch {
    return key;
  }
}
export const linkHref = (key, url) => (key === 'email' && !/^mailto:/.test(url) ? `mailto:${url}` : url);
export const linkLabel = (key) => LINK_META[key]?.label || key.charAt(0).toUpperCase() + key.slice(1);

export function link(ctx, t, key, url, i) {
  const label = linkLabel(key);
  const sub = truncate(linkSubtitle(key, url), 16);
  const card = new Card({ w: 300, h: 112, theme: t, title: label, alt: `${label}: ${url.replace(/^mailto:/, '')}` });
  const icon = findIcon(label, LINK_META[key]?.icon);
  const d = 0.2 + i * 0.14;
  const brandColor = { instagram: t.accents[7], github: t.accents[6], linkedin: t.accents[4], email: t.accents[1] }[key] || t.accents[i % t.accents.length];

  // Corner pixel dot flourish
  card.push(card.sq(276, 14, 8, brandColor, { rx: 2, cls: card.cls('pop', d, 0.3) }));
  // Icon inside rounded square frame
  card.push(
    `<g class="${card.cls('pop', d, 0.4)}">` +
      `<rect x="20" y="22" width="48" height="48" rx="10" fill="${t.sq[0]}" stroke="${mix(t.border, brandColor, 0.5)}"/>` +
      iconSvg(icon, 44, 46, 26, brandColor) +
      `</g>`,
  );
  card.push(card.text(84, 44, label, { size: 20, weight: 700, fill: t.text, cls: card.cls('rise', d + 0.15, 0.4) }));
  card.push(card.text(84, 65, sub, { size: 13, fill: t.muted, cls: card.cls('fade', d + 0.25, 0.4) }));

  // Bottom gradient square strip
  for (let k = 0; k < 18; k++) {
    const cf = k < 6 ? mix(brandColor, t.accents[(i + 2) % t.accents.length], k / 6) : t.sq[0];
    card.push(card.sq(20 + k * 14.5, 88, 9, cf, { rx: 2, cls: card.cls('pop', d + 0.3 + k * 0.025, 0.3) }));
  }
  return card;
}

// ---------- 9. footer (pixel pulse waveform status strip) ----------
export function footer(ctx, t) {
  const { cfg } = ctx;
  const card = new Card({ w: FULL, h: 148, theme: t, title: `${cfg.username} profile footer`, alt: `${cfg.username} · ${cfg.location} · Built with squares` });
  card.push(`<line x1="36" y1="98" x2="${FULL - 36}" y2="98" stroke="${t.border}" stroke-dasharray="4 6"/>`);

  // Left identity text
  card.push(card.sq(40, 40, 12, t.strong, { rx: 3, cls: card.cls('pop', 0.1, 0.35) }));
  card.push(card.text(64, 52, `@${cfg.username}  ·  main`, { size: 18, weight: 700, fill: t.text, cls: card.cls('fade', 0.2, 0.4) }));

  // Centered symmetric rainbow pixel equalizer waveform
  const bars = 26, bx0 = 438, step = 16, baseMid = 46;
  const heights = [1, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 4, 5, 5, 4, 2, 3, 4, 5, 3, 4, 2, 3, 1, 2, 1];
  const waveColors = ramp([t.accents[4], t.accents[5], t.accents[6], t.accents[7], t.accents[0], t.accents[1], t.accents[2]], bars);
  for (let i = 0; i < bars; i++) {
    const h = heights[i % heights.length];
    const x = bx0 + i * step;
    const wc = waveColors[i];
    for (let k = 0; k < h; k++) {
      const yUp = baseMid - k * 9 - 4;
      const fill = k === h - 1 ? wc : mix(wc, t.sq[0], (h - 1 - k) * 0.22);
      card.push(card.sq(x, yUp + 12, 10, fill, { rx: 2, cls: card.cls('pop', 0.35 + i * 0.06 + k * 0.04, 0.3) }));
    }
  }

  // Right status text
  card.push(card.text(FULL - 40, 52, 'built with squares', { size: 16, fill: t.muted, anchor: 'end', cls: card.cls('fade', 1.4, 0.4) }));

  // Bottom bar info
  card.push(card.text(40, 126, cfg.location, { size: 14, fill: t.muted, cls: card.cls('fade', 1.6, 0.35) }));
  card.push(card.text(FULL - 40, 126, cfg.links?.email || '', { size: 14, fill: t.muted, anchor: 'end', cls: card.cls('fade', 1.7, 0.35) }));
  return card;
}

export { esc };
