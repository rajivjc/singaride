/* Runs in a browser page opened by bake.ts, which gives it `data`: the names, the trades and where each picture goes. */
/* global data */
const canvas = document.getElementById('sheet');
const c = canvas.getContext('2d');

const FONTS = {
  zh: { lacquer: "'Ma Shan Zheng'", painted: "900 'Noto Serif SC'", lightbox: "900 'Noto Sans SC'", timber: "'Ma Shan Zheng'", enamel: "900 'Noto Sans SC'", modern: "700 'Noto Sans SC'" },
  en: { lacquer: "700 'Playfair Display'", painted: "'Alfa Slab One'", lightbox: "700 'Oswald'", timber: "700 'Playfair Display'", enamel: "700 'Oswald'", modern: "600 'Josefin Sans'" },
  ta: { lacquer: "700 'Noto Serif Tamil'", painted: "800 'Baloo Thambi 2'", lightbox: "800 'Noto Sans Tamil'", timber: "700 'Noto Serif Tamil'", enamel: "800 'Baloo Thambi 2'", modern: "700 'Noto Sans Tamil'" },
};
FONTS.ms = { ...FONTS.en, lacquer: "'Alfa Slab One'" };
const font = (lang, style, px) => {
  const f = FONTS[lang][style];
  const at = f.indexOf("'");
  return `${f.slice(0, at)}${px}px ${f.slice(at)}, 'Noto Sans SC', 'Noto Sans Tamil', sans-serif`;
};

let seed = 1;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + rnd() * (b - a);
const of = (list) => list[Math.floor(rnd() * list.length)];
const mix = (a, b, t) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
const lighter = (h, t) => mix(h, '#fffaf0', t);
const darker = (h, t) => mix(h, '#0c0a08', t);

/** Draws into a cell in pixels from its top left, and paints a little past the edge against bleeding. */
function cell([x, y, w, h], draw, { clear = false, name = 0 } = {}) {
  seed = name * 7919 + 17;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.translate(x, y);
  draw(w, h);
  c.restore();
  if (clear) return;
  // Repeat the outermost pixels into the gap.
  const g = data.gap;
  c.drawImage(canvas, x, y, 1, h, x - g, y, g, h);
  c.drawImage(canvas, x + w - 1, y, 1, h, x + w, y, g, h);
  c.drawImage(canvas, x - g, y, w + 2 * g, 1, x - g, y - g, w + 2 * g, g);
  c.drawImage(canvas, x - g, y + h - 1, w + 2 * g, 1, x - g, y + h, w + 2 * g, g);
}
const rect = (x, y, w, h, colour) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };
const line = (points, width, colour) => {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineJoin = c.lineCap = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
};
const oval = (x, y, rx, ry, colour, turn = 0) => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); c.fill(); };
const frame = (x, y, w, h, t, colour) => { c.strokeStyle = colour; c.lineWidth = t; c.strokeRect(x + t / 2, y + t / 2, w - t, h - t); };
const poly = (points, colour) => { c.fillStyle = colour; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const round = (x, y, w, h, r, colour) => { c.fillStyle = colour; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

/** Age: soft blotches, streaks from the top and a dirty foot. */
function wear(w, h, amount) {
  c.save();
  for (let i = 0; i < 26; i++) {
    c.globalAlpha = rnd() * 0.09 * amount;
    rect(rnd() * w, 0, between(1, w * 0.012), h * between(0.2, 1), rnd() < 0.6 ? '#1c1814' : '#fff6e0');
  }
  for (let i = 0; i < 14; i++) {
    c.save();
    c.globalAlpha = rnd() * 0.1 * amount;
    c.translate(rnd() * w, rnd() * h);
    c.scale(w * between(0.05, 0.16), h * between(0.12, 0.45));
    const tone = rnd() < 0.5 ? '36,28,20' : '255,242,216';
    const blotch = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    blotch.addColorStop(0, `rgba(${tone},1)`);
    blotch.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = blotch;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  c.globalAlpha = 0.16 * amount;
  const g = c.createLinearGradient(0, h * 0.7, 0, h);
  g.addColorStop(0, 'rgba(30,22,14,0)');
  g.addColorStop(1, 'rgba(30,22,14,1)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
}
function grain(w, h, colour) {
  rect(0, 0, w, h, colour);
  for (let i = 0; i < h * 1.4; i++) {
    c.globalAlpha = between(0.04, 0.16);
    const y = rnd() * h;
    line([[0, y], [w * 0.3, y + between(-3, 3)], [w * 0.7, y + between(-3, 3)], [w, y]], between(0.5, 1.8), rnd() < 0.6 ? '#170d07' : '#ffdfae');
  }
  c.globalAlpha = 1;
}

/** Largest lettering that fits a box, with the middle of what is really drawn on (x, y). */
function words(text, lang, style, x, y, w, h, colour, { spacing = 0, carve = 0, left = false } = {}) {
  let px = h * 1.5;
  c.letterSpacing = '0px';
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const measure = () => {
    c.font = font(lang, style, px);
    c.letterSpacing = `${px * spacing}px`;
    const m = c.measureText(text);
    return { w: m.actualBoundingBoxRight + m.actualBoundingBoxLeft - px * spacing, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, left: m.actualBoundingBoxLeft };
  };
  let m = measure();
  px *= Math.min(w / m.w, h / (m.up + m.down));
  m = measure();
  const [tx, ty] = [left ? x + m.left : x - m.w / 2 + m.left, y + (m.up - m.down) / 2];
  if (carve) {
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillText(text, tx + carve, ty + carve * 1.3);
    c.fillStyle = 'rgba(255,248,220,0.35)';
    c.fillText(text, tx - carve * 0.5, ty - carve * 0.6);
  }
  c.fillStyle = colour;
  c.fillText(text, tx, ty);
  c.letterSpacing = '0px';
  return m.w;
}

// ---- Signs. They are painted in grey, and the tile gives the board and the lettering their colours (BOARD_GREY in atlas.ts). ----

const grey = (v) => { const n = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${n},${n},${n})`; };
/** How each family letters its signs: the big line, the small line, and the size of both as a part of the height. */
const HAND = {
  old: { big: 'lacquer', small: 'enamel', sizes: [0.56, 0.2], spacing: 0.16, carve: 1.6 },
  daily: { big: 'lightbox', small: 'lightbox', sizes: [0.54, 0.2], spacing: 0.08, carve: 0 },
  melayu: { big: 'painted', small: 'enamel', sizes: [0.46, 0.2], spacing: 0.02, carve: 0 },
  tamil: { big: 'painted', small: 'enamel', sizes: [0.56, 0.2], spacing: 0, carve: 0 },
  new: { big: 'modern', small: 'modern', sizes: [0.5, 0.17], spacing: 0.02, carve: 2 },
};
/** Newer shops each choose their own lettering. */
const OWN = ["700 'Playfair Display'", "600 'Josefin Sans'", "'Alfa Slab One'", "700 'Oswald'"];

/** The bare board, with the wear of its age. Streaks run down, so that two halves meet without a seam. */
function bare(w, h, tone, family) {
  rect(0, 0, w, h, grey(tone));
  if (family === 'old' || family === 'new') {
    for (let i = 0; i < h * 0.9; i++) {
      c.globalAlpha = between(0.05, 0.2);
      rect(0, rnd() * h, w, between(0.5, 1.8), rnd() < 0.6 ? '#1a1a1a' : '#a8a8a8');
    }
  } else if (family === 'daily') {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(0,0,0,0.2)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  c.globalAlpha = 1;
}
/** Dirt that has run down, over the lettering too. */
function weather(w, h) {
  for (let i = 0; i < 22; i++) {
    c.globalAlpha = rnd() * 0.16;
    rect(rnd() * w, 0, between(1, 4), h * between(0.2, 1), rnd() < 0.7 ? '#1c1c1c' : '#8a8a8a');
  }
  c.globalAlpha = 1;
}

/** Lettering of a set size that starts or ends at x. It is squeezed when there is no room, never made smaller. */
function run(text, face, px, x, y, room, { back = false, spacing = 0, carve = 0 } = {}) {
  c.font = face(px);
  c.letterSpacing = `${px * spacing}px`;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const m = c.measureText(text);
  const wide = m.width - px * spacing;
  const k = Math.min(1, room / wide);
  // On one line for every half: capitals and characters have their middle about a third of the size up.
  c.save();
  c.translate(back ? x - wide * k : x, y + px * 0.355);
  c.scale(k, 1);
  if (carve) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillText(text, carve, carve * 1.2); }
  c.fillStyle = '#ffffff';
  c.fillText(text, 0, 0);
  c.restore();
  c.letterSpacing = '0px';
  return wide * k;
}

/** Half of a board: a name or a trade, against the side where the other half joins. Returns how much of its width is used. */
function drawHalf(s, i, w, h) {
  const trade = s.room !== undefined;
  const hand = HAND[s.family];
  const [size, little] = hand.sizes.map((v) => v * h);
  const lang = data.languages[s.family];
  const smalls = trade ? s.small : s.small ? [s.small] : [];
  // The name ends at the seam and the trade starts there. In Malay it is the other way round.
  const back = trade === (s.family === 'melayu');
  const gap = (lang === 'zh' ? hand.spacing / 2 : 0.15) * size;
  const seam = back ? w - gap : gap;
  const outside = h * 0.32;
  bare(w, h, data.grey, s.family);
  const one = !smalls.length && (s.family === 'new' || s.family === 'melayu');
  const y = s.family === 'melayu' && !smalls.length ? h * 0.4 : h * (one || s.family === 'new' ? 0.44 : lang === 'ta' ? 0.36 : 0.39);
  const face = s.family === 'new' && !trade ? (px) => { const f = OWN[i % OWN.length]; const at = f.indexOf("'"); return `${f.slice(0, at)}${px}px ${f.slice(at)}`; } : (px) => font(lang, hand.big, px);
  // Loopy scripts need different heights to look the same size.
  const px = size * (lang === 'zh' ? 1 : lang === 'ta' ? 0.72 : s.family === 'new' ? (trade ? 0.86 : i % OWN.length === 2 ? 0.8 : 0.95) : 0.82);
  let used = run(s.big, face, px, seam, y, w - gap - outside, { back, spacing: hand.spacing, carve: hand.carve });
  if (smalls.length) {
    // A small word space, so that the two small halves read as one line.
    let x = back ? w - little * 0.16 : little * 0.16;
    const start = x;
    for (const [k, [l, text]] of smalls.entries()) {
      const room = w - outside - Math.abs(x - start) - 4;
      const wide = run(text, (q) => font(l, hand.small, q), little * (l === 'ta' ? 1 : l === 'zh' ? 1 : 0.98), x, h * (lang === 'ta' ? 0.85 : 0.8), room / (smalls.length - k), { back, spacing: l === 'zh' ? 0.08 : 0.05 });
      x += (back ? -1 : 1) * (wide + little * 0.7);
    }
    used = Math.max(used, Math.abs(x - start) - little * 0.7);
  } else if (s.family === 'melayu') {
    // A line under the name, level with the small words of the trade.
    const from = gap;
    rect(from, h * 0.79, used, 3, '#ffffff');
    oval(from + used / 2, h * 0.795, 6, 6, '#ffffff');
  }
  weather(w, h);
  return Math.min(1, (used + gap + outside) / w);
}

function drawUpright(s, w, h) {
  const hand = HAND[s.family];
  const lang = data.languages[s.family];
  bare(w, h, data.grey, s.family);
  const text = (s.upright ?? s.big).toUpperCase();
  frame(5, 5, w - 10, h - 10, 2.5, grey(0.75));
  if (lang === 'zh') {
    const n = text.length;
    const step = (h * 0.9) / Math.max(n, 3);
    const top = (h - step * n) / 2;
    [...text].forEach((ch, i) => words(ch, 'zh', hand.big, w / 2, top + step * (i + 0.5), w * 0.68, step * 0.82, '#ffffff', { carve: hand.carve }));
  } else {
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(Math.PI / 2);
    words(text, lang, hand.big, 0, 0, h * 0.82, w * (lang === 'ta' ? 0.56 : 0.44), '#ffffff', { spacing: 0.03 });
    c.restore();
  }
  weather(w, h);
}

const PRICE = (n) => n.toFixed(2);
function menu(w, h, title, rows, [paper, ink, head]) {
  rect(0, 0, w, h, paper);
  rect(0, 0, w, h * 0.19, head);
  words(title[1], title[0], 'enamel', w / 2, h * 0.095, w * 0.86, h * 0.115, '#f6ecd2');
  const step = (h * 0.78) / rows.length;
  rows.forEach(([a, b, price], i) => {
    const y = h * 0.21 + step * (i + 0.5);
    const put = (t, l, x, wide, tall) => {
      words(t, l, 'enamel', x, y, wide, tall * 0.62, ink, { left: true });
    };
    put(a[1], a[0], w * 0.05, w * 0.36, step * 0.8);
    if (b) put(b[1], b[0], w * 0.44, w * 0.34, step * 0.7);
    words(PRICE(price), 'en', 'enamel', w * 0.89, y, w * 0.13, step * 0.52, head);
    if (i) { c.globalAlpha = 0.25; rect(w * 0.04, y - step / 2, w * 0.92, 1, ink); c.globalAlpha = 1; }
  });
  frame(0, 0, w, h, 3, darker(head, 0.3));
}
const zh = (t) => ['zh', t];
const en = (t) => ['en', t];
const ms = (t) => ['ms', t];
const ta = (t) => ['ta', t];

/** Rows of round things in a crate. */
const heap = (w, h, back, colours, r, squash = 1) => {
  rect(0, 0, w, h, back);
  const n = Math.round((w * h) / (r * r) * 0.9);
  for (let i = 0; i < n; i++) {
    const [x, y, col, q] = [rnd() * w, rnd() * h, of(colours), r * between(0.8, 1.15)];
    oval(x + 1.5, y + 2, q, q * squash, darker(col, 0.55));
    oval(x, y, q, q * squash, col);
    oval(x - q * 0.25, y - q * 0.3 * squash, q * 0.45, q * 0.35 * squash, lighter(col, 0.35));
  }
};
const peranakan = (w, h, [ground, a, b, d]) => {
  const n = 2;
  const s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
    c.save();
    c.translate(s * (i + 0.5), (h / 2) * (j + 0.5));
    c.scale(s / 2, h / 4);
    rect(-1, -1, 2, 2, ground);
    for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); oval(0.98, 0.98, 0.42, 0.42, a); oval(0.98, 0.98, 0.24, 0.24, b); oval(0, 0.55, 0.2, 0.34, d); }
    for (let k = 0; k < 8; k++) oval(Math.cos(k * 0.785) * 0.3, Math.sin(k * 0.785) * 0.3, 0.24, 0.12, k % 2 ? a : b, k * 0.785);
    oval(0, 0, 0.12, 0.12, ground);
    frame(-1, -1, 2, 2, 0.035, darker(ground, 0.3));
    c.restore();
  }
};

const SMALL = {
  'menu-drinks': (w, h) => menu(w, h, zh('饮料 · DRINKS · MINUMAN'), [
    [en('Kopi'), zh('咖啡'), 1.4], [en('Kopi-O'), zh('咖啡乌'), 1.3], [en('Teh'), zh('奶茶'), 1.4], [en('Teh Halia'), zh('姜茶'), 1.8],
    [en('Barley Water'), zh('薏米水'), 1.6], [en('Lime Juice'), zh('酸柑水'), 1.8], [en('Kaya Toast'), zh('咖椰面包'), 2.2],
  ], ['#efe6cc', '#3a2418', '#7c2f28']),
  'menu-rice': (w, h) => menu(w, h, zh('今日供应 · TODAY'), [
    [zh('鸡饭'), en('Chicken Rice'), 4.5], [zh('叉烧饭'), en('Char Siew Rice'), 5], [zh('云吞面'), en('Wanton Noodles'), 5], [zh('鱼圆汤'), en('Fishball Soup'), 4.8],
    [zh('炒青菜'), en('Fried Greens'), 6], [zh('豆腐'), en('Beancurd'), 5],
  ], ['#ece4cf', '#5a1c16', '#1f5a3c']),
  'menu-prata': (w, h) => menu(w, h, ta('உணவு · FOOD'), [
    [ta('பரோட்டா'), en('Prata'), 1.5], [ta('முட்டை பரோட்டா'), en('Egg Prata'), 2.2], [ta('தோசை'), en('Dosai'), 3], [ta('மசாலா தோசை'), en('Masala Dosai'), 4],
    [ta('இட்லி'), en('Idli'), 3], [ta('தேநீர்'), en('Tea'), 1.5],
  ], ['#f1e3b8', '#4a1d14', '#a8322a']),
  'menu-padang': (w, h) => menu(w, h, ms('MAKANAN · FOOD'), [
    [ms('Nasi Lemak'), en('Coconut Rice'), 4.5], [ms('Rendang Daging'), en('Beef Rendang'), 6], [ms('Ayam Goreng'), en('Fried Chicken'), 4], [ms('Sayur Lodeh'), en('Vegetable Curry'), 3],
    [ms('Mee Rebus'), en('Noodles in Gravy'), 4.5], [ms('Teh Tarik'), en('Pulled Tea'), 1.8],
  ], ['#f3e9c9', '#26402f', '#23614f']),
  'menu-dessert': (w, h) => menu(w, h, zh('甜品 · DESSERTS'), [
    [zh('红豆冰'), en('Ice Kacang'), 3], [zh('煎蕊'), en('Chendol'), 3], [zh('绿豆汤'), en('Green Bean Soup'), 2], [zh('豆花'), en('Beancurd Pudding'), 2.2],
    [zh('芒果西米'), en('Mango Sago'), 4],
  ], ['#e6eef0', '#1d3a52', '#1f5a86']),
  'menu-cafe': (w, h) => menu(w, h, en('ALL DAY'), [
    [en('Flat White'), null, 6], [en('Iced Latte'), null, 6.5], [en('Lime Soda'), null, 5], [en('Laksa Pasta'), null, 18], [en('Pandan Cake'), null, 7.5],
  ], ['#26282a', '#e9e2d0', '#7a5a34']),
  open(w, h) {
    rect(0, 0, w, h, '#b5352b');
    frame(6, 6, w - 12, h - 12, 3, '#f3e6c4');
    words('OPEN', 'en', 'painted', w / 2, h * 0.27, w * 0.72, h * 0.22, '#f3e6c4');
    words('营业中', 'zh', 'enamel', w * 0.5, h * 0.5, w * 0.6, h * 0.14, '#f3e6c4', { spacing: 0.1 });
    words('BUKA', 'ms', 'enamel', w * 0.5, h * 0.67, w * 0.5, h * 0.1, '#f3e6c4', { spacing: 0.1 });
    words('திறந்துள்ளது', 'ta', 'enamel', w * 0.5, h * 0.84, w * 0.66, h * 0.13, '#f3e6c4');
  },
  welcome(w, h) {
    rect(0, 0, w, h, '#2b5b52');
    frame(6, 6, w - 12, h - 12, 3, '#ecd9a0');
    [['zh', '欢迎光临', 0.15], ['ms', 'SELAMAT DATANG', 0.1], ['ta', 'நல்வரவு', 0.15], ['en', 'WELCOME', 0.12]].forEach(([l, t, tall], i) =>
      words(t, l, 'enamel', w / 2, h * (0.2 + i * 0.205), w * 0.74, h * tall, '#ecd9a0', { spacing: l === 'zh' ? 0.12 : 0.03 }));
  },
  shutter(w, h) {
    for (let y = 0; y < h; y += h / 20) {
      const g = c.createLinearGradient(0, y, 0, y + h / 20);
      g.addColorStop(0, '#8d9293'); g.addColorStop(0.55, '#b9bcb8'); g.addColorStop(0.9, '#70767a'); g.addColorStop(1, '#4a4f52');
      c.fillStyle = g; c.fillRect(0, y, w, h / 20 + 1);
    }
    wear(w, h, 1.6);
  },
  'tiles-green': (w, h) => peranakan(w, h, ['#dfe3d0', '#3f7f62', '#c98a4a', '#8db59a']),
  'tiles-pink': (w, h) => peranakan(w, h, ['#ecdccb', '#b8505a', '#4c8a6c', '#e0a0a0']),
  'tiles-blue': (w, h) => peranakan(w, h, ['#dfe2e0', '#2f5f93', '#d0a040', '#86a9c8']),
  timber(w, h) { grain(w, h, '#7a5236'); for (let i = 1; i < 4; i++) rect((w / 4) * i, 0, 2, h, '#2e1c10'); },
  crate(w, h) { grain(w, h, '#b08a58'); for (let i = 0; i < 4; i++) rect(0, (h / 4) * i, w, 7, '#4a3520'); for (const x of [10, w - 14]) for (let i = 0; i < 4; i++) oval(x, (h / 4) * (i + 0.6), 3, 3, '#5a4a3a'); },
  fruit(w, h) { heap(w / 2, h, '#4a2a14', ['#d9822b', '#e0953a', '#cf7424'], 15); c.save(); c.translate(w / 2, 0); c.beginPath(); c.rect(0, 0, w / 2, h); c.clip(); heap(w / 2, h, '#4a4014', ['#d8b43c', '#c9a030', '#b9b04a'], 18, 0.7); c.restore(); rect(w / 2 - 4, 0, 8, h, '#8a6a44'); },
  greens(w, h) { rect(0, 0, w, h, '#1e2f16'); for (let i = 0; i < 520; i++) { const g = of(['#4f7a35', '#6b9444', '#3d632c', '#86a85c']); oval(rnd() * w, rnd() * h, between(5, 15), between(2, 6), mix(g, '#1e2f16', rnd() * 0.45), rnd() * 6); } for (let i = 0; i < 26; i++) line([[rnd() * w, rnd() * h], [rnd() * w * 0.2 + rnd() * w * 0.8, rnd() * h]].map(([x, y], k, a) => k ? [a[0][0] + 14, a[0][1] + 18] : [x, y]), 4, '#d6dcb8'); },
  spices(w, h) { const cols = ['#c8862a', '#a83a22', '#7a4a26', '#d3b04a', '#5f6a34', '#8c5a3a', '#c9b48a', '#3c2a20']; for (let i = 0; i < 8; i++) { const [x, y] = [(i % 4 + 0.5) * w / 4, (Math.floor(i / 4) + 0.5) * h / 2]; rect((i % 4) * w / 4, Math.floor(i / 4) * h / 2, w / 4, h / 2, '#4a3a2a'); oval(x, y, w * 0.118, h * 0.23, '#c4ab7e'); oval(x, y, w * 0.1, h * 0.2, cols[i]); for (let k = 0; k < 90; k++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()); oval(x + Math.cos(a) * r * w * 0.09, y + Math.sin(a) * r * h * 0.18, 1.6, 1.6, rnd() < 0.5 ? lighter(cols[i], 0.25) : darker(cols[i], 0.3)); } } },
  cloth(w, h) { const cols = ['#b23a48', '#2f6f7f', '#d9a441', '#6a4a86', '#3f7a4a', '#c8622d', '#2b4a78', '#c77a94']; const n = 8; for (let i = 0; i < n; i++) { const x = (i * w) / n; const col = cols[i]; const g = c.createLinearGradient(x, 0, x + w / n, 0); g.addColorStop(0, darker(col, 0.4)); g.addColorStop(0.4, lighter(col, 0.12)); g.addColorStop(1, darker(col, 0.25)); c.fillStyle = g; c.fillRect(x, 0, w / n, h); for (let y = 8; y < h; y += 15) { const p = lighter(col, 0.5); if (i % 3 === 0) oval(x + w / n / 2, y, 3.6, 3.6, p); else if (i % 3 === 1) rect(x + 3, y, w / n - 6, 2.5, p); else { oval(x + w / n * 0.3, y, 3.4, 1.8, p, 0.7); oval(x + w / n * 0.7, y + 7, 3.4, 1.8, p, -0.7); } } } },
  flowers(w, h) { rect(0, 0, w, h, '#3f5f30'); for (let i = 0; i < 260; i++) oval(rnd() * w, rnd() * h, between(6, 13), 3.5, of(['#587d42', '#6d924e', '#466b36']), rnd() * 6); for (let i = 0; i < 330; i++) { const [x, y] = [rnd() * w, rnd() * h]; const col = of(['#c9485a', '#e0b040', '#e6dcc8', '#a85a9a', '#d8783a', '#e39ab0']); for (let k = 0; k < 5; k++) oval(x + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 4.4, 3.4, mix(col, '#40202a', rnd() * 0.2), k * 1.257); oval(x, y, 2.3, 2.3, '#f0dc90'); } },
  books(w, h) { rect(0, 0, w, h, '#3a291c'); for (let r = 0; r < 3; r++) { let x = 2; const base = (r + 1) * h / 3 - 5; while (x < w - 4) { const t = between(5, 14); const tall = between(0.68, 0.94) * (h / 3 - 6); const col = of(['#8a2f2a', '#2f4f6f', '#c9a860', '#3f5f45', '#d8cbb0', '#5a3a5a', '#b5622f', '#27343c']); rect(x, base - tall, t, tall, col); rect(x, base - tall, 1.2, tall, darker(col, 0.4)); rect(x + 2, base - tall * 0.8, t - 4, 3, lighter(col, 0.5)); x += t + 0.6; } rect(0, base, w, 5, '#6b4a30'); } },
  baskets(w, h) { rect(0, 0, w, h, '#a87f48'); for (let y = 0; y < h; y += 9) for (let x = 0; x < w; x += 16) { const o = (y / 9) % 2 ? 8 : 0; round(x + o, y + 1, 14, 7, 3, of(['#c49a5c', '#b88c4e', '#d0a96c'])); rect(x + o + 13, y, 3, 9, '#6e4e28'); } wear(w, h, 1); },
  herbs: (w, h) => { for (let i = 0; i < 6; i++) { const [x, y, cw, ch] = [(i % 3) * w / 3, Math.floor(i / 3) * h / 2, w / 3, h / 2]; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, cw, ch); c.clip(); heap(cw, ch, '#3a2416', [['#b0522e', '#9c3f28'], ['#c9ad7c', '#b79a68'], ['#7a5a38', '#64482c'], ['#d9cfb0', '#c5b890'], ['#a83a2e', '#8c2c26'], ['#5a4a34', '#77603f']][i], between(6, 10), 0.6); frame(0, 0, cw, ch, 5, '#6b4428'); c.restore(); } },
  marble(w, h) { rect(0, 0, w, h, '#cfccc2'); for (let i = 0; i < 16; i++) { c.globalAlpha = 0.2; let [x, y] = [rnd() * w, rnd() * h]; const p = [[x, y]]; for (let k = 0; k < 6; k++) p.push([x += between(-40, 40), y += between(-30, 30)]); line(p, between(0.6, 2.4), '#6e6c68'); } c.globalAlpha = 1; },
  rattan(w, h) { rect(0, 0, w, h, '#c7a468'); for (let x = 0; x < w; x += 5) rect(x, 0, 1.6, h, '#8c6a38'); for (let y = 0; y < h; y += h / 7) rect(0, y, w, 3, '#6d4f2a'); for (let y = 0; y < h; y += 12) { c.globalAlpha = 0.18; rect(0, y, w, 5, '#fbe6b4'); c.globalAlpha = 1; } },
  offers(w, h) { rect(0, 0, w, h, '#d8cfb6'); const cards = [['zh', '特价'], ['en', 'OFFER'], ['ms', 'MURAH'], ['ta', 'சலுகை'], ['en', '2 FOR $5'], ['zh', '新鲜']]; cards.forEach(([l, t], i) => { const [x, y] = [(i % 3) * w / 3 + 5, Math.floor(i / 3) * h / 2 + 5]; rect(x, y, w / 3 - 10, h / 2 - 10, i % 2 ? '#e0c23c' : '#b5352b'); words(t, l, 'enamel', x + w / 6 - 5, y + h / 4 - 5, w / 3 - 26, h * 0.17, i % 2 ? '#7a1f18' : '#f3e6c4'); }); },
  vent(w, h) { rect(0, 0, w, h, '#2a211a'); for (let y = 3; y < h; y += 12) { rect(0, y, w, 6, '#8a6a4a'); rect(0, y, w, 1.6, '#b0906a'); } frame(0, 0, w, h, 6, '#6b4a30'); },
  tins(w, h) { rect(0, 0, w, h, '#4a4038'); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const [x, y, q] = [i * w / 9 + 2, r * h / 4 + 6, w / 9 - 4]; const col = of(['#b23a2e', '#d2a83a', '#2f6a55', '#d8d0b8', '#2f4f7a', '#c86a34']); const g = c.createLinearGradient(x, 0, x + q, 0); g.addColorStop(0, darker(col, 0.45)); g.addColorStop(0.35, lighter(col, 0.2)); g.addColorStop(1, darker(col, 0.45)); c.fillStyle = g; c.fillRect(x, y, q, h / 4 - 10); rect(x, y, q, 3, '#aaa9a2'); round(x + 3, y + 12, q - 6, 16, 3, lighter(col, 0.65)); rect(x + 6, y + 18, q - 12, 3, darker(col, 0.3)); } },
  chilli(w, h) { rect(0, 0, w, h, '#3a0f0a'); for (let i = 0; i < 420; i++) { const [x, y, a] = [rnd() * w, rnd() * h, rnd() * 6.3]; line([[x, y], [x + Math.cos(a) * 9, y + Math.sin(a) * 9], [x + Math.cos(a + 0.4) * 17, y + Math.sin(a + 0.4) * 17]], 4, of(['#b3261c', '#c93a24', '#8e1c18', '#d0552e'])); } },
  'price-list': (w, h) => menu(w, h, en('HAIRCUT · 理发 · GUNTING RAMBUT'), [[en('Haircut'), zh('剪发'), 12], [en('Children'), zh('儿童'), 8], [en('Shave'), zh('剃须'), 6], [en('Wash'), zh('洗头'), 7]], ['#e9e4d6', '#28323c', '#8f2f2a']),
  notice(w, h) { rect(0, 0, w, h, '#dfe5e0'); rect(0, 0, w, h * 0.16, '#1f6f5c'); words('CLINIC HOURS', 'en', 'enamel', w / 2, h * 0.08, w * 0.7, h * 0.08, '#eef0e6'); [['en', 'Mon – Fri  8.30 – 12.30'], ['zh', '星期一至五'], ['ms', 'Isnin – Jumaat'], ['ta', 'திங்கள் – வெள்ளி']].forEach(([l, t], i) => words(t, l, 'enamel', w / 2, h * (0.29 + i * 0.185), w * 0.74, h * 0.1, '#22443c')); },
  kueh(w, h) { rect(0, 0, w, h, '#6d8a4a'); const cols = [['#c8485a', '#ecd9c0'], ['#3f8a55', '#e9e2c8'], ['#d9a441', '#c88a2a'], ['#4a68a8', '#e6e2d2'], ['#8a5a34', '#c49a64'], ['#e2dcc8', '#c9484a']]; for (let i = 0; i < 24; i++) { const [a, b] = cols[(i + Math.floor(i / 6) * 2) % 6]; const [x, y] = [(i % 6 + 0.5) * w / 6, (Math.floor(i / 6) + 0.5) * h / 4]; round(x - 17, y - 20, 34, 40, 5, darker(a, 0.5)); round(x - 16, y - 21, 32, 37, 5, a); round(x - 16, y - 6, 32, 12, 2, b); } },
  fan(w, h) { const m = Math.min(w, h) / 2; c.translate(w / 2, h / 2); c.scale(w / 2 / m, h / 2 / m); rect(-m, -m, m * 2, m * 2, '#25292b'); for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * 2.094); oval(m * 0.42, m * 0.1, m * 0.42, m * 0.24, '#7f9aa0', 0.3); c.restore(); } for (let i = 0; i < 36; i++) line([[0, 0], [Math.cos(i * 0.1745) * m, Math.sin(i * 0.1745) * m]], 1.1, '#aab0ae'); c.strokeStyle = '#b9bdba'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, m * 0.94, 0, 7); c.stroke(); oval(0, 0, m * 0.17, m * 0.17, '#c9ccc6'); },
};

// ---- Rooms. Units are metres: 4 across, 3 up, with y upwards from the floor. ----

function room(w, h, draw) {
  c.save();
  c.translate(0, h);
  c.scale(w / 4, -h / 3);
  draw();
  c.restore();
}
/** Lettering in a room, where y runs upwards. */
function label(text, lang, x, y, w, h, colour, style = 'enamel') {
  c.save();
  c.translate(x, y);
  c.scale(0.01, -0.01);
  words(text, lang, style, 0, 0, w * 100, h * 100, colour);
  c.restore();
}
const shade = (from, to, alpha) => { const g = c.createLinearGradient(0, from, 0, to); g.addColorStop(0, `rgba(12,8,5,${alpha})`); g.addColorStop(1, 'rgba(12,8,5,0)'); c.fillStyle = g; c.fillRect(0, Math.min(from, to), 4, Math.abs(to - from)); };
const tiledWall = (low, high, colour, grout, size = 0.15) => { rect(0, low, 4, high - low, colour); for (let x = 0; x <= 4; x += size) rect(x, low, 0.012, high - low, grout); for (let y = low; y <= high; y += size) rect(0, y, 4, 0.012, grout); };
/** Shelves packed with goods. */
function shelves(x, y, w, h, rows, wood, colours, { tall = 0.8, thin = 0.05, thick = 0.14 } = {}) {
  rect(x, y, w, h, darker(wood, 0.6));
  const step = h / rows;
  for (let r = 0; r < rows; r++) {
    let u = x + 0.03;
    while (u < x + w - 0.05) {
      const t = between(thin, thick);
      const k = step * between(tall * 0.7, tall);
      const col = of(colours);
      rect(u, y + r * step + 0.04, t, k, col);
      rect(u, y + r * step + 0.04 + k * 0.4, t, k * 0.25, lighter(col, 0.45));
      rect(u, y + r * step + 0.04, 0.012, k, darker(col, 0.5));
      u += t + 0.008;
    }
    rect(x, y + r * step, w, 0.04, wood);
  }
  frame(x, y, w, h, 0.05, wood);
}
const PACKETS = ['#b23a2e', '#d2a83a', '#2f6a55', '#d8d0b8', '#2f4f7a', '#c86a34', '#7a4a86', '#dfd6c0', '#3a8a8a'];
const stall = (x, w, [lang, text], colour, ink) => {
  rect(x, 0, w, 1, '#c5c4bc'); rect(x, 0.95, w, 0.07, '#8f9290');
  rect(x + 0.05, 1.02, w - 0.1, 0.85, '#3a352e');
  for (let i = 0; i < 5; i++) { const u = x + 0.15 + (i * (w - 0.3)) / 4; oval(u, 1.55, 0.05, 0.16, of(['#a8562a', '#c07a3a', '#8a3a20'])); rect(u - 0.006, 1.7, 0.012, 0.15, '#999'); }
  rect(x + 0.05, 1.02, w - 0.1, 0.2, '#7d8486');
  rect(x, 1.95, w, 0.55, colour); frame(x, 1.95, w, 0.55, 0.03, darker(colour, 0.4));
  label(text, lang, x + w / 2, 2.22, w * 0.8, 0.27, ink, 'lightbox');
};
const person = (x, y, k, shirt, skin, { apron = null, hair = '#1f1a17' } = {}) => {
  c.save(); c.translate(x, y); c.scale(k, k);
  round(-0.11, 0, 0.1, 0.8, 0.03, '#3a4048'); round(0.01, 0, 0.1, 0.8, 0.03, '#343a42');
  round(-0.21, 0.72, 0.42, 0.66, 0.12, shirt);
  round(-0.29, 0.78, 0.1, 0.56, 0.05, darker(shirt, 0.12)); round(0.19, 0.78, 0.1, 0.56, 0.05, darker(shirt, 0.12));
  oval(-0.24, 0.76, 0.05, 0.06, skin); oval(0.24, 0.76, 0.05, 0.06, skin);
  if (apron) round(-0.16, 0.6, 0.32, 0.62, 0.05, apron);
  rect(-0.05, 1.34, 0.1, 0.1, darker(skin, 0.2)); oval(0, 1.55, 0.105, 0.14, skin);
  c.fillStyle = hair; c.beginPath(); c.ellipse(0, 1.6, 0.118, 0.115, 0, -0.15, Math.PI + 0.15); c.fill();
  c.restore();
};
const table = (x, top, cloth) => { rect(x - 0.03, 0, 0.06, 0.7, '#55483c'); oval(x, 0.04, 0.2, 0.05, '#40362c'); round(x - 0.42, 0.7, 0.84, 0.06, 0.02, top); if (cloth) { rect(x - 0.12, 0.76, 0.09, 0.09, '#d8d2c0'); rect(x + 0.08, 0.76, 0.07, 0.13, '#a8432e'); } };
const stool = (x, colour) => { poly([[x - 0.15, 0], [x - 0.11, 0], [x - 0.07, 0.43], [x - 0.12, 0.43]], darker(colour, 0.3)); poly([[x + 0.15, 0], [x + 0.11, 0], [x + 0.07, 0.43], [x + 0.12, 0.43]], darker(colour, 0.3)); round(x - 0.16, 0.42, 0.32, 0.06, 0.02, colour); };
const chair = (x, colour, way) => { for (const d of [-0.18, 0.15]) rect(x + d, 0, 0.035, 0.45, darker(colour, 0.35)); round(x - 0.2, 0.43, 0.4, 0.05, 0.02, colour); rect(x + way * 0.19 - 0.02, 0.45, 0.04, 0.45, darker(colour, 0.2)); round(x + way * 0.19 - 0.04, 0.66, 0.08, 0.26, 0.03, colour); };
const counter = (x, w, h, colour, top) => { rect(x, 0, w, h, colour); for (let i = 1; i < 4; i++) rect(x + (w * i) / 4, 0.08, 0.015, h - 0.16, darker(colour, 0.4)); rect(x - 0.05, h, w + 0.1, 0.06, top); };
const plant = (x, h) => { poly([[x - 0.13, 0.32], [x + 0.13, 0.32], [x + 0.1, 0], [x - 0.1, 0]], '#8a5238'); for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 2.4; oval(x + Math.sin(a) * h * 0.24, 0.34 + Math.cos(a) * h * 0.4, 0.035, h * 0.3, of(['#3f6b35', '#4f7f40', '#2f5429']), -a); } };
const glasscase = (x, w, fill) => { rect(x, 0, w, 0.45, '#5a3526'); rect(x, 0.45, w, 0.55, '#6f7f80'); for (let r = 0; r < 2; r++) for (let u = x + 0.08; u < x + w - 0.05; u += 0.13) oval(u, 0.55 + r * 0.24, 0.045, 0.045, of(fill)); rect(x, 0.72, w, 0.015, '#c5cfcd'); frame(x, 0.45, w, 0.55, 0.025, '#a88a4c'); rect(x, 1, w, 0.035, '#b99a58'); };
const lampAt = (x, y, colour) => { rect(x - 0.006, y, 0.012, 3 - y, '#1c1a18'); poly([[x - 0.17, y - 0.12], [x + 0.17, y - 0.12], [x + 0.05, y + 0.05], [x - 0.05, y + 0.05]], colour); oval(x, y - 0.13, 0.09, 0.04, '#fff2c0'); };
const door = (x) => { rect(x, 0, 0.85, 2.1, '#4a3a2e'); rect(x + 0.06, 0.05, 0.73, 1.98, '#6b523c'); oval(x + 0.7, 1, 0.03, 0.03, '#c0a860'); };
const clock = (x, y) => { oval(x, y, 0.17, 0.17, '#2a2622'); oval(x, y, 0.145, 0.145, '#ece6d6'); line([[x, y], [x + 0.05, y + 0.07]], 0.018, '#222'); line([[x, y], [x - 0.02, y - 0.11]], 0.012, '#222'); };

/** A tear-off calendar with a big red day, as shops give away at New Year. */
const calendar = (x, y) => { rect(x, y, 0.42, 0.66, '#efe8d6'); rect(x, y + 0.42, 0.42, 0.24, '#b5352b'); label('大吉', 'zh', x + 0.21, y + 0.54, 0.28, 0.13, '#f0cf6e', 'lacquer'); label('23', 'en', x + 0.21, y + 0.24, 0.24, 0.2, '#b5352b', 'lightbox'); rect(x + 0.04, y + 0.05, 0.34, 0.03, '#8a8478'); };
/** An old advertisement for a drink that doesn't exist. */
const poster = (x, y) => { rect(x, y, 0.6, 0.85, '#d9a441'); rect(x, y, 0.6, 0.24, '#23614f'); oval(x + 0.3, y + 0.53, 0.22, 0.22, '#f3e2b0'); round(x + 0.24, y + 0.3, 0.12, 0.3, 0.03, '#a8432e'); rect(x + 0.27, y + 0.6, 0.06, 0.12, '#a8432e'); label('KANCIL', 'en', x + 0.3, y + 0.15, 0.46, 0.1, '#f3e2b0', 'painted'); label('LIME BARLEY', 'en', x + 0.3, y + 0.05, 0.46, 0.05, '#f3e2b0'); frame(x, y, 0.6, 0.85, 0.025, '#4a3a2a'); };
const mirror = (x, y, w, h) => { rect(x, y, w, h, '#7a4a2c'); const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#7f9294'); g.addColorStop(0.5, '#b9c6c4'); g.addColorStop(1, '#87999b'); c.fillStyle = g; c.fillRect(x + 0.05, y + 0.05, w - 0.1, h - 0.1); label('生意兴隆', 'zh', x + w / 2, y + h - 0.14, w * 0.6, 0.1, '#a8322a', 'lacquer'); };
/** Photos of the dishes, stuck up in a row with their prices. */
const photos = (x, y, n) => { for (let i = 0; i < n; i++) { const u = x + i * 0.36; const v = y + (i % 2) * 0.03; rect(u, v, 0.32, 0.4, '#efe6cc'); rect(u + 0.02, v + 0.11, 0.28, 0.27, of(['#3f5f45', '#5a3a28', '#2f4f6f'])); oval(u + 0.16, v + 0.24, 0.115, 0.1, '#e9e4d6'); oval(u + 0.16, v + 0.24, 0.085, 0.07, of(['#b5522e', '#d0a040', '#7f9a4a', '#c8702c'])); rect(u + 0.08, v + 0.04, 0.16, 0.035, '#a8322a'); } };

const BACK = {
  kopitiam() { rect(0, 0, 4, 3, '#d9d2b8'); tiledWall(0, 1.3, '#cfdccf', '#9fb0a0'); stall(0.1, 1.2, en('NOODLES'), '#a8322a', '#f6e6c0'); stall(1.4, 1.2, en('RICE'), '#e2d9bd', '#1f5a3c'); stall(2.7, 1.2, en('DRINKS'), '#2c4a6b', '#f1ead6'); clock(1.35, 2.72); },
  eatery() { rect(0, 0, 4, 3, '#dccba6'); tiledWall(0, 1.1, '#b9543f', '#8a3a2c', 0.2); door(3); photos(0.25, 1.75, 4); mirror(1.85, 1.35, 0.95, 0.95); calendar(0.45, 1.05); rect(0.3, 0.9, 2.4, 0.06, '#6b4028'); clock(3.42, 2.5); },
  bakery() { rect(0, 0, 4, 3, '#e3cfa2'); shelves(0.15, 0.9, 2.9, 1.5, 3, '#a87c4a', ['#c98a42', '#b5732e', '#d9a860', '#e2c288', '#9c5a28'], { tall: 0.45, thin: 0.14, thick: 0.28 }); rect(0.15, 0, 2.9, 0.88, '#8a5f38'); door(3.1); label('BAKED TODAY', 'en', 1.6, 2.68, 1.7, 0.2, '#6b3a22'); },
  medicine() { rect(0, 0, 4, 3, '#4a2a1c'); for (let r = 0; r < 9; r++) for (let i = 0; i < 16; i++) { rect(0.06 + i * 0.243, 0.08 + r * 0.19, 0.225, 0.17, of(['#7a4a2c', '#84522f', '#6f4227'])); rect(0.1 + i * 0.243, 0.16 + r * 0.19, 0.09, 0.06, '#dccba0'); oval(0.23 + i * 0.243, 0.17 + r * 0.19, 0.018, 0.018, '#d0a850'); } for (let i = 0; i < 17; i++) { const x = 0.15 + i * 0.23; round(x, 1.87, 0.17, 0.33, 0.04, of(['#c7d0c4', '#d9cfae', '#a86a3a', '#8fa08c'])); rect(x, 2.12, 0.17, 0.05, '#8a2f26'); } rect(0, 1.82, 4, 0.05, '#8a5a36'); rect(1, 2.36, 2, 0.5, '#1c1512'); frame(1, 2.36, 2, 0.5, 0.04, '#c89a48'); label('百草回春', 'zh', 2, 2.61, 1.6, 0.3, '#e2bd62', 'lacquer'); },
  provisions() { rect(0, 0, 4, 3, '#cfcbbb'); shelves(0.05, 0, 1.9, 2.5, 7, '#9a9c96', PACKETS); shelves(2.05, 0, 1.9, 2.5, 6, '#9a9c96', PACKETS); },
  cloth() { rect(0, 0, 4, 3, '#e0d4b8'); shelves(0.1, 0.1, 3.8, 2.4, 6, '#8a6440', ['#b23a48', '#2f6f7f', '#d9a441', '#6a4a86', '#3f7a4a', '#c8622d', '#2b4a78', '#c77a94', '#e2d6bc', '#24414a'], { tall: 0.72, thin: 0.16, thick: 0.3 }); },
  books() { rect(0, 0, 4, 3, '#cbbb98'); shelves(0.05, 0, 1.9, 2.7, 8, '#6f4a2e', ['#8a2f2a', '#2f4f6f', '#c9a860', '#3f5f45', '#d8cbb0', '#5a3a5a', '#b5622f', '#27343c'], { thin: 0.03, thick: 0.08 }); shelves(2.05, 0, 1.9, 2.7, 8, '#6f4a2e', ['#8a2f2a', '#2f4f6f', '#c9a860', '#3f5f45', '#d8cbb0', '#5a3a5a', '#b5622f', '#27343c'], { thin: 0.03, thick: 0.08 }); },
  tools() { rect(0, 0, 4, 3, '#b9b29e'); shelves(0.05, 0, 3.9, 1.3, 4, '#7f8584', ['#c23a2a', '#d9b23a', '#2f5f8a', '#8f9492', '#4f6a4a', '#d8d2c0', '#c8702c']); rect(0.05, 1.4, 3.9, 1.3, '#8a7a5c'); for (let i = 0; i < 26; i++) { const x = 0.2 + i * 0.145; const l = between(0.3, 0.9); const col = of(['#9aa0a0', '#a8322a', '#d0a23a', '#5a4a3a', '#35506a']); rect(x, 2.58 - l, between(0.02, 0.05), l, col); if (rnd() < 0.5) oval(x + 0.02, 2.58 - l, 0.05, 0.05, darker(col, 0.2)); } },
  salon() { rect(0, 0, 4, 3, '#d5dcd6'); tiledWall(0, 0.9, '#b9ccc8', '#8fa6a2'); for (const x of [0.3, 1.55, 2.8]) { rect(x - 0.03, 1, 0.96, 1.3, '#8a6a48'); const g = c.createLinearGradient(x, 1, x + 0.9, 2.3); g.addColorStop(0, '#8fa3a6'); g.addColorStop(0.5, '#c5d2d0'); g.addColorStop(1, '#93a6aa'); c.fillStyle = g; c.fillRect(x + 0.02, 1.05, 0.86, 1.2); rect(x - 0.05, 0.86, 1, 0.07, '#e2dfd4'); for (let k = 0; k < 6; k++) rect(x + 0.08 + k * 0.12, 0.93, 0.05, between(0.1, 0.22), of(PACKETS)); rect(x + 0.1, 2.38, 0.7, 0.06, '#fff8dc'); } },
  jewels() { rect(0, 0, 4, 3, '#7a2430'); for (let i = 0; i < 4; i++) { const x = 0.12 + i * 0.97; rect(x, 0.95, 0.85, 1.35, '#e3c98c'); rect(x + 0.05, 1, 0.75, 1.25, '#4a1620'); for (let r = 0; r < 3; r++) { rect(x + 0.05, 1.02 + r * 0.42, 0.75, 0.02, '#d9b860'); for (let k = 0; k < 4; k++) { c.strokeStyle = '#e6bf52'; c.lineWidth = 0.022; c.beginPath(); c.ellipse(x + 0.15 + k * 0.18, 1.26 + r * 0.42, 0.055, 0.1, 0, Math.PI * 0.9, Math.PI * 2.1); c.stroke(); oval(x + 0.15 + k * 0.18, 1.14 + r * 0.42, 0.025, 0.025, '#fbe6a0'); } } } rect(0, 0, 4, 0.9, '#5a3020'); rect(0, 2.42, 4, 0.04, '#e0bd68'); },
  cafe() { rect(0, 0, 4, 3, '#4a4d49'); tiledWall(0.9, 1.9, '#d6d2c6', '#a5a196', 0.12); rect(0, 0, 4, 0.9, '#6f5138'); rect(0.2, 1.95, 2.5, 0.8, '#1f2221'); for (let i = 0; i < 5; i++) { rect(0.35, 2.58 - i * 0.13, between(0.5, 0.95), 0.045, '#d8d2c0'); rect(1.6, 2.58 - i * 0.13, between(0.4, 0.8), 0.045, '#d8d2c0'); } rect(2.9, 1.5, 1, 0.05, '#8a6440'); rect(2.9, 2.05, 1, 0.05, '#8a6440'); for (let i = 0; i < 7; i++) { oval(3 + i * 0.13, 1.62, 0.05, 0.07, of(['#e2dccb', '#9ab0a8', '#c67a4a'])); rect(2.97 + i * 0.13, 2.1, 0.07, 0.2, of(['#5a3a28', '#c9b48a', '#33433c'])); } },
  bar() { rect(0, 0, 4, 3, '#3a2a20'); rect(0, 0, 4, 1, '#5a3a26'); for (let r = 0; r < 3; r++) { rect(0.2, 1.12 + r * 0.5, 3.6, 0.04, '#9a6a3c'); const g = c.createLinearGradient(0, 1.16 + r * 0.5, 0, 1.6 + r * 0.5); g.addColorStop(0, 'rgba(240,170,80,0.65)'); g.addColorStop(1, 'rgba(240,170,80,0.08)'); c.fillStyle = g; c.fillRect(0.2, 1.16 + r * 0.5, 3.6, 0.44); for (let x = 0.27; x < 3.72; x += 0.115) { const col = of(['#3f5f3a', '#7a4a20', '#c9c2a8', '#5a2a24', '#a8762c', '#2f4a4a']); const t = between(0.2, 0.27); round(x, 1.16 + r * 0.5, 0.075, t, 0.015, col); rect(x + 0.026, 1.16 + r * 0.5 + t, 0.024, 0.09, col); rect(x + 0.012, 1.22 + r * 0.5, 0.05, 0.07, '#e6dcc0'); } } },
  gallery() { rect(0, 0, 4, 3, '#dad7ce'); const art = (x, y, w, h, draw) => { rect(x - 0.05, y - 0.05, w + 0.1, h + 0.1, '#2a2826'); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); draw(x, y, w, h); c.restore(); }; art(0.35, 1.05, 0.9, 1.2, (x, y, w, h) => { rect(x, y, w, h, '#d9a441'); oval(x + 0.45, y + 0.7, 0.3, 0.3, '#b23a2e'); rect(x, y, w, 0.35, '#2f5f6f'); }); art(1.65, 1.2, 1.2, 0.9, (x, y, w, h) => { rect(x, y, w, h, '#a9c4c4'); for (let i = 0; i < 5; i++) { const v = x + 0.05 + i * 0.23; const t = between(0.35, 0.6); rect(v, y, 0.21, t, of(['#c65f3f', '#e2b85c', '#5f8a78', '#d98a9a'])); poly([[v - 0.02, y + t], [v + 0.23, y + t], [v + 0.105, y + t + 0.13]], '#8a4a34'); } }); art(3.2, 1.1, 0.55, 1.1, (x, y, w, h) => { rect(x, y, w, h, '#24414a'); for (let i = 0; i < 9; i++) line([[x + 0.27, y], [x + 0.27 + (i - 4) * 0.08, y + 1]], 0.03, '#86b08a'); }); },
  flowers() { rect(0, 0, 4, 3, '#b9c4ae'); for (let r = 0; r < 3; r++) { const y = 0.1 + r * 0.72; for (let i = 0; i < 9; i++) { const x = 0.25 + i * 0.44; const col = of(['#c9485a', '#e0b040', '#ece2ce', '#a85a9a', '#d8783a', '#e39ab0']); poly([[x - 0.12, y + 0.3], [x + 0.12, y + 0.3], [x + 0.09, y], [x - 0.09, y]], of(['#8f9694', '#4f6a72', '#c8c4b4'])); for (let k = 0; k < 9; k++) oval(x + between(-0.17, 0.17), y + between(0.32, 0.5), 0.06, 0.03, '#466b38', rnd() * 3); for (let k = 0; k < 10; k++) oval(x + between(-0.17, 0.17), y + between(0.4, 0.62), 0.045, 0.04, mix(col, '#5a2030', rnd() * 0.25)); } rect(0, y - 0.05, 4, 0.05, '#7a5a3a'); } },
};

/** Lifts, seen face on: brushed steel doors in a stone surround. */
const lifts = (list, surround) => { for (const x of list) { rect(x - 0.08, 0, 1.06, 2.42, surround); rect(x, 0, 0.9, 2.3, '#8f9391'); rect(x + 0.02, 0, 0.42, 2.28, '#b3b5af'); rect(x + 0.46, 0, 0.42, 2.28, '#aaada8'); rect(x + 0.1, 0, 0.07, 2.28, '#cbccc5'); rect(x + 0.6, 0, 0.09, 2.28, '#c2c4bd'); rect(x + 0.44, 0, 0.02, 2.3, '#3a3c3b'); rect(x + 0.33, 2.5, 0.24, 0.1, '#1f2221'); poly([[x + 0.4, 2.52], [x + 0.5, 2.52], [x + 0.45, 2.58]], '#e8a33a'); } };
BACK.lobby = () => { rect(0, 0, 4, 3, '#cfc6b4'); for (let i = 0; i < 5; i++) for (let r = 0; r < 3; r++) rect(i * 0.8 + 0.006, r + 0.006, 0.788, 0.988, mix('#cbc1ad', of(['#b9ad96', '#ded6c6']), rnd() * 0.5)); for (let i = 0; i < 26; i++) { c.globalAlpha = 0.25; const x = rnd() * 4; const y = rnd() * 3; line([[x, y], [x + between(-0.3, 0.3), y + between(0.1, 0.5)]], 0.008, '#8f836c'); } c.globalAlpha = 1; lifts([0.25, 1.35], '#5d5a54'); rect(2.55, 0.9, 1.25, 1.55, '#4d3a2a'); for (let i = 0; i < 12; i++) rect(2.57 + i * 0.103, 0.92, 0.085, 1.51, of(['#7a5a3c', '#83613f', '#6f5136'])); rect(2.55, 2.5, 1.25, 0.03, '#ffe9b8'); };
BACK.lounge = () => { rect(0, 0, 4, 3, '#6b4c34'); for (let i = 0; i < 32; i++) rect(i * 0.125 + 0.008, 0, 0.106, 3, of(['#7d5a3c', '#866142', '#745236'])); rect(0, 2.62, 4, 0.05, '#ffdf9e'); rect(0.35, 0.85, 1.5, 1.4, '#24282a'); c.save(); c.beginPath(); c.rect(0.4, 0.9, 1.4, 1.3); c.clip(); rect(0.4, 0.9, 1.4, 1.3, '#d8cdb4'); for (let i = 0; i < 9; i++) oval(0.4 + rnd() * 1.4, 0.9 + rnd() * 1.1, between(0.1, 0.4), between(0.06, 0.22), of(['#3f6f6a', '#c68a3e', '#274a54', '#b4563c'])); c.restore(); lifts([2.35], '#3a2c20'); rect(3.45, 0.8, 0.45, 1.5, '#3f6b45'); for (let i = 0; i < 70; i++) oval(3.45 + rnd() * 0.45, 0.8 + rnd() * 1.5, 0.05, 0.03, of(['#4f7f40', '#2f5429', '#6b9a4f']), rnd() * 3); };

const SKIN = ['#c08a62', '#a86f4a', '#d2a078', '#7a4a30'];
const FURNITURE = {
  kopitiam() { table(0.95, '#d2cfc4', true); stool(0.35, '#b5402e'); stool(1.55, '#b5402e'); table(3.05, '#d2cfc4', true); stool(2.45, '#2f6f8f'); stool(3.65, '#2f6f8f'); lampAt(2, 2.5, '#d6d6cc'); },
  eatery() { table(0.9, '#7a4a30', true); chair(0.3, '#8a5a3a', -1); chair(1.5, '#8a5a3a', 1); table(3, '#7a4a30', true); chair(2.4, '#8a5a3a', -1); chair(3.6, '#8a5a3a', 1); },
  bakery() { glasscase(0.2, 2.2, ['#c98a42', '#d9a860', '#c8485a', '#5f8a55', '#ecd9c0']); },
  medicine() { counter(0.2, 2.5, 0.95, '#6b3a24', '#8a5a36'); for (let i = 0; i < 6; i++) round(0.4 + i * 0.3, 1.01, 0.17, 0.27, 0.03, of(['#c7d0c4', '#d9cfae', '#a86a3a'])); },
  provisions() { shelves(0.2, 0, 1.3, 1.45, 4, '#8f9290', PACKETS); shelves(2.5, 0, 1.3, 1.45, 4, '#8f9290', PACKETS); },
  cloth() { counter(1.9, 1.9, 0.9, '#7a5236', '#a8794c'); for (let i = 0; i < 5; i++) round(2 + i * 0.35, 0.96, 0.32, 0.12 + (i % 2) * 0.08, 0.04, of(['#b23a48', '#2f6f7f', '#d9a441', '#6a4a86'])); rect(0.62, 0, 0.04, 0.9, '#3a3028'); oval(0.64, 0.03, 0.2, 0.04, '#3a3028'); round(0.4, 0.85, 0.48, 0.75, 0.16, '#2f5f6f'); poly([[0.42, 0.95], [0.86, 0.95], [1, 0.4], [0.28, 0.4]], '#2f5f6f'); rect(0.6, 1.58, 0.08, 0.12, '#c9a878'); },
  books() { rect(0.3, 0, 1.6, 0.75, '#6b4a30'); for (let i = 0; i < 8; i++) for (let k = 0; k < 2 + (i % 3); k++) rect(0.38 + i * 0.185, 0.76 + k * 0.045, 0.16, 0.04, of(['#8a2f2a', '#2f4f6f', '#c9a860', '#3f5f45', '#d8cbb0'])); plant(3.6, 0.9); },
  tools() { counter(2.2, 1.6, 0.95, '#6f7472', '#b0aea2'); for (let i = 0; i < 4; i++) { poly([[0.25 + i * 0.3, 0], [0.47 + i * 0.3, 0], [0.5 + i * 0.3, 0.3], [0.22 + i * 0.3, 0.3]], of(['#c23a2a', '#2f5f8a', '#4f8a5a', '#d9b23a'])); } },
  salon() { for (const x of [0.75, 2.45]) { rect(x - 0.04, 0, 0.08, 0.4, '#8f9492'); oval(x, 0.03, 0.24, 0.04, '#7a7f7e'); round(x - 0.3, 0.4, 0.6, 0.16, 0.05, '#7a2a26'); round(x - 0.26, 0.5, 0.52, 0.7, 0.08, '#8f332c'); round(x - 0.36, 0.62, 0.1, 0.07, 0.02, '#b0b4b2'); round(x + 0.26, 0.62, 0.1, 0.07, 0.02, '#b0b4b2'); } },
  jewels() { glasscase(0.2, 1.6, ['#e6bf52', '#fbe6a0', '#d9dcdc']); glasscase(2.3, 1.5, ['#e6bf52', '#fbe6a0', '#c9484a']); },
  cafe() { counter(0.2, 1.7, 1.05, '#a08460', '#d6d0c0'); round(0.45, 1.11, 0.65, 0.4, 0.05, '#9da3a2'); rect(0.52, 1.2, 0.5, 0.08, '#3a3d3c'); table(3.1, '#8a6440', true); chair(2.55, '#3a3d3c', -1); chair(3.65, '#3a3d3c', 1); lampAt(3.1, 2.1, '#c98a2b'); lampAt(0.8, 2.3, '#c98a2b'); },
  bar() { counter(0.3, 2.3, 1.1, '#4a2f1e', '#a8743c'); for (let i = 0; i < 4; i++) { const x = 0.6 + i * 0.55; rect(x - 0.02, 0, 0.04, 0.72, '#1f1c1a'); round(x - 0.16, 0.72, 0.32, 0.07, 0.03, '#8a4a2a'); } for (const x of [0.9, 2, 3.3]) lampAt(x, 2.2, '#b5762c'); },
  gallery() { rect(1, 0, 0.5, 0.95, '#d8d5cb'); poly([[1.05, 0.95], [1.45, 0.95], [1.35, 1.5], [1.2, 1.25], [1.1, 1.6]], '#3c7a80'); rect(3.2, 0.4, 0.7, 0.07, '#8a6440'); rect(3.25, 0, 0.05, 0.4, '#5a4030'); rect(3.8, 0, 0.05, 0.4, '#5a4030'); },
  flowers() { for (const x of [0.4, 0.95, 3, 3.55]) { poly([[x - 0.17, 0.42], [x + 0.17, 0.42], [x + 0.13, 0], [x - 0.13, 0]], of(['#8f9694', '#4f6a72', '#a8503a'])); const col = of(['#c9485a', '#e0b040', '#ece2ce', '#a85a9a', '#d8783a']); for (let k = 0; k < 18; k++) oval(x + between(-0.25, 0.25), between(0.42, 0.85), 0.07, 0.035, '#466b38', rnd() * 3); for (let k = 0; k < 16; k++) oval(x + between(-0.25, 0.25), between(0.6, 1.05), 0.06, 0.055, mix(col, '#5a2030', rnd() * 0.25)); } },
};
FURNITURE.lobby = () => { rect(1.15, 0, 1.9, 1.08, '#d9d3c6'); rect(1.15, 0, 1.9, 0.1, '#5a554c'); for (let i = 1; i < 5; i++) rect(1.15 + i * 0.38, 0.1, 0.01, 0.98, '#b3ab9b'); rect(1.1, 1.08, 2, 0.06, '#3a332c'); rect(1.15, 1.04, 1.9, 0.025, '#ffe6ae'); round(1.45, 1.14, 0.42, 0.28, 0.02, '#26292a'); for (let i = 0; i < 9; i++) oval(2.75 + between(-0.12, 0.12), 1.4 + between(-0.06, 0.16), 0.07, 0.04, of(['#4f7f40', '#e6dfe6', '#b45a8a']), rnd() * 3); rect(2.69, 1.14, 0.12, 0.2, '#e4e0d4'); plant(0.45, 1.5); plant(3.6, 1.5); };
FURNITURE.lounge = () => { for (const [x, col] of [[0.35, '#8a8578'], [2.35, '#5d6f73']]) { round(x, 0.18, 1.3, 0.3, 0.06, col); round(x, 0.4, 1.3, 0.42, 0.08, darker(col, 0.15)); round(x - 0.06, 0.18, 0.16, 0.46, 0.05, darker(col, 0.25)); round(x + 1.2, 0.18, 0.16, 0.46, 0.05, darker(col, 0.25)); for (const u of [0.1, 1.15]) rect(x + u, 0, 0.04, 0.2, '#2a2622'); round(x + 0.2, 0.46, 0.3, 0.26, 0.05, '#c68a3e'); } rect(1.85, 0.36, 0.34, 0.04, '#3a2c20'); rect(2, 0, 0.04, 0.36, '#3a2c20'); lampAt(2, 2.1, '#d8b36a'); plant(3.82, 1.2); };
const SIDE = {
  stone() { rect(0, 0, 4, 3, '#c9bfab'); for (let i = 0; i < 4; i++) for (let r = 0; r < 3; r++) rect(i + 0.006, r + 0.006, 0.988, 0.988, mix('#c6bba6', of(['#b5a88f', '#d9d0be']), rnd() * 0.5)); rect(0, 0, 4, 0.12, '#6a6256'); rect(1.2, 1.1, 1.5, 0.9, '#2b2f30'); for (let i = 0; i < 14; i++) rect(1.3 + (i % 2) * 0.72, 1.85 - Math.floor(i / 2) * 0.11, between(0.3, 0.55), 0.045, '#cfd2cc'); },
  tiled() { rect(0, 0, 4, 3, '#d8d0b6'); tiledWall(0, 1.3, '#cad6ca', '#9aab9b'); poster(0.55, 1.5); calendar(1.55, 1.55); photos(2.35, 1.6, 3); rect(1.85, 2.3, 0.3, 0.3, '#d6d6cc'); },
  shelved() { rect(0, 0, 4, 3, '#cfc8b4'); shelves(0, 0, 4, 2.4, 7, '#8a7a62', PACKETS); },
  plaster() { rect(0, 0, 4, 3, '#ddd3bd'); rect(0, 0, 4, 0.14, '#8a7258'); for (const x of [0.5, 1.8, 3]) { rect(x, 1.3, 0.65, 0.85, '#5a4030'); rect(x + 0.05, 1.35, 0.55, 0.75, of(['#c8d2c4', '#e2cfa0', '#b9c8d0'])); } },
  panelled() { rect(0, 0, 4, 3, '#5a3422'); for (let i = 0; i < 6; i++) for (const [y, h] of [[0.12, 0.9], [1.12, 1.2], [2.42, 0.45]]) { rect(0.06 + i * 0.66, y, 0.56, h, '#70452c'); rect(0.1 + i * 0.66, y + 0.04, 0.48, h - 0.08, '#663d27'); } },
  brick() { rect(0, 0, 4, 3, '#4f3328'); for (let r = 0; r < 40; r++) for (let i = -1; i < 17; i++) rect(i * 0.24 + (r % 2) * 0.12 + 0.008, r * 0.075 + 0.006, 0.224, 0.063, of(['#8a5642', '#7c4a38', '#96634c', '#865040'])); },
};

// ---- Larger pictures, in pixels ----

const floorTiles = (w, h, across, down, draw) => {
  rect(0, 0, w, h, '#4a4038');
  const [a, b] = [w / across, h / down];
  for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) { c.save(); c.translate(i * a, j * b); draw(a, b, i, j); c.restore(); }
};
/** Trodden dirt, the same at every edge so that pictures can lie side by side. */
const trodden = (w, h) => {
  for (let i = 0; i < 40; i++) {
    c.globalAlpha = between(0.03, 0.12);
    oval(between(0.15, 0.85) * w, between(0.15, 0.85) * h, between(6, 46), between(4, 22), rnd() < 0.7 ? '#1c1510' : '#e8dcc4', rnd() * 3);
  }
  c.globalAlpha = 1;
};
const WIDE = {
  'walk-red'(w, h) {
    floorTiles(w, h, 8, 6, (a, b) => { rect(1, 1, a - 2, b - 2, mix('#96543c', of(['#7a4030', '#ad6a4c', '#6a3c30']), rnd() * 0.6)); rect(1, 1, a - 2, 1.5, '#b88468'); });
    trodden(w, h);
  },
  'walk-cement'(w, h) {
    floorTiles(w, h, 8, 6, (a, b, i, j) => {
      const odd = (i + j) % 2;
      rect(1, 1, a - 2, b - 2, odd ? '#b9ae98' : '#8f9a8e');
      poly([[a / 2, 5], [a - 5, b / 2], [a / 2, b - 5], [5, b / 2]], odd ? '#8a4a3a' : '#c6bca6');
      oval(a / 2, b / 2, a * 0.13, b * 0.13, odd ? '#d0c6ae' : '#4f625c');
    });
    trodden(w, h);
  },
  /** White, to be tinted. Splashed and black with damp at the foot, streaked from the top. */
  plaster(w, h) {
    rect(0, 0, w, h, '#ece8df');
    for (let i = 0; i < 70; i++) { c.globalAlpha = between(0.03, 0.12); rect(rnd() * w, 0, between(1, 5), h * between(0.1, 0.75), rnd() < 0.75 ? '#4a4238' : '#ffffff'); }
    for (let i = 0; i < 60; i++) { c.globalAlpha = between(0.03, 0.1); oval(rnd() * w, rnd() * h, between(8, 40), between(5, 24), rnd() < 0.6 ? '#6a5c48' : '#ffffff', rnd() * 3); }
    for (let i = 0; i < 420; i++) { const up = rnd() ** 2.2; c.globalAlpha = between(0.03, 0.14) * (1 - up); oval(rnd() * w, h - up * h * 0.34, between(3, 17), between(3, 13), of(['#3a342c', '#4f4638', '#443f35']), rnd() * 3); }
    for (let i = 0; i < 26; i++) { c.globalAlpha = between(0.3, 0.7); const [x, y] = [rnd() * w, h * (1 - rnd() * 0.4)]; poly([[x, y], [x + between(3, 9), y - between(1, 5)], [x + between(5, 12), y + between(2, 7)], [x + 2, y + between(4, 9)]], of(['#b5ab98', '#9c9282', '#cfc6b4'])); }
    c.globalAlpha = 1;
  },
  /** White, to be tinted. The top is where the canvas meets the wall. */
  canvas(w, h) {
    rect(0, 0, w, h, '#e2ddd0');
    for (let i = 0; i < 80; i++) { c.globalAlpha = between(0.04, 0.16); const x = rnd() * w; rect(x, h * rnd() * 0.3, between(1, 7), h * between(0.3, 1), of(['#5a5040', '#7a6a50', '#ffffff'])); }
    // Water dries in soft bands towards the lower edge.
    const g = c.createLinearGradient(0, h * 0.35, 0, h);
    g.addColorStop(0, 'rgba(74,66,48,0)'); g.addColorStop(0.75, 'rgba(74,66,48,0.16)'); g.addColorStop(1, 'rgba(60,54,40,0.42)');
    c.fillStyle = g; c.globalAlpha = 1; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) { c.globalAlpha = between(0.03, 0.09); oval(rnd() * w, h * rnd(), between(14, 50), between(30, 90), rnd() < 0.5 ? '#5c5240' : '#fff8e8'); }
    c.globalAlpha = 1;
  },
  people(w, h) {
    c.clearRect(-6, -6, w + 12, h + 12);
    room(w, h, () => {
      const at = (i) => 0.35 + i * 0.66;
      person(at(0), 0, 1, '#d8d2c0', SKIN[0], { hair: '#8a8680' });
      person(at(1), 0, 1.02, '#8f3a30', SKIN[1], { apron: '#cfc8b6' });
      person(at(2), 0, 0.96, '#4a6f98', SKIN[3]);
      person(at(3), 0, 0.98, '#5b7f62', SKIN[2]);
      person(at(4), 0, 1.03, '#2f3a40', SKIN[2], { apron: '#80603e' });
      person(at(5), 0, 0.94, '#b08a44', SKIN[1], { hair: '#5a544e' });
    });
  },
  /** A small red shrine, as stands by the door of many Chinese shops. */
  altar(w, h) {
    grain(w, h, '#8f2019');
    frame(0, 0, w, h, w * 0.05, '#c79a3e');
    rect(w * 0.16, h * 0.24, w * 0.68, h * 0.5, '#3a0f0b');
    const g = c.createRadialGradient(w / 2, h * 0.45, 4, w / 2, h * 0.45, w * 0.34);
    g.addColorStop(0, 'rgba(255,150,60,0.75)'); g.addColorStop(1, 'rgba(255,90,30,0)');
    c.fillStyle = g; c.fillRect(w * 0.16, h * 0.24, w * 0.68, h * 0.5);
    rect(w * 0.36, h * 0.28, w * 0.28, h * 0.32, '#a8241b'); frame(w * 0.36, h * 0.28, w * 0.28, h * 0.32, 4, '#e0b850');
    words('福', 'zh', 'lacquer', w / 2, h * 0.44, w * 0.2, h * 0.2, '#f0cf6e');
    words('平安', 'zh', 'lacquer', w / 2, h * 0.135, w * 0.4, h * 0.13, '#f0cf6e', { spacing: 0.3 });
    for (const x of [0.25, 0.75]) { rect(w * x - 5, h * 0.44, 10, h * 0.22, '#c8322a'); oval(w * x, h * 0.4, 7, 13, '#ffd884'); }
    rect(w * 0.42, h * 0.64, w * 0.16, h * 0.1, '#c79a3e'); for (const d of [-9, 0, 9]) line([[w / 2 + d * 0.5, h * 0.64], [w / 2 + d, h * 0.5]], 2, '#d8b088');
    rect(w * 0.1, h * 0.76, w * 0.8, h * 0.05, '#c79a3e');
    for (const x of [0.28, 0.42, 0.58, 0.72]) oval(w * x, h * 0.72, 13, 12, '#dc8228');
  },
  /** Names of office buildings, for the wall over the door. */
  houses() {},
  /** Cardboard boxes, one picture for a face of each. */
  cartons(w, h) {
    const marks = ['小心轻放', 'THIS WAY UP', '易碎', 'FRAGILE'];
    for (let i = 0; i < 4; i++) {
      const [x, y, a, b] = [(i % 2) * w / 2, Math.floor(i / 2) * h / 2, w / 2, h / 2];
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, a, b); c.clip();
      rect(0, 0, a, b, ['#a8814f', '#b48f5e', '#9a7446', '#ad8a5c'][i]);
      for (let k = 0; k < a; k += 5) { c.globalAlpha = 0.06; rect(k, 0, 2, b, '#4a3018'); }
      c.globalAlpha = 1;
      rect(0, b * 0.4, a, b * 0.14, i % 2 ? '#c9b68c' : '#8f6a3c');
      words(marks[i], i % 2 ? 'en' : 'zh', 'enamel', a / 2, b * 0.76, a * 0.6, b * 0.2, i % 2 ? '#7a2a20' : '#2c3a4a');
      frame(0, 0, a, b, 3, '#5f4526');
      c.restore();
    }
    wear(w, h, 1.6);
  },
};

// ---- What market stalls sell, in pixels. Pictures of table tops lie along the table. ----

const BRIGHT = ['#c23a2e', '#d9a02e', '#2f6f8f', '#3f8a5a', '#c8628a', '#6a4a96', '#e0d6bc', '#2b3a4a', '#d8702c', '#3a8f92'];
/** Two signs side by side, each reading from top to bottom. */
const stallSigns = (w, h, signs) => signs.forEach(([board, ink, ...lines], i) => {
  c.save();
  c.translate(i * w / 2, 0); c.beginPath(); c.rect(0, 0, w / 2, h); c.clip();
  rect(0, 0, w / 2, h, board);
  frame(2, 2, w / 2 - 4, h - 4, 1.5, ink);
  c.translate(w / 4, h / 2); c.rotate(Math.PI / 2);
  const wide = (h * 0.9) / lines.length;
  lines.forEach(([l, t], k) => words(t, l, 'painted', (k - (lines.length - 1) / 2) * wide, 0, wide * 0.86, w * (l === 'ta' ? 0.3 : 0.25), ink, { spacing: 0.02 }));
  c.restore();
});
const SLIM = {
  magnets(w, h) {
    rect(0, 0, w, h, '#2a2522');
    for (let y = 0; y < 23; y++) for (let x = 0; x < 6; x++) {
      const [a, b] = [(x + 0.5) * w / 6, (y + 0.5) * h / 23];
      const col = of(BRIGHT);
      if (rnd() < 0.4) oval(a, b, 6.4, 6.4, col); else round(a - 6.5, b - 6, 13, 12, 2, col);
      c.globalAlpha = 0.8; rect(a - 3.5, b - 1, 7, 2.2, lighter(col, 0.6)); oval(a, b + 3, 2, 1.5, darker(col, 0.4)); c.globalAlpha = 1;
    }
  },
  /** Red knots with tassels, on hooks. */
  charms(w, h) {
    rect(0, 0, w, h, '#4a2a22');
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
      const [x, y] = [(i + 0.5) * w / 6, r * h / 4 + 7]; const col = of(['#c4281e', '#c4281e', '#a81f1a', '#d9a02e', '#2f7a5a']);
      line([[x, y - 6], [x, y + 12]], 1.2, '#d8b25a');
      poly([[x, y + 10], [x + 6.5, y + 20], [x, y + 30], [x - 6.5, y + 20]], col); oval(x, y + 20, 2.4, 2.4, '#e8c86a');
      for (const d of [-2.5, 0, 2.5]) line([[x, y + 31], [x + d, y + 62 + rnd() * 10]], 1.6, darker(col, 0.15));
    }
  },
  scarves(w, h) {
    for (let i = 0; i < 6; i++) {
      const x = i * w / 6; const col = ['#b83a5a', '#2f7f8f', '#d8962e', '#6a4a96', '#3f8a5a', '#c8503a'][i];
      const g = c.createLinearGradient(x, 0, x + w / 6, 0); g.addColorStop(0, darker(col, 0.45)); g.addColorStop(0.45, lighter(col, 0.18)); g.addColorStop(1, darker(col, 0.35));
      c.fillStyle = g; c.fillRect(x, 0, w / 6 + 1, h);
      for (let y = 10; y < h - 24; y += 17) { const p = lighter(col, 0.55); oval(x + 8, y, 3.2, 2, p, 0.6); oval(x + 11, y + 8, 1.8, 1.8, p); }
      for (let k = 0; k < 8; k++) line([[x + 1 + k * 2, h - 16], [x + 1 + k * 2, h]], 0.9, '#e8dcc0');
    }
  },
  /** Three rows of shirts on hangers. */
  shirts(w, h) {
    rect(0, 0, w, h, '#3a3530');
    for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) {
      const [x, y] = [(i + 0.5) * w / 2, r * h / 4 + 6]; const col = of(['#e4ded0', '#22262a', '#b5352b', '#2f5f8a', '#d9a02e', '#3f7a5a']); const ink = col === '#e4ded0' ? '#b5352b' : '#efe6d0';
      poly([[x - 9, y + 4], [x + 9, y + 4], [x + 23, y + 16], [x + 17, y + 26], [x + 14, y + 23], [x + 14, y + 78], [x - 14, y + 78], [x - 14, y + 23], [x - 17, y + 26], [x - 23, y + 16]], col);
      oval(x, y + 4, 6, 3.4, darker(col, 0.4));
      if (r % 2) { oval(x, y + 40, 8.5, 8.5, ink); oval(x, y + 40, 5.5, 5.5, col); } else { words('狮城', 'zh', 'painted', x, y + 36, 20, 11, ink); rect(x - 10, y + 46, 20, 2, ink); }
    }
  },
  /** Open paper fans. */
  fans(w, h) {
    rect(0, 0, w, h, '#6a4a34');
    for (let i = 0; i < 7; i++) {
      const [x, y] = [w * (i % 2 ? 0.64 : 0.36), (i + 0.95) * h / 7]; const col = of(['#c23a2e', '#e4d8b8', '#d9a02e', '#2f7f8f', '#c8628a', '#e4d8b8']);
      c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 40, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fill();
      for (let k = 0; k <= 10; k++) { const a = Math.PI * (1.08 + k * 0.084); line([[x, y], [x + Math.cos(a) * 40, y + Math.sin(a) * 40]], 0.9, darker(col, 0.35)); }
      for (let k = 0; k < 5; k++) { const a = Math.PI * (1.2 + rnd() * 0.6); oval(x + Math.cos(a) * 30, y + Math.sin(a) * 30, 3.6, 3.6, col === '#e4d8b8' ? '#b5352b' : '#f0dca0'); }
      c.fillStyle = '#3a2418'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 14, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fill();
    }
  },
  /** Boxed sets, with the lids off. */
  chopsticks(w, h) {
    rect(0, 0, w, h, '#4a3428');
    for (let r = 0; r < 14; r++) for (let i = 0; i < 2; i++) {
      const [x, y] = [i * w / 2 + 3, r * h / 14 + 2.5]; const col = of(['#7a1f1a', '#1f2a3a', '#23513f', '#8a5a1f']);
      rect(x, y, w / 2 - 6, h / 14 - 5, col); rect(x + 2.5, y + 2.5, w / 2 - 11, h / 14 - 10, darker(col, 0.5));
      for (let k = 0; k < 4; k++) line([[x + 5, y + 5 + k * 3.2], [x + w / 2 - 12, y + 5 + k * 3.2]], 1.6, of(['#d8b06a', '#b5352b', '#e4d8b8', '#2b2522']));
    }
  },
  /** Little cats, drums, tops and tin cars. */
  toys(w, h) {
    rect(0, 0, w, h, '#8a2f28');
    for (let r = 0; r < 14; r++) for (let i = 0; i < 4; i++) {
      const [x, y] = [(i + 0.5) * w / 4, (r + 0.55) * h / 14]; const col = of(BRIGHT);
      const kind = (r + i) % 4;
      if (kind === 0) { oval(x, y + 2, 8, 8, '#ece4d0'); oval(x, y - 5, 6, 5.4, '#ece4d0'); poly([[x - 6, y - 7], [x - 4, y - 13], [x - 1, y - 9]], '#ece4d0'); poly([[x + 6, y - 7], [x + 4, y - 13], [x + 1, y - 9]], '#ece4d0'); rect(x - 5, y - 1, 10, 2, '#c4281e'); oval(x, y + 5, 3, 3, '#d9a02e'); }
      else if (kind === 1) { oval(x, y, 9, 9, col); oval(x, y, 6.5, 6.5, '#ece4d0'); oval(x, y, 3, 3, col); }
      else if (kind === 2) { round(x - 10, y - 3, 20, 8, 3, col); round(x - 5, y - 8, 10, 7, 2, lighter(col, 0.4)); oval(x - 6, y + 6, 3, 3, '#1c1a18'); oval(x + 6, y + 6, 3, 3, '#1c1a18'); }
      else { poly([[x - 9, y - 4], [x + 9, y - 4], [x, y + 9]], col); rect(x - 9, y - 6, 18, 3, lighter(col, 0.4)); rect(x - 1, y - 11, 2, 6, '#e4d8b8'); }
    }
  },
  bags(w, h) {
    rect(0, 0, w, h, '#3a302a');
    for (let r = 0; r < 5; r++) for (let i = 0; i < 2; i++) {
      const [x, y] = [(i + 0.5) * w / 2, r * h / 5 + 8]; const col = of(['#7a4426', '#b5352b', '#2f5f6f', '#c98a3a', '#3f4a3a', '#8a4a7a']);
      c.strokeStyle = darker(col, 0.25); c.lineWidth = 3; c.beginPath(); c.arc(x, y + 20, 11, Math.PI, 0); c.stroke();
      round(x - 20, y + 19, 40, 36, 4, col); rect(x - 20, y + 28, 40, 2, darker(col, 0.4));
      for (let k = 0; k < 4; k++) poly([[x - 15 + k * 10, y + 34], [x - 10 + k * 10, y + 41], [x - 15 + k * 10, y + 48], [x - 20 + k * 10, y + 41]], lighter(col, 0.45));
    }
  },
  /** Postcards and small paintings of shophouses. */
  prints(w, h) {
    rect(0, 0, w, h, '#d8d0bc');
    for (let r = 0; r < 9; r++) for (let i = 0; i < 2; i++) {
      const [x, y, a, b] = [i * w / 2 + 3, r * h / 9 + 3, w / 2 - 6, h / 9 - 6];
      rect(x, y, a, b, of(['#a9c4cc', '#e0c890', '#d8a890', '#b8c8a8']));
      for (let k = 0; k < 3; k++) { const col = of(BRIGHT); const t = between(12, 19); rect(x + 2 + k * 13.5, y + b - t, 12, t, col); poly([[x + 1 + k * 13.5, y + b - t], [x + 15 + k * 13.5, y + b - t], [x + 8 + k * 13.5, y + b - t - 5]], '#8a4a34'); rect(x + 5 + k * 13.5, y + b - t + 4, 2.4, 5, '#f0e6d0'); rect(x + 9.5 + k * 13.5, y + b - t + 4, 2.4, 5, '#f0e6d0'); }
      frame(x, y, a, b, 1.2, '#f4eedc');
    }
  },
  'stall-signs-1': (w, h) => stallSigns(w, h, [['#a8281f', '#f3dc9a', zh('纪念品'), en('SOUVENIRS')], ['#23513f', '#f2e2b0', zh('丝巾'), en('SCARVES')]]),
  'stall-signs-2': (w, h) => stallSigns(w, h, [['#d9a02e', '#6b1f18', en('T-SHIRTS'), en('3 FOR $10')], ['#1f3f63', '#f0e2b8', zh('折扇'), en('FANS'), zh('筷子')]]),
  'stall-signs-3': (w, h) => stallSigns(w, h, [['#8a2f5a', '#f6e4c0', ms('CENDERA HATI'), en('GIFTS')], ['#e4dcc4', '#a8281f', ta('நினைவுப் பொருட்கள்')]]),
};

/** Words for the names of office buildings, all in one size, packed in rows. Returns where each one is. */
function houseWords() {
  const [ROWS, CAPS, PAD] = [7, 22, 8];
  const px = 100;
  c.letterSpacing = '0px';
  c.font = font('en', 'modern', px);
  const size = (CAPS * px) / c.measureText('H').actualBoundingBoxAscent;
  c.font = font('en', 'modern', size);
  c.letterSpacing = `${size * 0.12}px`;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const rows = data.houses.areas.flatMap(([x, y, w, h]) => {
    rect(x - data.gap, y - data.gap, w + data.gap * 2, h + data.gap * 2, grey(data.grey));
    const high = Math.floor(h / ROWS);
    return Array.from({ length: ROWS }, (_, i) => ({ x, y: y + i * high, high, left: w }));
  });
  const wide = (word) => Math.ceil(c.measureText(word).width - size * 0.12) + PAD * 2;
  const at = {};
  // The longest first, each in the row where it leaves the least over.
  for (const word of [...data.houses.words].sort((a, b) => wide(b) - wide(a))) {
    const w = wide(word);
    const row = rows.filter((r) => r.left >= w).sort((a, b) => a.left - b.left)[0];
    if (!row) throw new Error(`No room for ${word}`);
    c.fillStyle = '#ffffff';
    c.fillText(word, row.x + PAD, row.y + (row.high + CAPS) / 2);
    at[word] = [row.x, row.y, w, row.high];
    row.x += w;
    row.left -= w;
  }
  c.letterSpacing = '0px';
  console.log(`Room left for building names: ${rows.map((r) => Math.round(r.left)).join(' ')}`);
  return Object.fromEntries(data.houses.words.map((word) => [word, at[word]]));
}

async function main() {
  // Only the letters in use are fetched, so ask for each piece of text in each font.
  const all = { zh: '', en: '', ms: '', ta: '' };
  for (const s of data.halves) { all[data.languages[s.family]] += s.big + (s.upright ?? ''); for (const [l, t] of s.room ? s.small : s.small ? [s.small] : []) all[l] += t ?? ''; }
  const extra = [...document.querySelector('#source').textContent].filter((ch) => ch.charCodeAt(0) > 127).join('');
  const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,&·-–\'$ ';
  const wanted = [];
  for (const [l, styles] of Object.entries(FONTS)) for (const style of Object.keys(styles)) wanted.push(document.fonts.load(font(l, style, 40), all[l] + extra + latin));
  const loaded = await Promise.all(wanted);
  if (loaded.some((f) => !f.length)) throw new Error('A font is missing. Run npm install in tools/shopfronts/art.');

  canvas.width = canvas.height = data.sheet;
  c.fillStyle = '#6b665c';
  c.fillRect(0, 0, data.sheet, data.sheet);
  const used = [];
  data.halves.forEach((s, i) => cell(data.places[i], (w, h) => { used[i] = Math.round(drawHalf(s, i, w, h) * 1000) / 1000; }, { name: i }));
  data.trades.forEach((s, i) => cell(data.uprights[i], (w, h) => drawUpright(s, w, h), { name: i + 700 }));
  data.small.forEach(([name, at], i) => cell(at, (w, h) => SMALL[name](w, h), { name: i + 200 }));
  data.rooms.forEach(({ name, back, furniture }, i) => {
    cell(back, (w, h) => room(w, h, () => { BACK[name](); shade(3, 2.3, 0.35); shade(0, 0.35, 0.4); }), { name: i + 300 });
    const [x, y, w, h] = furniture;
    c.clearRect(x - data.gap, y - data.gap, w + data.gap * 2, h + data.gap * 2);
    cell(furniture, (a, b) => room(a, b, FURNITURE[name]), { name: i + 400, clear: true });
  });
  data.slim.forEach(([name, at], i) => cell(at, (w, h) => SLIM[name](w, h), { name: i + 800 }));
  data.wide.forEach(([name, at], i) => cell(at, (w, h) => WIDE[name](w, h), { name: i + 600, clear: name === 'people' }));
  const houses = houseWords();
  data.sides.forEach(([name, at], i) => cell(at, (w, h) => room(w, h, () => { SIDE[name](); shade(3, 2.3, 0.35); shade(0, 0.35, 0.4); }), { name: i + 500 }));
  return { picture: canvas.toDataURL('image/webp', data.quality), used, houses };
}
window.painted = main();
