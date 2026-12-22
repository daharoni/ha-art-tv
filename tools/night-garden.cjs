// Night garden. Three original full-bleed night botanical woodblock prints.
// Deterministic: the same command always writes the same pixels.
// Usage: node tools/night-garden.cjs <output-directory>
const {createCanvas} = require('@napi-rs/canvas');
const fs = require('node:fs');
const path = require('node:path');

const out = process.argv[2];
if (!out) {
  console.error('Usage: node tools/night-garden.cjs <output-directory>');
  process.exit(1);
}
fs.mkdirSync(out, {recursive: true});

const W = 3840, H = 2160, TAU = Math.PI * 2;
const board = createCanvas(W, H), c = board.getContext('2d');
c.lineCap = 'round';
c.lineJoin = 'round';

let seed = 1;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const R = (a, b) => a + (b - a) * rnd();
const pick = list => list[Math.floor(rnd() * list.length) % list.length];

// ---------- shared block-printing helpers ----------

function wash(stops, y0 = 0, y1 = H) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [t, color] of stops) g.addColorStop(t, color);
  c.fillStyle = g;
  c.fillRect(0, y0, W, y1 - y0);
}
function disc(x, y, r, color, alpha = 1) {
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.globalAlpha = 1;
}
// Stepped halo, like a hand-wiped bokashi ring.
function halo(x, y, r, color, alpha, steps = 14) {
  for (let i = 0; i < steps; i++) disc(x, y, r * (1 - i / steps), color, alpha / steps * 1.6);
}
// Long wavering streaks that read as the grain of the block.
function grain(color, count, alpha, y0 = 0, y1 = H) {
  c.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const y = R(y0, y1), phase = R(0, TAU), sway = R(2, 13), f = R(.0008, .003);
    let x = R(-500, W);
    const end = x + R(300, 2300);
    c.globalAlpha = alpha * R(.3, 1);
    c.lineWidth = R(1, 3.6);
    c.beginPath();
    for (; x < end; x += 60) c.lineTo(x, y + sway * Math.sin(x * f + phase));
    c.stroke();
  }
  c.globalAlpha = 1;
}
// Tiny voids where the ink missed the paper.
function flecks(color, count, alpha, y0 = 0, y1 = H) {
  c.fillStyle = color;
  for (let i = 0; i < count; i++) {
    c.globalAlpha = alpha * rnd();
    c.fillRect(R(0, W), R(y0, y1), R(1, 5), R(1, 3));
  }
  c.globalAlpha = 1;
}
function spark(x, y, r, color, alpha = 1, points = 4) {
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const q = i * TAU / (points * 2), d = i % 2 ? r * .24 : r;
    c.lineTo(x + d * Math.sin(q), y - d * Math.cos(q));
  }
  c.fill();
  c.globalAlpha = 1;
}
function star(x, y, size, colors) {
  const color = pick(colors);
  if (size > 5.2) {
    spark(x, y, size * 2.6, color, .95);
    disc(x, y, size * .55, color);
  } else disc(x, y, size, color, R(.55, 1));
}
function starfield(count, colors, y0, y1, keep) {
  for (let i = 0; i < count; i++) {
    const x = R(0, W), y = R(y0, y1), roll = rnd();
    const size = roll > .975 ? R(5.4, 8.5) : roll > .8 ? R(2.6, 4.4) : R(1.1, 2.5);
    if (!keep || keep(x, y)) star(x, y, size, colors);
  }
}
function stroke(points, width, color, alpha = 1) {
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.stroke();
  c.globalAlpha = 1;
}
function bend(x0, y0, cx, cy, x1, y1, width, color, alpha = 1) {
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(cx, cy, x1, y1);
  c.stroke();
  c.globalAlpha = 1;
}
// A carved leaf or petal. Base at x,y, tip along the angle. Veins are clipped to the blade.
function leaf(x, y, length, width, angle, fill, vein, heart) {
  const back = heart ? -length * .28 : length * .25, belly = heart ? 1.15 : 1;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(back, -width * belly, length * .6, -width * .8, length, 0);
  c.bezierCurveTo(length * .6, width * .8, back, width * belly, 0, 0);
  c.fill();
  if (vein) {
    c.clip();
    c.strokeStyle = vein;
    c.lineWidth = Math.max(2.5, length * .013);
    c.beginPath();
    c.moveTo(length * .03, 0);
    c.lineTo(length * .95, 0);
    for (let i = 1; i <= 4; i++) {
      const t = i / 5.4;
      for (const side of [-1, 1]) {
        c.moveTo(length * t, 0);
        c.quadraticCurveTo(length * (t + .1), side * width * .32, length * (t + .24), side * width * .7);
      }
    }
    c.stroke();
  }
  c.restore();
}
function ridge(color, base, height, f, rough, bottom = H) {
  const p1 = R(0, TAU), p2 = R(0, TAU);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-20, bottom);
  for (let x = -20; x <= W + 20; x += 12)
    c.lineTo(x, base + height * (.6 * Math.sin(x * f + p1) + .4 * Math.sin(x * f * 2.7 + p2)) + R(-rough, rough));
  c.lineTo(W + 20, bottom);
  c.fill();
}
function finish(name, amount) {
  const data = c.getImageData(0, 0, W, H), px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const n = (rnd() + rnd() - 1) * amount;
    px[i] += n; px[i + 1] += n; px[i + 2] += n;
  }
  c.putImageData(data, 0, 0);
  fs.writeFileSync(path.join(out, name + '.jpg'), board.toBuffer('image/jpeg', 93));
}

// ---------- 01 · Moonflowers on the trellis (indigo, cream, sage) ----------

function moonflowerPrint() {
  seed = 1907;
  const key = '#070c24', cream = '#f5eed6';
  wash([[0, '#0a1030'], [.5, '#1a2c66'], [.84, '#3b5990'], [1, '#8093a6']]);
  grain('#050920', 950, .13);
  grain('#6f8fc4', 260, .05);
  starfield(1500, ['#f3e9c8', '#f3e9c8', '#cfdcf2', '#ffd9a0'], 0, 1750,
    (x, y) => Math.hypot(x - 800, y - 640) > 520 && rnd() > y / 2300);

  // The moon, with a wiped halo and three quiet seas.
  halo(800, 640, 760, '#9fb4dc', .34);
  disc(800, 640, 350, '#f3e5b6');
  disc(700, 560, 96, '#dccd9a', .6);
  disc(880, 730, 130, '#dccd9a', .45);
  disc(905, 500, 52, '#dccd9a', .5);
  disc(660, 790, 44, '#dccd9a', .4);
  grain('#fff8dc', 60, .12, 300, 980);

  // Bamboo poles and one lashed crossbar.
  const poles = [[2180, 2200, 2560, -40], [2760, 2200, 2990, -40], [3420, 2200, 3360, -40]];
  for (const [x0, y0, x1, y1] of poles) {
    stroke([[x0, y0], [x1, y1]], 30, '#0b1436');
    stroke([[x0 - 7, y0], [x1 - 7, y1]], 5, '#34518f', .55);
    for (let t = .08; t < 1; t += R(.11, .17)) {
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      stroke([[x - 21, y + 3], [x + 21, y - 3]], 9, '#0b1436');
    }
  }
  stroke([[1900, 1310], [3900, 1160]], 22, '#0b1436');
  for (const x of [2335, 2845, 3392]) {
    const y = 1310 - (x - 1900) * .075;
    for (let k = -2; k <= 2; k++) stroke([[x - 30, y - 24 + k * 7], [x + 30, y + 24 + k * 7]], 4, '#c9b98a', .75);
  }

  const greens = ['#27504a', '#356b5a', '#1c3f42', '#4a8068', '#2f5f4c'];
  function bloom(x, y, r, turn, color) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i <= 90; i++) {
      const q = i / 90 * TAU, d = r * (1 + .055 * Math.cos(5 * (q - turn)));
      c.lineTo(x + d * Math.cos(q), y + d * Math.sin(q));
    }
    c.fill();
  }
  function moonflower(x, y, r) {
    const turn = R(0, TAU);
    bloom(x + 12, y + 15, r, turn, key);
    bloom(x, y, r, turn, cream);
    bloom(x, y, r * .66, turn, '#e6e6cf');
    for (let k = 0; k < 5; k++) leaf(x, y, r * .98, r * .075, turn + k * TAU / 5, '#b7cda2');
    disc(x, y, r * .15, '#e9dd8e');
    disc(x, y, r * .065, '#8ea45a');
    for (let k = 0; k < 5; k++) {
      const q = turn + (k + .5) * TAU / 5;
      disc(x + r * .1 * Math.cos(q), y + r * .1 * Math.sin(q), r * .022, '#fff7d6');
    }
  }
  function tendril(x, y, r, dir) {
    c.strokeStyle = '#4a8068';
    c.lineWidth = 5;
    c.beginPath();
    for (let a = 0; a < 11; a += .25) {
      const d = r * (1 - a / 12);
      c.lineTo(x + dir * (r - d * Math.cos(a)), y - a * r * .12 - d * Math.sin(a));
    }
    c.stroke();
  }
  function vine(fx, fy, count, first, every, sizes) {
    const pts = [];
    for (let i = 0; i <= count; i++) pts.push([fx(i / count), fy(i / count)]);
    stroke(pts.map(([x, y]) => [x + 9, y + 11]), 20, key);
    stroke(pts, 15, '#2c5a4c');
    for (let i = 3; i < count - 1; i += 3) {
      const [x, y] = pts[i], [xx, yy] = pts[i + 1];
      const side = (i / 3 | 0) % 2 ? 1 : -1, angle = Math.atan2(yy - y, xx - x) + side * R(.85, 1.45);
      const length = R(170, 300);
      if (i % 4 === 0) tendril(x, y, R(34, 60), -side);
      leaf(x + 10, y + 12, length, length * .42, angle, key, null, true);
      leaf(x, y, length, length * .42, angle, pick(greens), '#a9c9a2', true);
    }
    for (let i = first; i < count; i += every) {
      const [x, y] = pts[i], [xx, yy] = pts[i + 1];
      const side = rnd() > .5 ? 1 : -1, angle = Math.atan2(yy - y, xx - x) + side * 1.2;
      const reach = R(150, 230), bx = x + reach * Math.cos(angle), by = y + reach * Math.sin(angle);
      stroke([[x, y], [bx, by]], 9, '#2c5a4c');
      if (rnd() > .28) moonflower(bx, by, R(sizes[0], sizes[1]));
      else { // a furled bud, twisted like a shell
        const length = R(210, 280);
        leaf(bx + 8, by + 10, length, 34, angle, key);
        leaf(bx, by, length, 34, angle, '#ebe4c8', '#a9bb92');
        leaf(bx, by, length * .3, 26, angle, '#4a8068');
      }
    }
  }
  vine(t => 3540 - 1560 * t + 230 * Math.sin(t * 9), t => 2200 - 2010 * t + 60 * Math.cos(t * 7), 60, 7, 8, [170, 250]);
  vine(t => 2880 + 800 * t + 180 * Math.sin(t * 8 + 1), t => 2200 - 1980 * t, 54, 5, 9, [150, 215]);
  vine(t => 2460 - 1280 * t, t => 2200 - 1500 * Math.sin(t * 1.9) * .52 + 90 * Math.sin(t * 11), 40, 6, 9, [130, 190]);

  // A dark hedge of leaves grounds the bottom edge.
  for (let x = -60; x < W + 100; x += R(110, 190)) {
    const length = R(210, 380);
    leaf(x, H + 50, length, length * .44, -Math.PI / 2 + R(-.55, .55), pick(['#081530', '#0b1d38', '#0d2440']), '#1c3c5c', true);
  }
  flecks('#e9e2c8', 9000, .16);
  grain('#04071c', 320, .08);
  finish('01 Moonflowers on the trellis', 15);
}

// ---------- 02 · Seed heads under the river of stars (plum, ember, gold) ----------

function seedHeadPrint() {
  seed = 2713;
  const ink = '#140716';
  wash([[0, '#140a26'], [.42, '#371640'], [.74, '#842d46'], [.9, '#d5653a'], [1, '#f0a54e']]);
  grain('#0c0418', 900, .13);
  grain('#f1b46a', 200, .07, 1500, H);

  // Milky Way: a dusty diagonal band, then stars crowded along it.
  const band = t => [-200 + 4300 * t, 1250 - 1500 * t + 220 * Math.sin(t * 3.2)];
  for (let i = 0; i < 900; i++) {
    const [x, y] = band(rnd()), off = (rnd() + rnd() + rnd() - 1.5) * 330;
    disc(x + off * .35, y + off, R(30, 130), pick(['#8c5a8e', '#b0708a', '#5e4a8c']), .022);
  }
  const starInks = ['#fbe9c6', '#fbe9c6', '#f7c9a2', '#d9c7f0'];
  for (let i = 0; i < 4200; i++) {
    const [x, y] = band(rnd()), off = (rnd() + rnd() + rnd() - 1.5) * 380;
    star(x + off * .35, y + off, rnd() > .97 ? R(3, 4.6) : R(1, 2.4), starInks);
  }
  starfield(1300, starInks, 0, 1500, (x, y) => rnd() > y / 1700);
  // A dark dust lane splits the river.
  for (let i = 0; i < 260; i++) {
    const [x, y] = band(R(.15, .9));
    disc(x + R(-60, 60), y + R(-36, 36), R(20, 70), '#1c0c2a', .06);
  }

  ridge('#5a1c3c', 1840, 60, .0011, 4);
  ridge('#30102c', 1960, 46, .0019, 6);

  function allium(x, y, r, spoke, floret) {
    disc(x, y, r * .2, ink);
    c.strokeStyle = spoke;
    c.lineWidth = Math.max(3, r * .014);
    const tips = [];
    for (let i = 0; i < 110; i++) {
      const q = R(0, TAU), d = r * Math.sqrt(R(.42, 1));
      const tx = x + d * Math.cos(q), ty = y + d * Math.sin(q);
      c.globalAlpha = .75;
      c.beginPath();
      c.moveTo(x + r * .12 * Math.cos(q), y + r * .12 * Math.sin(q));
      c.lineTo(tx, ty);
      c.stroke();
      tips.push([tx, ty]);
    }
    c.globalAlpha = 1;
    for (const [tx, ty] of tips) spark(tx, ty, r * R(.055, .09), floret, 1, 6);
  }
  function umbel(x, y, r, lean, ray, dot) {
    for (let i = 0; i < 15; i++) {
      const q = -Math.PI / 2 + lean + (i - 7) * .15 + R(-.04, .04), d = r * R(.85, 1.05);
      const ex = x + d * Math.cos(q), ey = y + d * Math.sin(q) + r * .18 * Math.abs(i - 7) / 7;
      bend(x, y, x + d * .5 * Math.cos(q), y + d * .62 * Math.sin(q), ex, ey, 5, ray);
      for (let k = 0; k < 9; k++) {
        const qq = -Math.PI / 2 + (k - 4) * .34, dd = r * .15;
        const fx = ex + dd * Math.cos(qq), fy = ey + dd * Math.sin(qq);
        stroke([[ex, ey], [fx, fy]], 2.5, ray);
        disc(fx, fy, r * .024, dot);
      }
    }
  }
  function pod(x, y, r, rim) {
    c.fillStyle = ink;
    c.beginPath();
    c.ellipse(x, y, r, r * 1.2, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(x, y - r * 1.2, r * .95, r * .2, 0, 0, TAU);
    c.fill();
    for (let k = -3; k <= 3; k++) stroke([[x + k * r * .28, y - r * 1.3], [x + k * r * .3, y - r * 1.08]], 4, rim);
    c.globalAlpha = .7;
    c.strokeStyle = rim;
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(x, y, r * .86, r * 1.05, 0, -1.2, .5);
    c.stroke();
    c.globalAlpha = 1;
  }

  // Fennel rises tallest, at the back.
  for (const [x, top, r, lean] of [[520, 760, 300, -.12], [1980, 520, 340, .08], [3460, 900, 280, .16], [2900, 1240, 200, -.2]]) {
    const tx = x + lean * 500;
    bend(x, H + 20, x - lean * 300, (top + H) / 2, tx, top + r * .55, 16, ink);
    umbel(tx, top + r * .55, r, lean, '#2a0f26', '#f3cd68');
    const by = top + (H - top) * .48, side = lean > 0 ? -1 : 1;
    bend(x - lean * 120, by + 160, x + side * 110, by + 40, x + side * 230, by - 60, 9, ink);
    umbel(x + side * 230, by - 60, r * .5, side * .5, '#2a0f26', '#e9b45a');
    for (let k = 0; k < 16; k++) // feathery leaves
      bend(x - lean * 60, H - 260 - k * 14, x + R(-260, 260), H - 420 - k * 20, x + R(-420, 420), H - 300 - R(0, 420), 3, ink, .9);
  }
  // Alliums: globes of small stars answering the sky.
  const globes = [[1060, 980, 300, '#c9566a', '#f4b3b0'], [2520, 820, 250, '#b84a78', '#f0a0c0'], [3120, 1420, 210, '#d9683a', '#f6cf8a'],
    [260, 1380, 220, '#b84a78', '#f3b6c4'], [1560, 1500, 180, '#d9683a', '#f8d596'], [3700, 520, 170, '#c9566a', '#f4b3b0']];
  for (const [x, y, r, spoke, floret] of globes) {
    bend(x + R(-140, 140), H + 20, x + R(-90, 90), (y + H) / 2, x, y, 18, ink);
    allium(x, y, r, spoke, floret);
  }
  // Poppy pods and grasses nearest the viewer.
  for (const [x, y, r] of [[800, 1700, 70], [1340, 1880, 86], [2240, 1640, 76], [2700, 1900, 92], [3540, 1760, 80], [120, 1900, 74]]) {
    bend(x + R(-60, 60), H + 20, x + R(-70, 70), (y + H) / 2, x, y + r, 11, ink);
    pod(x, y, r, '#e07a50');
  }
  for (let i = 0; i < 230; i++) {
    const x = R(-80, W + 80), tall = R(160, 760), sway = R(-240, 240);
    bend(x, H + 10, x + sway * .2, H - tall * .6, x + sway, H - tall, R(3, 8), ink);
  }
  // One pale moth, drawn to the largest globe.
  const mx = 1520, my = 640;
  for (const [angle, length, width] of [[-2.5, 118, 52], [-.64, 118, 52], [2.3, 92, 30], [.84, 92, 30]]) {
    leaf(mx + 5, my + 6, length, width, angle, ink);
    leaf(mx, my, length, width, angle, '#d6e4b6', '#8fae84');
  }
  stroke([[mx, my - 22], [mx, my + 30]], 13, '#f2ead0');
  bend(mx, my - 22, mx - 26, my - 60, mx - 52, my - 66, 3, '#f2ead0');
  bend(mx, my - 22, mx + 26, my - 60, mx + 52, my - 66, 3, '#f2ead0');

  flecks('#f6d9a8', 8000, .15);
  grain('#0c0418', 300, .08);
  finish('02 Seed heads under the river of stars', 15);
}

// ---------- 03 · Lotus pond with fireflies (black green, jade, coral) ----------

function lotusPrint() {
  seed = 3391;
  const shore = 700, ink = '#020b0a', moon = '#f1e3a6';
  wash([[0, '#04100f'], [1, '#10403a']], 0, shore);
  wash([[0, '#14483f'], [.3, '#0a2c2b'], [1, '#030f0e']], shore, H);
  grain('#010707', 900, .14);

  // Stars above, and each one again as a dash on the water.
  const starInks = ['#f4efcf', '#f4efcf', '#bfe6d2', '#ffe2a0'];
  for (let i = 0; i < 950; i++) {
    const x = R(0, W), y = R(0, 600), roll = rnd();
    const size = roll > .97 ? R(5.4, 8) : roll > .78 ? R(2.6, 4.2) : R(1.1, 2.4);
    star(x, y, size, starInks);
    if (size > 2.2) {
      c.globalAlpha = .45;
      c.fillStyle = '#cfe9d8';
      c.fillRect(x + R(-8, 8) - size * 4, shore + (shore - y) * 1.7 + 40, size * 8, Math.max(2, size * .8));
      c.globalAlpha = 1;
    }
  }
  // Crescent moon, cut by clipping so the wiped sky stays intact.
  halo(2920, 300, 420, '#5f9c86', .3);
  c.save();
  c.beginPath();
  c.rect(0, 0, W, H);
  c.arc(2978, 268, 118, 0, TAU, true);
  c.clip('evenodd');
  disc(2920, 300, 132, moon);
  c.restore();

  // Far bank: willows over a line of mist, mirrored once in the water.
  ridge('#06201d', 600, 46, .004, 14, shore + 4);
  for (let i = 0; i < 520; i++) {
    const x = R(0, W), y = R(560, 640);
    bend(x, y, x + R(-12, 12), y + 40, x + R(-22, 22), y + R(50, 110), 3, '#06201d', .9);
  }
  wash([[0, 'rgba(95,156,134,0)'], [.5, 'rgba(95,156,134,.34)'], [1, 'rgba(95,156,134,0)']], shore - 60, shore + 70);
  c.fillStyle = '#06201d';
  c.globalAlpha = .5;
  c.fillRect(0, shore + 4, W, 46);
  c.globalAlpha = 1;
  // Ripples, closer together toward the far bank.
  c.fillStyle = '#6fb89a';
  for (let i = 0; i < 1500; i++) {
    const d = rnd() * rnd(), y = shore + 30 + d * (H - shore);
    c.globalAlpha = R(.05, .2);
    c.fillRect(R(-100, W), y, R(30, 120) + d * 420, 2 + d * 5);
  }
  // The moon's broken path across the pond.
  c.fillStyle = moon;
  for (let y = shore + 60; y < 1560; y += R(9, 22)) {
    const d = (y - shore) / 860, width = (30 + 250 * d) * R(.4, 1);
    c.globalAlpha = .75 * (1 - d * .7);
    c.fillRect(2920 - width / 2 + R(-30, 30) * d, y, width, 3 + 5 * d);
  }
  c.globalAlpha = 1;

  // Lily pads, far to near.
  const padInks = ['#1f6b54', '#2c8264', '#17503f', '#3b9470', '#24705e'];
  function pad(x, y, rx, ry, color, notch) {
    const turn = R(0, TAU), gap = notch ? .16 : 0;
    c.fillStyle = '#020d0c';
    c.globalAlpha = .7;
    c.beginPath();
    c.ellipse(x + rx * .05, y + ry * .22, rx, ry, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.ellipse(x, y, rx, ry, 0, turn + gap, turn + TAU - gap);
    c.closePath();
    c.fill();
    c.strokeStyle = '#8fd0a8';
    c.globalAlpha = .42;
    c.lineWidth = Math.max(2, rx * .012);
    c.beginPath();
    for (let k = 1; k < 13; k++) {
      const q = turn + gap + k * (TAU - 2 * gap) / 13;
      c.moveTo(x + rx * .08 * Math.cos(q), y + ry * .08 * Math.sin(q));
      c.lineTo(x + rx * .9 * Math.cos(q), y + ry * .9 * Math.sin(q));
    }
    c.stroke();
    c.beginPath();
    c.ellipse(x, y, rx * .97, ry * .97, 0, turn + gap + .1, turn + gap + 2.4);
    c.stroke();
    c.globalAlpha = 1;
  }
  const pads = [];
  for (let i = 0; i < 46; i++) pads.push([R(-100, W + 100), shore + 110 + Math.pow(rnd(), 1.25) * 1330]);
  pads.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of pads) {
    const d = (y - shore) / 1440, rx = R(90, 170) * (.4 + 1.5 * d);
    pad(x, y, rx, rx * (.2 + .2 * d), pick(padInks), true);
  }

  // Lotus: bloom, bud, raised leaf and seed head.
  function lotus(x, y, size) {
    bend(x + size * .2, y + size * 2.3, x + size * .25, y + size * 1.2, x, y, size * .075, '#17503f');
    const rows = [[9, 1.3, '#c2476c', '#8f2d52', 1], [7, .86, '#e7798f', '#c2476c', 1.04], [5, .46, '#f6b3b3', '#e7798f', 1.02], [2, .14, '#fce0d6', '#f6b3b3', .9]];
    for (const [count, spread, fill, vein, scale] of rows)
      for (let k = 0; k < count; k++) {
        const q = -Math.PI / 2 + (count === 1 ? 0 : (k / (count - 1) - .5) * 2 * spread);
        leaf(x, y, size * scale * (1 - .1 * Math.abs(q + Math.PI / 2)), size * .25, q, fill, vein);
      }
    disc(x, y - size * .1, size * .09, '#f0cf6a');
  }
  function bud(x, y, size) {
    bend(x - size * .3, y + size * 2.6, x - size * .4, y + size * 1.3, x, y, size * .07, '#17503f');
    leaf(x, y, size, size * .3, -Math.PI / 2 + .08, '#c2476c', '#8f2d52');
    leaf(x, y, size * .8, size * .17, -Math.PI / 2 - .1, '#e7798f');
  }
  function raisedLeaf(x, y, rx, tilt) {
    bend(x + rx * .2, y + rx * 1.5, x + rx * .18, y + rx * .7, x, y, rx * .05, '#17503f');
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    pad(0, 0, rx, rx * .36, pick(['#2c8264', '#3b9470']), false);
    c.restore();
  }
  function seedHead(x, y, size) {
    bend(x + size * .5, y + size * 4, x + size * .5, y + size * 2, x, y + size * .9, size * .12, '#17503f');
    c.fillStyle = '#b99a48';
    c.beginPath();
    c.moveTo(x - size, y);
    c.quadraticCurveTo(x - size * .3, y + size * 1.1, x, y + size * 1.15);
    c.quadraticCurveTo(x + size * .3, y + size * 1.1, x + size, y);
    c.fill();
    c.fillStyle = '#d9c06a';
    c.beginPath();
    c.ellipse(x, y, size, size * .3, 0, 0, TAU);
    c.fill();
    for (let k = 0; k < 9; k++) {
      const q = k * TAU / 9;
      disc(x + size * (k ? .62 : 0) * Math.cos(q), y + size * (k ? .17 : 0) * Math.sin(q), size * .085, '#3d3214');
    }
  }
  raisedLeaf(2360, 1150, 250, -.16);
  raisedLeaf(420, 1260, 310, .12);
  raisedLeaf(3300, 1420, 340, .2);
  lotus(1180, 1090, 130);
  bud(2620, 1180, 120);
  seedHead(1900, 1180, 62);
  lotus(2240, 1420, 200);
  bud(1010, 1480, 170);
  lotus(720, 1560, 250);
  seedHead(2860, 1560, 86);
  lotus(3190, 1700, 270);
  lotus(1560, 1800, 310);

  // Cattails frame both edges in the darkest ink.
  function cattails(x0, x1, count) {
    for (let i = 0; i < count; i++) {
      const x = R(x0, x1), tall = R(700, 1650), lean = R(-.2, .2);
      leaf(x, H + 40, tall, R(22, 40), -Math.PI / 2 + lean, ink);
      if (i % 3 === 0) {
        const tx = x + R(-70, 70), top = H - tall * R(.72, .95);
        bend(x, H + 20, x, (top + H) / 2, tx, top, 8, ink);
        stroke([[tx, top - 30], [tx, top - 150]], 4, ink);
        stroke([[tx, top - 10], [tx, top + 170]], 44, '#4e3020');
        stroke([[tx - 9, top], [tx - 9, top + 160]], 6, '#7a4c2c', .7);
      }
    }
  }
  cattails(-60, 430, 24);
  cattails(3470, W + 60, 20);

  // Fireflies drift low over the left of the pond.
  for (let i = 0; i < 46; i++) {
    const x = Math.pow(rnd(), 1.5) * 3300 + 80, y = R(330, 1900);
    halo(x, y, R(26, 50), '#ffe27a', .3, 6);
    disc(x, y, R(4, 7.5), '#fff6c0');
  }
  flecks('#cfe9d8', 8000, .13);
  grain('#010707', 300, .08);
  finish('03 Lotus pond with fireflies', 15);
}

moonflowerPrint();
seedHeadPrint();
lotusPrint();
