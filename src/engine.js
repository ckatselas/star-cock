import { sfx, music } from './audio.js';

export const W = 192;
export const H = 288;
const GROUND = 266;
const PAD_Y = GROUND - 9;
const SAFE_V = 38;
const CS = 2;        // rooster draw scale (chunky 2x pixels)
const HW = 7 * CS;   // rooster half-width
const HH = 6 * CS;   // rooster half-height (feet offset)
const FRENZY_MAX = 6;   // flaps-in-a-hurry before the rooster blasts off
const FRENZY_DECAY = 1.6; // how fast the frenzy calms down per second
const FRENZY_WARN = 3.5;
const FONT = '8px "Press Start 2P", monospace';
const BIG_FONT = '16px "Press Start 2P", monospace';

// 16-colour EGA palette
const PAL = {
  K: '#000000', b: '#0000aa', g: '#00aa00', c: '#00aaaa', r: '#aa0000', m: '#aa00aa', O: '#aa5500', L: '#aaaaaa',
  D: '#555555', B: '#5555ff', G: '#55ff55', C: '#55ffff', R: '#ff5555', M: '#ff55ff', Y: '#ffff55', W: '#ffffff',
};
const RAINBOW = ['R', 'Y', 'G', 'C', 'B', 'M'];

// --- Original pixel art: the Star Cock himself (14x12) ---
const COCK_UP = [
  '..........R...',
  '...LL....RRR..',
  'G..LLW...WWWW.',
  'GG.LWW..WKWWYY',
  '.GGLWWW.WWWWY.',
  '.GGGWWWWWWWR..',
  '..GWWWWWWWWR..',
  '...WWWWWWWW...',
  '....WWWWWW....',
  '.....Y..Y.....',
  '.....Y..Y.....',
  '....YY.YY.....',
];
const COCK_DOWN = [
  '..........R...',
  '.........RRR..',
  'G........WWWW.',
  'GG......WKWWYY',
  '.GG.....WWWWY.',
  '.GGGWWWWWWWR..',
  '..GWWWWWWWWR..',
  '...WLLLLWWW...',
  '....LLLLWW....',
  '.....LL.Y.....',
  '.....Y..Y.....',
  '....YY.YY.....',
];
const SATELLITE = [
  'BBB.D.BBB',
  'BBBDLDBBB',
  'BBB.D.BBB',
];
const ROCK = [
  '..OOO..',
  '.OOOOO.',
  'OODOOOO',
  'OOOOODO',
  '.OOOOO.',
  '..OOO..',
];
const HEART = ['.R.R.', 'RRRRR', '.RRR.', '..R..'];

function sprite(rows, flip = false) {
  const c = document.createElement('canvas');
  c.width = rows[0].length;
  c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      x.fillStyle = PAL[ch];
      x.fillRect(flip ? row.length - 1 - i : i, j, 1, 1);
    });
  });
  return c;
}

const rand = (a, b) => a + Math.random() * (b - a);

function loadHi() {
  try { return parseInt(localStorage.getItem('starcock-hi') || '0', 10) || 0; } catch (e) { return 0; }
}
function saveHi(v) {
  try { localStorage.setItem('starcock-hi', String(v)); } catch (e) { /* ignore */ }
}

function levelCfg(l) {
  return {
    padW: Math.max(16, 44 - (l - 1) * 4),
    padSpeed: l >= 4 ? Math.min(12 + (l - 4) * 7, 48) : 0,
    wind: l >= 2 ? Math.min(6 + (l - 2) * 4, 32) : 0,
    junk: l >= 3 ? Math.min(l - 2, 6) : 0,
    g: 62 + l * 3, // gravity: heavier rooster, gets heavier each level
    feed: Math.max(14, 32 - l * 2),
  };
}

function makeBackground() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = PAL.K;
  x.fillRect(0, 0, W, H);
  // ringed planet, dithered shading
  const px = 150, py = 175, pr = 18;
  for (let j = -pr; j <= pr; j++) {
    for (let i = -pr; i <= pr; i++) {
      const d = i * i + j * j;
      if (d > pr * pr) continue;
      const band = Math.floor((j + pr) / 5) % 2;
      let col = band ? 'M' : 'm';
      const shade = (i + j) / pr;
      if (shade > 0.55 && (i + j) % 2 === 0) col = 'K';
      else if (shade > 0.9) col = 'K';
      else if (shade < -0.9 && (i + j) % 2 === 0) col = 'W';
      x.fillStyle = PAL[col];
      x.fillRect(px + i, py + j, 1, 1);
    }
  }
  x.fillStyle = PAL.Y;
  for (let i = -34; i <= 34; i++) {
    const j = Math.round(i * 0.22);
    const inFront = j > 0 || Math.abs(i) > pr - 2;
    if (inFront || i * i + j * j > pr * pr) x.fillRect(px + i, py + j, 1, 1);
  }
  // distant moon
  x.fillStyle = PAL.L;
  x.fillRect(28, 200, 4, 4);
  x.fillRect(27, 201, 6, 2);
  // lunar ground
  x.fillStyle = PAL.D;
  x.fillRect(0, GROUND, W, H - GROUND);
  x.fillStyle = PAL.L;
  x.fillRect(0, GROUND, W, 1);
  for (let k = 0; k < 14; k++) {
    const cx = Math.floor(rand(4, W - 10));
    const cy = Math.floor(rand(GROUND + 4, H - 4));
    const cw = Math.floor(rand(4, 10));
    x.fillStyle = PAL.K;
    x.fillRect(cx, cy, cw, 2);
    x.fillStyle = PAL.L;
    x.fillRect(cx, cy + 2, cw, 1);
  }
  for (let k = 0; k < 120; k++) {
    x.fillStyle = Math.random() < 0.5 ? PAL.L : PAL.K;
    x.fillRect(Math.floor(rand(0, W)), Math.floor(rand(GROUND + 2, H)), 1, 1);
  }
  return c;
}

export function createGame() {
  const SPR = {
    up: [sprite(COCK_UP), sprite(COCK_UP, true)],
    down: [sprite(COCK_DOWN), sprite(COCK_DOWN, true)],
    sat: sprite(SATELLITE),
    rock: sprite(ROCK),
    heart: sprite(HEART),
  };
  const bg = makeBackground();
  const stars = Array.from({ length: 70 }, () => ({
    x: Math.floor(rand(0, W)), y: Math.floor(rand(12, GROUND - 4)),
    c: Math.random() < 0.7 ? 'W' : Math.random() < 0.5 ? 'C' : 'Y', tw: Math.random(),
  }));

  const s = {
    mode: 'title', modeT: 0, t: 0,
    level: 1, lives: 3, score: 0, hi: loadHi(), newHi: false,
    input: { left: false, right: false, flap: false }, flapEdge: false, flapCd: 0,
    ch: { x: W / 2, y: 150, vx: 0, vy: 0, face: 1, flapAnim: 0 },
    pad: { x: W / 2 - 22, w: 44, vx: 0, sag: 0 },
    cfg: levelCfg(1), wind: 0, windDir: 1, feed: 0, junk: [], parts: [],
    msg: [], bonus: 0, bounces: 0, frenzy: 0, paused: false,
  };

  function setMode(m) { s.mode = m; s.modeT = 0; }

  function startGame() {
    music.stop();
    sfx.start();
    s.level = 1; s.lives = 3; s.score = 0; s.newHi = false;
    startLevel();
  }

  function startLevel() {
    const c = (s.cfg = levelCfg(s.level));
    s.windDir = Math.random() < 0.5 ? -1 : 1;
    s.feed = c.feed;
    s.frenzy = 0;
    s.ch = { x: rand(30, W - 30), y: 40, vx: 0, vy: 15, face: 1, flapAnim: 0 };
    s.pad = { x: rand(8, W - 8 - c.padW), w: c.padW, vx: c.padSpeed * (Math.random() < 0.5 ? -1 : 1), sag: 0 };
    s.junk = [];
    for (let i = 0; i < c.junk; i++) {
      const sat = Math.random() < 0.5;
      const spr = sat ? SPR.sat : SPR.rock;
      s.junk.push({
        spr, x: rand(0, W), y: 80 + i * (150 / Math.max(1, c.junk)) + rand(0, 14),
        vx: rand(10, 18 + s.level * 2) * (Math.random() < 0.5 ? -1 : 1),
        w: spr.width, h: spr.height, ph: rand(0, 6), sat,
      });
    }
    s.parts = [];
    setMode('ready');
    sfx.ready();
    music.startGame(s.level);
  }

  function burst(x, y, n, cols) {
    for (let i = 0; i < n; i++) {
      s.parts.push({ x, y, vx: rand(-60, 60), vy: rand(-90, 10), life: rand(0.8, 1.8), c: cols[i % cols.length] });
    }
  }

  function crash(why) {
    s.lives--;
    s.msg = why;
    burst(s.ch.x, s.ch.y, 30, ['W', 'W', 'L', 'R', 'Y', 'G']);
    sfx.crash();
    setMode('crash');
  }

  // Over-flapping: the rooster goes ballistic and rockets off into the void
  function launch() {
    s.msg = ['TOO MUCH FLAPPING!', 'LOST IN SPACE'];
    s.ch.vx *= 0.3;
    s.ch.vy = Math.min(s.ch.vy, -60);
    sfx.launch();
    setMode('launch');
  }

  function lostInSpace(why) {
    s.lives--;
    s.msg = why;
    s.parts.push({ x: s.ch.x, y: 13, vx: 0, vy: 0, life: 1.2, c: 'Y', spark: true });
    sfx.twinkle();
    setMode('crash');
  }

  function land() {
    const ch = s.ch;
    const soft = Math.max(0, Math.round((SAFE_V - ch.vy) * 4));
    s.bonus = 100 * s.level + s.feed * 10 + soft;
    s.score += s.bonus;
    s.msg = ch.vy < 15 ? ['FEATHER-SOFT!'] : ch.vy < 28 ? ['NICE LANDING!'] : ['PHEW! CLOSE ONE'];
    ch.y = PAD_Y - HH;
    ch.vy = -75;
    s.pad.sag = 3;
    s.bounces = 0;
    sfx.boing();
    sfx.land();
    setMode('landed');
  }

  function update(dt) {
    s.t += dt;
    s.modeT += dt;
    const tap = s.flapEdge;
    s.flapEdge = false;
    if (s.paused) {
      if (tap) s.paused = false;
      return;
    }
    const ch = s.ch;
    const c = s.cfg;
    ch.flapAnim -= dt;
    s.pad.sag = Math.max(0, s.pad.sag - dt * 12);

    // particles
    s.parts = s.parts.filter((p) => (p.life -= dt) > 0);
    s.parts.forEach((p) => {
      if (p.spark) return;
      p.vy += 60 * dt; p.vx *= 1 - dt * 1.5;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y > GROUND - 1) { p.y = GROUND - 1; p.vy *= -0.3; p.vx *= 0.5; }
    });

    if (s.mode === 'title') {
      ch.x = W / 2; ch.y = 190 + Math.sin(s.t * 4) * 6; ch.flapAnim = Math.sin(s.t * 16) > 0 ? 1 : 0;
      ch.face = Math.sin(s.t * 0.7) > 0 ? 1 : -1;
      s.pad = { x: W / 2 - 22, w: 44, vx: 0, sag: 0 };
      if (tap && s.modeT > 0.3) startGame();
      return;
    }

    if (s.mode === 'ready') {
      ch.flapAnim = Math.sin(s.t * 16) > 0 ? 1 : 0;
      if (s.modeT > 1.6 || (tap && s.modeT > 0.4)) setMode('play');
      return;
    }

    if (s.mode === 'play') {
      s.wind = c.wind ? s.windDir * c.wind * (0.55 + 0.45 * Math.sin(s.t * 0.8)) : 0;
      const dir = (s.input.right ? 1 : 0) - (s.input.left ? 1 : 0);
      if (dir) ch.face = dir;
      ch.vx += (dir * 90 + s.wind) * dt;
      ch.vx -= ch.vx * 0.9 * dt;
      ch.vx = Math.max(-60, Math.min(60, ch.vx));
      ch.vy = Math.min(ch.vy + c.g * dt, 170);

      s.flapCd -= dt;
      s.frenzy = Math.max(0, s.frenzy - FRENZY_DECAY * dt);
      if ((tap || s.input.flap) && s.flapCd <= 0) {
        if (s.feed > 0) {
          ch.vy = Math.max(ch.vy - 36, -55);
          s.feed--;
          s.flapCd = 0.2;
          ch.flapAnim = 0.14;
          s.frenzy += 1;
          sfx.flap();
          if (s.frenzy >= FRENZY_MAX) { launch(); return; }
          if (s.frenzy >= FRENZY_WARN) sfx.warn();
        } else if (tap) {
          sfx.empty();
        }
      }

      const prevFeet = ch.y + HH;
      ch.x += ch.vx * dt;
      ch.y += ch.vy * dt;
      if (ch.x < HW) { ch.x = HW; ch.vx = 0; }
      if (ch.x > W - HW) { ch.x = W - HW; ch.vx = 0; }
      if (ch.y < 26) { ch.y = 26; if (ch.vy < 0) ch.vy = 0; }

      const p = s.pad;
      if (p.vx) {
        p.x += p.vx * dt;
        if (p.x < 4) { p.x = 4; p.vx = Math.abs(p.vx); }
        if (p.x + p.w > W - 4) { p.x = W - 4 - p.w; p.vx = -Math.abs(p.vx); }
      }

      for (const j of s.junk) {
        j.x += j.vx * dt;
        if (j.x < -14) j.x = W + 14;
        if (j.x > W + 14) j.x = -14;
        const jy = j.y + Math.sin(s.t * 1.5 + j.ph) * 4;
        if (Math.abs(ch.x - j.x) < j.w / 2 + HW - 4 && Math.abs(ch.y - jy) < j.h / 2 + HH - 4) {
          crash(j.sat ? ['ZAPPED BY A', 'SATELLITE!'] : ['BONKED BY A', 'SPACE ROCK!']);
          return;
        }
      }

      const feet = ch.y + HH;
      if (ch.vy > 0 && prevFeet <= PAD_Y + 1 && feet >= PAD_Y && ch.x >= p.x - 5 && ch.x <= p.x + p.w + 5) {
        if (ch.vy <= SAFE_V) land();
        else { ch.y = PAD_Y - HH; crash(['TOO FAST!', 'SPLAT!']); }
      } else if (feet >= GROUND) {
        ch.y = GROUND - HH;
        crash(['MISSED THE', 'TRAMPOLINE!']);
      }
      return;
    }

    if (s.mode === 'launch') {
      ch.vy -= 260 * dt;
      ch.y += ch.vy * dt;
      ch.x += ch.vx * dt + Math.sin(s.t * 40) * 0.6;
      ch.flapAnim = Math.sin(s.t * 40) > 0 ? 1 : 0;
      if (Math.random() < 0.8) {
        s.parts.push({ x: ch.x + rand(-6, 6), y: ch.y + HH, vx: rand(-15, 15), vy: rand(20, 60), life: rand(0.3, 0.7), c: Math.random() < 0.5 ? 'W' : 'Y' });
      }
      if (ch.y < -20) lostInSpace(s.msg);
      return;
    }

    if (s.mode === 'landed') {
      const p = s.pad;
      ch.vy += 120 * dt;
      ch.y += ch.vy * dt;
      ch.x += (p.x + p.w / 2 - ch.x) * Math.min(1, dt * 4);
      ch.flapAnim = ch.vy < 0 ? 1 : 0;
      if (p.vx) {
        p.x += p.vx * dt;
        if (p.x < 4 || p.x + p.w > W - 4) p.vx *= -1;
      }
      if (ch.y + HH >= PAD_Y && ch.vy > 0) {
        ch.y = PAD_Y - HH;
        s.bounces++;
        ch.vy = s.bounces < 4 ? -75 / (s.bounces + 1) : 0;
        if (ch.vy) { s.pad.sag = 3; sfx.boing(0.5); }
      }
      if (tap && s.modeT > 1.0) { s.level++; startLevel(); }
      return;
    }

    if (s.mode === 'crash') {
      if (tap && s.modeT > 1.0) {
        if (s.lives > 0) startLevel();
        else {
          if (s.score > s.hi) { s.hi = s.score; s.newHi = true; saveHi(s.hi); sfx.hiscore(); }
          music.stop();
          sfx.gameover();
          setMode('gameover');
        }
      }
      return;
    }

    if (s.mode === 'gameover') {
      if (tap && s.modeT > 1.2) { setMode('title'); music.start(); }
    }
  }

  // ---------- drawing ----------
  function text(ctx, str, x, y, col = 'W', align = 'left', font = FONT) {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillStyle = PAL[col] || col;
    ctx.fillText(str, Math.round(x), Math.round(y));
  }

  function box(ctx, lines, y, col = 'K') {
    const w = Math.min(W - 8, Math.max(...lines.map((l) => l.length)) * 8 + 18);
    const h = lines.length * 11 + 13;
    const x = Math.round((W - w) / 2);
    ctx.fillStyle = PAL.W; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PAL.r;
    ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
    ctx.fillRect(x + 2, y + 2, 1, h - 4); ctx.fillRect(x + w - 3, y + 2, 1, h - 4);
    lines.forEach((l, i) => text(ctx, l, W / 2, y + 7 + i * 11, col, 'center'));
  }

  function drawCock(ctx) {
    const ch = s.ch;
    const set = ch.flapAnim > 0 ? SPR.up : SPR.down;
    const img = set[ch.face < 0 ? 1 : 0];
    ctx.drawImage(img, Math.round(ch.x - HW), Math.round(ch.y - HH), img.width * CS, img.height * CS);
  }

  function drawPad(ctx) {
    const p = s.pad;
    const x = Math.round(p.x), w = Math.round(p.w), sag = Math.round(p.sag);
    ctx.fillStyle = PAL.L;
    ctx.fillRect(x + 1, PAD_Y + 2, 2, GROUND - PAD_Y - 2);
    ctx.fillRect(x + w - 3, PAD_Y + 2, 2, GROUND - PAD_Y - 2);
    ctx.fillStyle = PAL.D;
    ctx.fillRect(x, PAD_Y, w, 2);
    for (let i = 2; i < w - 2; i++) {
      const dy = sag ? Math.round(Math.sin((i / (w - 1)) * Math.PI) * sag) : 0;
      ctx.fillStyle = Math.floor(i / 3) % 2 ? PAL.W : PAL.R;
      ctx.fillRect(x + i, PAD_Y + dy, 1, 2);
    }
    ctx.fillStyle = PAL.Y;
    ctx.fillRect(x, PAD_Y, 2, 2);
    ctx.fillRect(x + w - 2, PAD_Y, 2, 2);
  }

  function drawHUD(ctx) {
    ctx.fillStyle = PAL.W;
    ctx.fillRect(0, 0, W, 11);
    text(ctx, 'SCORE:' + String(s.score).padStart(5, '0'), 2, 2, 'K');
    text(ctx, 'L' + s.level, 136, 2, 'b');
    for (let i = 0; i < s.lives; i++) ctx.drawImage(SPR.heart, W - 7 - i * 6, 4);

    if (s.mode === 'title' || s.mode === 'gameover') return;
    // feed meter
    text(ctx, 'FEED', 3, 15, 'Y');
    const max = s.cfg.feed;
    for (let i = 0; i < max; i++) {
      ctx.fillStyle = i < s.feed ? PAL.Y : PAL.D;
      ctx.fillRect(3 + (i % 16) * 3, 25 + Math.floor(i / 16) * 4, 2, 3);
    }
    // descent speed meter
    const v = Math.max(0, s.ch.vy);
    const frac = Math.min(1, v / 90);
    const safeY = 15 + Math.round(60 * (1 - SAFE_V / 90));
    ctx.fillStyle = PAL.D; ctx.fillRect(W - 8, 15, 5, 61);
    ctx.fillStyle = v <= SAFE_V ? PAL.G : (Math.floor(s.t * 8) % 2 ? PAL.R : PAL.r);
    const bh = Math.round(60 * frac);
    ctx.fillRect(W - 7, 75 - bh, 3, bh);
    ctx.fillStyle = PAL.W; ctx.fillRect(W - 10, safeY, 9, 1);
    text(ctx, 'V', W - 18, 15, v <= SAFE_V ? 'G' : 'R');
    // over-flap warning
    if (s.mode === 'play' && s.frenzy >= FRENZY_WARN && Math.floor(s.t * 8) % 2) {
      text(ctx, 'EASY! TOO MUCH FLAP', W / 2, 48, 'R', 'center');
    }
    if (s.mode === 'launch') text(ctx, 'WHOOOAAA!', W / 2, 48, 'Y', 'center');
    // wind
    if (s.cfg.wind) {
      const n = Math.max(1, Math.round(Math.abs(s.wind) / 10));
      const arrow = (s.windDir > 0 ? '>' : '<').repeat(n);
      text(ctx, 'WIND ' + arrow, 3, 34, 'C');
    }
  }

  function draw(ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg, 0, 0);
    for (const st of stars) {
      if (Math.sin(s.t * 3 + st.tw * 20) > 0.85) continue;
      ctx.fillStyle = PAL[st.c];
      ctx.fillRect(st.x, st.y, 1, 1);
    }
    drawPad(ctx);

    for (const j of s.junk) {
      const jy = j.y + Math.sin(s.t * 1.5 + j.ph) * 4;
      ctx.drawImage(j.spr, Math.round(j.x - j.w / 2), Math.round(jy - j.h / 2));
      if (j.sat && Math.floor(s.t * 3 + j.ph) % 2) {
        ctx.fillStyle = PAL.R;
        ctx.fillRect(Math.round(j.x), Math.round(jy - j.h / 2) - 1, 1, 1);
      }
    }

    if (s.mode !== 'crash' && s.mode !== 'gameover') drawCock(ctx);
    for (const p of s.parts) {
      if (p.spark) {
        const r = 1 + Math.floor((1.2 - p.life) * 6) % 4;
        ctx.fillStyle = PAL[Math.floor(s.t * 12) % 2 ? 'Y' : 'W'];
        ctx.fillRect(Math.round(p.x) - r, Math.round(p.y), r * 2 + 1, 1);
        ctx.fillRect(Math.round(p.x), Math.round(p.y) - r, 1, r * 2 + 1);
        continue;
      }
      ctx.fillStyle = PAL[p.c];
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.c === 'W' ? 2 : 1, 1);
    }
    drawHUD(ctx);
    if (s.paused) {
      box(ctx, ['PAUSED', '', 'TAP TO RESUME'], 110, 'b');
      return;
    }

    if (s.mode === 'title') {
      const title = 'STAR COCK';
      ctx.font = BIG_FONT;
      const start = W / 2 - (title.length * 16) / 2;
      [...title].forEach((L, i) => {
        const y = 40 + Math.round(Math.sin(s.t * 5 + i * 0.6) * 3);
        text(ctx, L, start + i * 16 + 1, y + 1, 'r', 'left', BIG_FONT);
        text(ctx, L, start + i * 16, y, RAINBOW[(i + Math.floor(s.t * 6)) % RAINBOW.length], 'left', BIG_FONT);
      });
      text(ctx, 'A SPACE ROOSTER', W / 2, 66, 'C', 'center');
      text(ctx, 'ODYSSEY', W / 2, 77, 'C', 'center');
      text(ctx, 'FLAP to slow down', W / 2, 100, 'L', 'center');
      text(ctx, 'and land SOFTLY on', W / 2, 111, 'L', 'center');
      text(ctx, 'the trampoline!', W / 2, 122, 'L', 'center');
      text(ctx, "Don't over-flap!", W / 2, 154, 'R', 'center');
      if (Math.floor(s.t * 2) % 2) text(ctx, 'TAP TO START', W / 2, 138, 'Y', 'center');
      text(ctx, 'HI ' + String(s.hi).padStart(5, '0'), W / 2, 272, 'W', 'center');
    } else if (s.mode === 'ready') {
      box(ctx, ['LEVEL ' + s.level, levelHint()], 110, 'b');
    } else if (s.mode === 'landed') {
      if (s.modeT > 0.4) box(ctx, [...s.msg, '+' + s.bonus + ' PTS', s.modeT > 1 ? 'TAP: NEXT LEVEL' : ''], 100, 'g');
    } else if (s.mode === 'crash') {
      if (s.modeT > 0.5) box(ctx, [...s.msg, s.modeT > 1 ? (s.lives > 0 ? 'TAP TO RETRY' : 'TAP...') : ''], 100, 'r');
    } else if (s.mode === 'gameover') {
      box(ctx, ['GAME OVER', 'SCORE ' + s.score, s.newHi ? 'NEW HI SCORE!' : 'HI ' + s.hi, '', 'TAP TO CONTINUE'], 90, 'K');
    }
  }

  function levelHint() {
    const l = s.level;
    if (l === 1) return 'EASY DOES IT';
    if (l === 2) return 'SOLAR WIND!';
    if (l === 3) return 'SPACE JUNK!';
    if (l === 4) return 'MOVING TARGET!';
    return 'GOOD LUCK!';
  }

  function press(btn, down) {
    if (btn === 'flap' && down && !s.input.flap) s.flapEdge = true;
    s.input[btn] = down;
  }

  function pause() {
    if (['play', 'ready', 'launch'].includes(s.mode)) s.paused = true;
    s.input.left = s.input.right = s.input.flap = false;
  }

  return { s, update, draw, press, pause };
}
