// Cosign — demo film (16:9, ~119 s). A pure function of time: window.seek(t) paints frame t.
// Scenes are timed to the narration (timeline.json); captions come from the narration's own cues.
// Every screen is a real dashboard screenshot or real command output; the two charts are labelled
// "illustration".
import * as M from './lib/motion.js';

const { W, H, E, prog, lerp, clamp, springU, SPRING, font, layout, glyph, text, fill, rrect, U } = M;

const C = {
  bg: '#0a1016', panel: '#111b26', panel2: '#16222f', line: '#22313f', fog: '#eaf0f5', mist: '#a3b3c2',
  dim: '#6f8191', mint: '#3dd6a3', coral: '#ef6f5e', sky: '#6cb4ff', amber: '#f2a541',
};
const DISPLAY = 'Display', UI = 'UI', MONO = 'Mono';
const BTC = '#e0783a', ETH = '#7892ec', HSKC = '#f2a541';

// section boundaries (s), from timeline.json
const T = { hook: 0, problem: 5.95, keys: 18.25, auto: 41.05, chat: 58.9, brk: 69.95, stop: 87.15, proof: 97.45, end: 110.45, total: 119 };

// sound on every structural accent (beats): whooshes on section pushes, impacts on the big reveals
const S2U = (t) => (t - 0.00162) / 0.652174;
const HITS = [
  [S2U(0.55), 'logo', 'impact'],
  [S2U(1.25), 'wordmark', 'pop', { pitch: 'D6' }],
  ...[T.problem, T.keys, T.auto, T.chat, T.brk, T.stop, T.proof, T.end].map((t, i) => [S2U(t - 0.2), `push ${i}`, 'whoosh', { len: 0.45, pan: i % 2 ? 0.3 : -0.3 }]),
  [S2U(79.0), '18 of 18', 'impact'],
  [S2U(100.6), 'verified', 'bell', { pitch: 'A5' }],
  [S2U(115.9), 'end wordmark', 'impact'],
];

// ------------------------------------------------------------------ helpers
let CAPS = [];
const ease = E.inOutCubic;
const appear = (t, a, d = 0.45) => E.outCubic(prog(t, a, a + d));
const sp = (t, t0, cfg = SPRING.gentle) => springU(S2U(t), S2U(t0), cfg);

function wrap(ctx, str, f, maxW) {
  ctx.font = f;
  const words = str.split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const nxt = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(nxt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = nxt;
  }
  if (cur) lines.push(cur);
  return lines;
}

function bgGrid(ctx, t) {
  fill(ctx, C.bg);
  const g = ctx.createRadialGradient(W * 0.72, H * 0.18, 40, W * 0.72, H * 0.18, W * 0.75);
  g.addColorStop(0, 'rgba(61,214,163,0.10)'); g.addColorStop(1, 'rgba(61,214,163,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(160,190,210,0.05)'; ctx.lineWidth = 1;
  const off = (t * 6) % 64;
  for (let x = -64 + off; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = -64 + off * 0.5; y < H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

function chip(ctx, t, t0, n, label) {
  const k = appear(t, t0 + 0.1, 0.5);
  if (k <= 0) return;
  ctx.globalAlpha = k;
  text(ctx, `${n}  ·  ${label.toUpperCase()}`, 96, 92 - (1 - k) * 14, font(22, 700, UI), C.mint, 'left', 4);
  ctx.globalAlpha = 1;
}

/** Real screenshot: src rect (image px) eased from a to b (log zoom), drawn into a rounded card. */
function shot(ctx, img, srcA, srcB, p, dst, { radius = 22, border = true } = {}) {
  if (!img) return null;
  const q = ease(clamp(p));
  const wA = srcA[2], wB = srcB[2];
  const sw = wA * Math.pow(wB / wA, q);
  const sh = sw * (dst[3] / dst[2]);
  const cx = lerp(srcA[0] + srcA[2] / 2, srcB[0] + srcB[2] / 2, q);
  const cy = lerp(srcA[1] + srcA[3] / 2, srcB[1] + srcB[3] / 2, q);
  const sx = clamp(cx - sw / 2, 0, img.width - sw), sy = clamp(cy - sh / 2, 0, img.height - sh);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
  rrect(ctx, dst[0], dst[1], dst[2], dst[3], radius); ctx.fillStyle = C.panel; ctx.fill();
  ctx.restore();
  ctx.save();
  rrect(ctx, dst[0], dst[1], dst[2], dst[3], radius); ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, dst[0], dst[1], dst[2], dst[3]);
  ctx.restore();
  if (border) { rrect(ctx, dst[0], dst[1], dst[2], dst[3], radius); ctx.strokeStyle = 'rgba(160,200,220,0.18)'; ctx.lineWidth = 2; ctx.stroke(); }
  // map an image point to the canvas
  return (ix, iy) => [dst[0] + ((ix - sx) / sw) * dst[2], dst[1] + ((iy - sy) / sh) * dst[3]];
}

function panel(ctx, x, y, w, h, r = 22) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
  rrect(ctx, x, y, w, h, r); ctx.fillStyle = C.panel; ctx.fill(); ctx.restore();
  rrect(ctx, x, y, w, h, r); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
}

function check(ctx, x, y, s, col = C.mint) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.arc(x, y, s / 2, 0, M.TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - s * 0.22, y + s * 0.02); ctx.lineTo(x - s * 0.05, y + s * 0.18); ctx.lineTo(x + s * 0.24, y - s * 0.16); ctx.stroke();
  ctx.restore();
}
function cross(ctx, x, y, s, col = C.coral) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, s / 2, 0, M.TAU); ctx.stroke();
  const d = s * 0.18;
  ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke();
  ctx.restore();
}
function arrow(ctx, x0, y, x1, col, k = 1) {
  const xe = lerp(x0, x1, k);
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(xe, y); ctx.stroke();
  if (k > 0.95) { ctx.beginPath(); ctx.moveTo(xe - 14, y - 10); ctx.lineTo(xe, y); ctx.lineTo(xe - 14, y + 10); ctx.stroke(); }
  ctx.restore();
}

/** The Cosign mark: two interlocking rings (the dashboard's logo), drawn. */
function rings(ctx, cx, cy, r, k, t) {
  if (k <= 0) return;
  const sep = r * 0.62 * k;
  ctx.save(); ctx.lineWidth = r * 0.24;
  ctx.strokeStyle = C.mint; ctx.beginPath(); ctx.arc(cx - sep / 2, cy, r * k, 0, M.TAU); ctx.stroke();
  ctx.strokeStyle = C.sky; ctx.globalAlpha = 0.95; ctx.beginPath(); ctx.arc(cx + sep / 2, cy, r * k, 0, M.TAU); ctx.stroke();
  ctx.restore();
}

function term(ctx, x, y, w, h, title, lines, t, t0, per = 0.22, size = 24) {
  panel(ctx, x, y, w, h, 20);
  ctx.save(); rrect(ctx, x, y, w, 52, 20); ctx.clip(); ctx.fillStyle = C.panel2; ctx.fillRect(x, y, w, 52); ctx.restore();
  [C.coral, C.amber, C.mint].forEach((c, i) => { ctx.fillStyle = c; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(x + 30 + i * 26, y + 26, 7, 0, M.TAU); ctx.fill(); });
  ctx.globalAlpha = 1;
  text(ctx, title, x + 118, y + 34, font(20, 400, MONO), C.dim);
  const lh = size * 1.55;
  lines.forEach((ln, i) => {
    const k = appear(t, t0 + i * per, 0.25);
    if (k <= 0) return;
    ctx.globalAlpha = k;
    const yy = y + 92 + i * lh;
    if (ln.startsWith('[PASS]')) {
      text(ctx, '[PASS]', x + 30, yy, font(size, 400, MONO), C.mint);
      text(ctx, ln.slice(7), x + 30 + size * 4.2, yy, font(size, 400, MONO), C.fog);
    } else text(ctx, ln, x + 30, yy, font(size, 400, MONO), ln.startsWith('>') ? C.sky : ln.startsWith('Suite') ? C.mint : C.mist);
    ctx.globalAlpha = 1;
  });
}

function captions(ctx, t) {
  const c = CAPS.find((x) => t >= x.a - 0.05 && t <= x.b + 0.25);
  if (!c) return;
  const k = Math.min(appear(t, c.a - 0.05, 0.18), 1 - E.inCubic(prog(t, c.b + 0.05, c.b + 0.25)));
  if (k <= 0) return;
  const f = font(38, 400, UI);
  const lines = wrap(ctx, c.text, f, 1480);
  const lh = 50, boxH = lines.length * lh + 30;
  ctx.font = f;
  const boxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 64;
  const y0 = H - 54 - boxH;
  ctx.globalAlpha = k * 0.82;
  rrect(ctx, (W - boxW) / 2, y0, boxW, boxH, 16); ctx.fillStyle = 'rgba(5,9,13,0.86)'; ctx.fill();
  ctx.globalAlpha = k;
  lines.forEach((l, i) => text(ctx, l, W / 2, y0 + 15 + 37 + i * lh, f, C.fog, 'center'));
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ scenes

function sceneHook(ctx, t) {
  bgGrid(ctx, t);
  const k = sp(t, -0.05, SPRING.bouncy); // already moving on frame 0
  rings(ctx, W / 2, 330, 92, clamp(k, 0, 1.2), t);
  const L = layout(ctx, 'Cosign', font(190, 700, DISPLAY), -4);
  L.glyphs.forEach((g, j) => {
    const q = sp(t, 0.95 + j * 0.05, SPRING.bouncy);
    if (q <= 0) return;
    glyph(ctx, g.ch, W / 2 - L.width / 2 + g.cx, 640 + (1 - q) * 90, font(190, 700, DISPLAY), C.fog, q, q);
  });
  const a = appear(t, 2.55, 0.5);
  if (a > 0) {
    ctx.globalAlpha = a;
    const f = font(56, 400, UI);
    const p1 = 'The AI trader that ', p2 = 'can’t trade alone.';
    ctx.font = f;
    const w1 = ctx.measureText(p1).width, w2 = ctx.measureText(p2).width;
    const x0 = W / 2 - (w1 + w2) / 2, y = 760 + (1 - a) * 20;
    text(ctx, p1, x0, y, f, C.mist); text(ctx, p2, x0 + w1, y, font(56, 700, UI), C.mint);
    ctx.globalAlpha = 1;
  }
  const b = appear(t, 3.6, 0.5);
  if (b > 0) { ctx.globalAlpha = b * 0.9; text(ctx, 'HSK Chain · HSKSwap · Track 1: AI Agent Trading', W / 2, 840, font(26, 400, UI), C.dim, 'center', 2); ctx.globalAlpha = 1; }
}

function sceneProblem(ctx, t) {
  bgGrid(ctx, t);
  chip(ctx, t, T.problem, '01', 'The problem');
  const k = sp(t, T.problem + 0.35);
  const L = layout(ctx, 'One hot key.', font(150, 700, DISPLAY), -3);
  L.glyphs.forEach((g, j) => {
    const q = sp(t, T.problem + 0.3 + j * 0.03, SPRING.bouncy);
    if (q > 0) glyph(ctx, g.ch, 96 + g.cx, 300 + (1 - q) * 60, font(150, 700, DISPLAY), C.fog, q, q);
  });
  // key icon
  if (k > 0) {
    ctx.save(); ctx.translate(1430, 240); ctx.scale(k, k); ctx.strokeStyle = C.coral; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, M.TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(58, 0); ctx.lineTo(260, 0); ctx.moveTo(200, 0); ctx.lineTo(200, 50); ctx.moveTo(250, 0); ctx.lineTo(250, 38); ctx.stroke();
    ctx.restore();
  }
  const rows = [
    [9.05, 'The model is tricked', 'the money moves'],
    [10.75, 'The key is stolen', 'the money moves'],
    [13.6, 'The bot is offline in a crash', 'the stop-loss never fires'],
  ];
  rows.forEach(([t0, a, b], i) => {
    const q = appear(t, t0, 0.4);
    if (q <= 0) return;
    const y = 470 + i * 118, x = 96 + (1 - q) * -40;
    ctx.globalAlpha = q;
    panel(ctx, x, y - 62, 1500, 96, 18);
    cross(ctx, x + 56, y - 14, 44);
    text(ctx, a, x + 104, y, font(42, 400, UI), C.fog);
    ctx.font = font(42, 400, UI);
    const wa = ctx.measureText(a).width;
    arrow(ctx, x + 130 + wa, y - 14, x + 230 + wa, C.dim, appear(t, t0 + 0.2, 0.3));
    text(ctx, b, x + 262 + wa, y, font(42, 700, UI), C.coral);
    ctx.globalAlpha = 1;
  });
}

function sceneKeys(ctx, t, IMG) {
  bgGrid(ctx, t);
  chip(ctx, t, T.keys, '02', 'The two-person rule, on-chain');
  // 18.3–24.2: the bank rule, typographic
  if (t < 24.4) {
    const a = appear(t, 18.6), b = appear(t, 20.2), c = appear(t, 23.0);
    const out = 1 - appear(t, 24.0, 0.35);
    ctx.globalAlpha = a * out; text(ctx, 'The trader proposes.', 96, 380, font(110, 700, DISPLAY), C.fog);
    ctx.globalAlpha = b * out; text(ctx, 'Risk cosigns.', 96, 520, font(110, 700, DISPLAY), C.mint);
    ctx.globalAlpha = c * out; text(ctx, 'Cosign puts that rule on-chain.', 100, 650, font(48, 400, UI), C.mist);
    ctx.globalAlpha = 1;
    return;
  }
  // 24.2–41: the real Seal Stage (dashboard "How it works")
  const img = IMG.how;
  const p = prog(t, 24.3, 27.2);
  const map = shot(ctx, img, [0, 120, 2560, 1440], [600, 560, 1950, 900], p, [96, 150, 1728, 778]);
  if (!map) return;
  const nodes = [[26.3, 948, 1051, 'Claude proposes'], [27.7, 1357, 1051, 'Guardian signs'], [31.2, 1769, 1045, 'Risk Officer co-signs'], [36.35, 2178, 1051, 'Vault: both signatures']];
  nodes.forEach(([t0, ix, iy, lab]) => {
    const q = sp(t, t0, SPRING.bouncy);
    if (q <= 0) return;
    const [x, y] = map(ix, iy);
    ctx.save(); ctx.strokeStyle = C.mint; ctx.lineWidth = 6; ctx.globalAlpha = clamp(q);
    ctx.beginPath(); ctx.arc(x, y, 92 * clamp(q, 0, 1.15), 0, M.TAU); ctx.stroke(); ctx.restore();
    ctx.globalAlpha = clamp(q);
    ctx.font = font(30, 700, UI);
    const tw = ctx.measureText(lab).width + 36;
    rrect(ctx, x - tw / 2, y - 168, tw, 52, 14); ctx.fillStyle = C.mint; ctx.fill();
    text(ctx, lab, x, y - 132, font(30, 700, UI), '#06221a', 'center');
    ctx.globalAlpha = 1;
  });
}

function sceneAuto(ctx, t) {
  bgGrid(ctx, t);
  chip(ctx, t, T.auto, '03', 'New in v2.2 · autopilot');
  const a = appear(t, 41.4);
  ctx.globalAlpha = a;
  text(ctx, 'It trades by itself,', 96, 230, font(84, 700, DISPLAY), C.fog);
  text(ctx, 'inside what you signed.', 96, 322, font(84, 700, DISPLAY), C.mint);
  ctx.globalAlpha = 1;
  // left: allocation illustration (target marker, drift band, bars rebalancing toward it)
  const bx = 96, by = 400, bw = 800, bh = 470;
  const ka = appear(t, 44.2);
  if (ka > 0) {
    ctx.globalAlpha = ka;
    panel(ctx, bx, by, bw, bh, 22);
    text(ctx, 'Target weights you signed  vs  actual', bx + 36, by + 58, font(30, 700, UI), C.fog);
    text(ctx, 'illustration', bx + bw - 36, by + 58, font(22, 400, UI), C.dim, 'right');
    const assets = [['BTC', BTC, 35, 6], ['ETH', ETH, 30, 4], ['HSK', HSKC, 15, 0]];
    const max = 50, x0 = bx + 150, wBar = bw - 200;
    const fill_ = prog(t, 46.5, 52.5);
    assets.forEach(([n, col, tgt, start], i) => {
      const y = by + 130 + i * 108;
      text(ctx, n, bx + 40, y + 34, font(34, 700, UI), C.fog);
      rrect(ctx, x0, y, wBar, 50, 12); ctx.fillStyle = '#0c151d'; ctx.fill();
      const bandL = x0 + ((tgt - 5) / max) * wBar, bandR = x0 + ((tgt + 5) / max) * wBar;
      ctx.fillStyle = 'rgba(61,214,163,0.13)'; ctx.fillRect(bandL, y, bandR - bandL, 50);
      const stagger = clamp((fill_ - i * 0.18) / 0.6);
      const wv = lerp(start, tgt - 0.4, E.outCubic(stagger));
      rrect(ctx, x0, y + 8, (wv / max) * wBar, 34, 9); ctx.fillStyle = col; ctx.fill();
      const tx = x0 + (tgt / max) * wBar;
      ctx.fillStyle = C.fog; ctx.fillRect(tx - 2, y - 8, 4, 66);
      text(ctx, `${wv.toFixed(0)}% / ${tgt}%`, x0 + wBar, y + 34, font(26, 400, MONO), stagger >= 1 ? C.mint : C.mist, 'right');
    });
    const rr = appear(t, 53.2);
    if (rr > 0) { ctx.globalAlpha = ka * rr; text(ctx, 'Any trade away from the target: vault reverts OffTarget', bx + 36, by + bh - 40, font(26, 700, UI), C.coral); }
    ctx.globalAlpha = 1;
  }
  // right: the real contract tests
  const lines = [...FORGE.slice(0, 12), FORGE[12] ? FORGE[12].replace(/ finished.*/, '') : ''];
  if (t > 47.8) term(ctx, 940, 400, 884, 600, 'forge test --match-contract AllocationTest', lines, t, 48.0, 0.38, 21);
}

function sceneChat(ctx, t) {
  bgGrid(ctx, t);
  chip(ctx, t, T.chat, '04', 'Plain words become behaviour');
  // the owner's message, typed
  const msg = 'max 10% in HSK';
  const n = Math.floor(clamp(prog(t, 59.3, 60.6)) * msg.length);
  if (t > 59.1) {
    const f = font(56, 700, UI);
    ctx.font = f;
    const w = Math.max(ctx.measureText(msg).width + 70, 300);
    const x = W - 96 - w, y = 170;
    rrect(ctx, x, y, w, 100, 30); ctx.fillStyle = C.sky; ctx.fill();
    text(ctx, msg.slice(0, n) + (n < msg.length && Math.floor(t * 3) % 2 ? '|' : ''), x + 35, y + 68, f, '#04121f');
    text(ctx, 'owner, in Mission Control', W - 96, y + 140, font(24, 400, UI), C.dim, 'right');
  }
  // real parser + diff output
  if (t > 61.0) term(ctx, 96, 360, 1080, 330, 'agent copilot — real output', CHAT.flatMap((l) => l.length > 60 ? [l.slice(0, l.indexOf(';') + 1), '  ' + l.slice(l.indexOf(';') + 2)] : [l]), t, 61.1, 0.5, 24);
  // HSK bar 15% -> 10% (illustration), then the next rebalance sells down
  const k = appear(t, 63.6);
  if (k > 0) {
    ctx.globalAlpha = k;
    const x = 1230, y = 360, w = 594, h = 330;
    panel(ctx, x, y, w, h, 22);
    text(ctx, 'HSK target', x + 32, y + 56, font(30, 700, UI), C.fog);
    text(ctx, 'illustration', x + w - 32, y + 56, font(22, 400, UI), C.dim, 'right');
    const x0 = x + 40, bw = w - 80, max = 25;
    const tg = lerp(15, 10, E.inOutCubic(prog(t, 64.3, 65.4)));
    const act = lerp(15, 10.2, E.inOutCubic(prog(t, 66.2, 67.6)));
    rrect(ctx, x0, y + 110, bw, 54, 12); ctx.fillStyle = '#0c151d'; ctx.fill();
    rrect(ctx, x0, y + 118, (act / max) * bw, 38, 9); ctx.fillStyle = HSKC; ctx.fill();
    ctx.fillStyle = C.fog; ctx.fillRect(x0 + (tg / max) * bw - 2, y + 98, 4, 78);
    text(ctx, `target ${tg.toFixed(0)}%`, x0, y + 222, font(28, 400, MONO), C.mint);
    text(ctx, `holding ${act.toFixed(1)}%`, x0 + bw, y + 222, font(28, 400, MONO), C.mist, 'right');
    const s = appear(t, 66.0);
    if (s > 0) { ctx.globalAlpha = k * s; text(ctx, 'next rebalance: SELL HSK down to 10%', x0, y + 282, font(26, 700, UI), C.fog); }
    ctx.globalAlpha = 1;
  }
  const tt = appear(t, 67.8);
  if (tt > 0) {
    ctx.globalAlpha = tt;
    panel(ctx, 96, 740, 1728, 92, 18);
    check(ctx, 150, 786, 40);
    text(ctx, 'test_Allocate_ChatLowersTarget_NextTradeSellsDown', 196, 798, font(30, 400, MONO), C.fog);
    text(ctx, 'PASS · the agent can lower a target, never raise it', 1790, 798, font(26, 700, UI), C.mint, 'right');
    ctx.globalAlpha = 1;
  }
}

function sceneBreak(ctx, t, IMG) {
  bgGrid(ctx, t);
  chip(ctx, t, T.brk, '05', 'Don’t trust us. Attack it.');
  const img = IMG.brk;
  if (t < 81.2) {
    // left: the arena stage, right: the 18 results scrolling
    shot(ctx, img, [64, 560, 1240, 690], [64, 560, 1240, 690], 0, [96, 150, 860, 478]);
    const p = prog(t, 72.0, 79.5);
    shot(ctx, img, [1340, 570, 1180, 1180], [1340, 1560, 1180, 1180], p, [1000, 150, 824, 824]);
    const k = sp(t, 79.0, SPRING.bouncy);
    if (k > 0) {
      ctx.save(); ctx.translate(526, 820); ctx.scale(clamp(k, 0, 1.2), clamp(k, 0, 1.2));
      text(ctx, '18 / 18', 0, 30, font(150, 700, DISPLAY), C.mint, 'center');
      text(ctx, 'BLOCKED BY THE CONTRACT ITSELF', 0, 92, font(28, 700, UI), C.fog, 'center', 3);
      ctx.restore();
    }
    const sub = appear(t, 74.2);
    if (sub > 0 && k <= 0) { ctx.globalAlpha = sub; text(ctx, 'Real eth_calls from any browser.', 96, 720, font(44, 700, UI), C.fog); text(ctx, 'No wallet. No gas.', 96, 784, font(44, 400, UI), C.mist); ctx.globalAlpha = 1; }
    return;
  }
  // 81.2–87: the bug our own arena found
  const a = appear(t, 81.3);
  ctx.globalAlpha = a;
  text(ctx, 'Our own arena found a bug', 96, 260, font(84, 700, DISPLAY), C.fog);
  text(ctx, 'in our live contract.', 96, 352, font(84, 700, DISPLAY), C.coral);
  ctx.globalAlpha = 1;
  const b = appear(t, 82.6);
  if (b > 0) {
    ctx.globalAlpha = b;
    panel(ctx, 96, 430, 1728, 300, 20);
    text(ctx, 'v2  stopOut(asset, 1 wei)  on a flat position', 140, 508, font(32, 400, MONO), C.mist);
    cross(ctx, 1720, 498, 40);
    text(ctx, 'rounding made dust look like a real stop', 1680, 508, font(26, 400, UI), C.coral, 'right');
    const c = appear(t, 84.0);
    ctx.globalAlpha = b * c;
    text(ctx, 'v2.2 judges the trigger on the whole position', 140, 594, font(32, 400, MONO), C.fog);
    check(ctx, 1720, 584, 40);
    ctx.globalAlpha = b * appear(t, 85.0);
    text(ctx, '[PASS] test_StopOut_DustSliceOfFlatPositionIsRefused()', 140, 680, font(30, 400, MONO), C.mint);
    ctx.globalAlpha = 1;
  }
}

function sceneStop(ctx, t) {
  bgGrid(ctx, t);
  chip(ctx, t, T.stop, '06', 'A stop-loss that needs nobody');
  const x0 = 96, y0 = 170, w = 1728, h = 600;
  panel(ctx, x0, y0, w, h, 24);
  text(ctx, 'Pool price vs its 30-minute TWAP', x0 + 40, y0 + 60, font(32, 700, UI), C.fog);
  text(ctx, 'illustration of the mainnet-fork tests', x0 + w - 40, y0 + 60, font(22, 400, UI), C.dim, 'right');
  const px = (i) => x0 + 60 + (i / 200) * (w - 120);
  const base = y0 + 260, stopY = y0 + 430;
  // price path: flat, one-block wick at i=60, then a sustained crash from i=130
  const price = (i) => {
    let v = Math.sin(i * 0.35) * 6 + Math.sin(i * 0.11) * 8;
    if (i === 60) v += 230;
    if (i > 130) v += Math.min(1, (i - 130) / 18) * 230;
    return base + v;
  };
  const twap = (i) => { let s = 0; for (let j = Math.max(0, i - 30); j <= i; j++) s += price(j); return s / (Math.min(i, 30) + 1); };
  const reveal = Math.floor(clamp(prog(t, 87.6, 95.4)) * 200);
  ctx.setLineDash([12, 10]); ctx.strokeStyle = C.coral; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px(0), stopY); ctx.lineTo(px(200), stopY); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, 'stop-loss line', px(200), stopY - 14, font(22, 400, UI), C.coral, 'right');
  const plot = (fn, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); for (let i = 0; i <= reveal; i++) { const y = fn(i); i ? ctx.lineTo(px(i), y) : ctx.moveTo(px(i), y); } ctx.stroke(); };
  plot(price, 'rgba(163,179,194,0.75)', 3);
  plot(twap, C.mint, 6);
  text(ctx, 'spot', px(10), base - 36, font(24, 400, UI), C.mist);
  text(ctx, 'TWAP', px(10), base + 56, font(24, 700, UI), C.mint);
  if (reveal > 62) {
    const q = appear(t, 87.6 + (62 / 200) * 7.8, 0.3);
    ctx.globalAlpha = q;
    text(ctx, 'one-block whale dump: TWAP barely moves, no trigger', px(66), base + 270, font(26, 700, UI), C.fog);
    ctx.globalAlpha = 1;
  }
  if (reveal > 168) {
    const q = appear(t, 87.6 + (168 / 200) * 7.8, 0.3);
    ctx.globalAlpha = q;
    rrect(ctx, px(118), y0 + 100, 560, 64, 16); ctx.fillStyle = C.mint; ctx.fill();
    text(ctx, 'crash holds → anyone calls stopOut()', px(118) + 280, y0 + 143, font(28, 700, UI), '#06221a', 'center');
    ctx.globalAlpha = 1;
  }
  const bot = appear(t, 93.0);
  if (bot > 0) { ctx.globalAlpha = bot; text(ctx, 'No agent. No committee. No bot online. The vault sells at a TWAP-anchored floor.', W / 2, 850, font(34, 400, UI), C.mist, 'center'); ctx.globalAlpha = 1; }
}

function sceneProof(ctx, t, IMG) {
  bgGrid(ctx, t);
  chip(ctx, t, T.proof, '07', 'Proof on HSK mainnet');
  if (t < 104.2) {
    const p = prog(t, 97.8, 101.6);
    shot(ctx, IMG.verify, [0, 120, 2560, 1440], [60, 470, 2420, 950], p, [96, 150, 1728, 778]);
    const k = sp(t, 100.6, SPRING.bouncy);
    if (k > 0) {
      ctx.save(); ctx.translate(W - 250, 860); ctx.rotate(-0.08); ctx.scale(clamp(k, 0, 1.2), clamp(k, 0, 1.2));
      rrect(ctx, -170, -60, 340, 120, 20); ctx.fillStyle = C.mint; ctx.fill();
      text(ctx, '14 / 14', 0, 10, font(64, 700, DISPLAY), '#06221a', 'center');
      text(ctx, 'checks pass', 0, 46, font(24, 700, UI), '#06221a', 'center');
      ctx.restore();
    }
    return;
  }
  const p = prog(t, 104.3, 109.8);
  shot(ctx, IMG.evidence, [0, 130, 2560, 1440], [40, 420, 1640, 922], p, [96, 150, 1728, 778]);
}

function sceneEnd(ctx, t) {
  bgGrid(ctx, t);
  const a = appear(t, 110.6), out = 1 - appear(t, 114.0, 0.4);
  if (out > 0) {
    ctx.globalAlpha = a * out;
    text(ctx, 'We claim safety,', W / 2, 470, font(110, 700, DISPLAY), C.fog, 'center');
    text(ctx, 'not profit.', W / 2, 600, font(110, 700, DISPLAY), C.mint, 'center');
    ctx.globalAlpha = 1;
  }
  if (t < 114.0) return;
  const k = sp(t, 114.0, SPRING.bouncy);
  rings(ctx, W / 2, 300, 70, clamp(k, 0, 1.2), t);
  const L = layout(ctx, 'Cosign', font(170, 700, DISPLAY), -4);
  L.glyphs.forEach((g, j) => {
    const q = sp(t, 114.3 + j * 0.05, SPRING.bouncy);
    if (q > 0) glyph(ctx, g.ch, W / 2 - L.width / 2 + g.cx, 560 + (1 - q) * 80, font(170, 700, DISPLAY), C.fog, q, q);
  });
  const b = appear(t, 115.0);
  ctx.globalAlpha = b;
  text(ctx, 'Two keys on every trade.', W / 2, 660, font(52, 700, UI), C.mint, 'center');
  const c = appear(t, 116.0);
  ctx.globalAlpha = c;
  text(ctx, 'github.com/Vendhan1512/Cosign', W / 2, 790, font(36, 400, UI), C.fog, 'center');
  text(ctx, 'vendhan1512.github.io/Cosign  ·  try to break it yourself', W / 2, 846, font(30, 400, UI), C.mist, 'center');
  text(ctx, 'HSK Chain Horizon Hackathon · Track 1 · unaudited, tiny sizes · narration is a synthetic voice', W / 2, 960, font(22, 400, UI), C.dim, 'center');
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ director
const SCENES = [
  [T.hook, sceneHook], [T.problem, sceneProblem], [T.keys, sceneKeys], [T.auto, sceneAuto],
  [T.chat, sceneChat], [T.brk, sceneBreak], [T.stop, sceneStop], [T.proof, sceneProof], [T.end, sceneEnd],
];
const PUSH = 0.5; // a push transition: both shots on screen, the new one owns the boundary frame

function drawAt(ctx, i, t, IMG) { SCENES[i][1](ctx, t, IMG); }

let FORGE = [], CHAT = [];

M.film({
  fonts: [font(100, 700, DISPLAY), font(40, 400, UI), font(40, 700, UI), font(24, 400, MONO)],
  images: { how: 'assets/shots/how.png', brk: 'assets/shots/break.png', verify: 'assets/shots/verify.png', evidence: 'assets/shots/evidence.png' },
  hits: HITS,
  samples: 8,
  async init() {
    CAPS = await fetch('captions.json').then((r) => r.json());
    FORGE = (await fetch('assets/forge-allocation.txt').then((r) => r.text())).trim().split(/\r?\n/);
    CHAT = (await fetch('assets/chat-diff.txt').then((r) => r.text())).trim().split(/\r?\n/).map((l) => l.replace('->', '→'));
  },
  draw(ctx, u, t, IMG) {
    let i = SCENES.findLastIndex(([s]) => t >= s);
    if (i < 0) i = 0;
    const s = SCENES[i][0];
    const into = t - s;
    if (i > 0 && into < PUSH / 2) {
      // push: previous slides out left while the new scene slides in from the right
      const k = E.inOutCubic(clamp(0.5 + into / PUSH));
      ctx.save(); ctx.translate(-W * k, 0); drawAt(ctx, i - 1, t, IMG); ctx.restore();
      ctx.save(); ctx.translate(W * (1 - k), 0); drawAt(ctx, i, t, IMG); ctx.restore();
    } else if (i < SCENES.length - 1 && SCENES[i + 1][0] - t < PUSH / 2) {
      const k = E.inOutCubic(clamp(0.5 - (SCENES[i + 1][0] - t) / PUSH));
      ctx.save(); ctx.translate(-W * k, 0); drawAt(ctx, i, t, IMG); ctx.restore();
      ctx.save(); ctx.translate(W * (1 - k), 0); drawAt(ctx, i + 1, t, IMG); ctx.restore();
    } else drawAt(ctx, i, t, IMG);
    captions(ctx, t);
  },
});
