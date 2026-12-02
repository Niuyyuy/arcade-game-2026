// Starlight Salvage — the whole game in one module: input, falling
// salvage, collisions, waves, drawing, and the frozen ?shot= scenes.
// You pilot a salvage tug along the bottom of a neon asteroid field.
// Catch star-shards for points, grab gold cores for a big bonus, dodge
// the mines, and keep your combo alive: every shard you miss resets it.
import { STAGE, SHIP, FALL, COLOURS } from './config.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Deterministic generator so the staged screenshots always look the same.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const shotScene = params.get('shot'); // start | play | gameover | null
const frozen = shotScene !== null;
const rng = mulberry32(20261201);

const game = {
  state: 'title', // title | play | paused | over
  score: 0, best: 0, lives: SHIP.startLives, wave: 1, combo: 0,
  catchesThisWave: 0, elapsed: 0, spawnTimer: 0, shake: 0,
  shipX: STAGE.width / 2, shipTarget: null, keys: {},
  items: [], particles: [], stars: [], floaters: [],
};

// A static starfield backdrop, seeded once so every frame matches.
for (let i = 0; i < 90; i++) {
  game.stars.push({
    x: rng() * STAGE.width, y: rng() * STAGE.height,
    r: 0.6 + rng() * 1.6, tw: rng() * Math.PI * 2,
  });
}

function newItem(kind, x, y, speed) {
  return { kind, x, y, speed, rot: rng() * Math.PI * 2, spin: (rng() - 0.5) * 2.4 };
}

function pickKind() {
  const roll = rng();
  if (roll < FALL.shardChance) return 'shard';
  if (roll < FALL.shardChance + FALL.coreChance) return 'core';
  if (roll < FALL.shardChance + FALL.coreChance + FALL.mineChance) return 'mine';
  return 'repair';
}

function spawnItem() {
  const speed = FALL.baseSpeed + (game.wave - 1) * FALL.speedPerWave + rng() * 60;
  game.items.push(newItem(pickKind(), 30 + rng() * (STAGE.width - 60), -24, speed));
}

function burst(x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, v = 60 + rng() * 180;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.5 + rng() * 0.4, colour, size: 2 + rng() * 3,
    });
  }
}

function addFloater(x, y, text, colour) {
  game.floaters.push({ x, y, text, colour, life: 0.9 });
}

function startGame() {
  game.state = 'play';
  game.score = 0; game.lives = SHIP.startLives; game.wave = 1; game.combo = 0;
  game.catchesThisWave = 0; game.elapsed = 0; game.spawnTimer = 0.4;
  game.items = []; game.particles = []; game.floaters = [];
  game.shipX = STAGE.width / 2; game.shipTarget = null;
}

function endGame() {
  game.state = 'over';
  game.best = Math.max(game.best, game.score);
  sfx.gameOver();
}

function loseLife(x, y) {
  game.lives -= 1;
  game.combo = 0;
  game.shake = 10;
  burst(x, y, COLOURS.mine, 26);
  sfx.hitMine();
  if (game.lives <= 0) endGame();
}

function catchItem(it) {
  const mult = Math.min(game.combo + 1, FALL.comboCap);
  if (it.kind === 'shard') {
    game.combo += 1;
    const pts = FALL.shardPoints * Math.min(game.combo, FALL.comboCap);
    game.score += pts;
    burst(it.x, it.y, COLOURS.shard, 10);
    addFloater(it.x, it.y - 10, '+' + pts, COLOURS.shard);
    sfx.catchShard(game.combo);
  } else if (it.kind === 'core') {
    game.score += FALL.corePoints * mult;
    burst(it.x, it.y, COLOURS.core, 18);
    addFloater(it.x, it.y - 10, '+' + (FALL.corePoints * mult) + ' CORE!', COLOURS.core);
    sfx.catchCore();
  } else if (it.kind === 'repair') {
    game.lives = Math.min(game.lives + 1, SHIP.maxLives);
    burst(it.x, it.y, COLOURS.repair, 14);
    addFloater(it.x, it.y - 10, '+1 LIFE', COLOURS.repair);
    sfx.catchRepair();
  }
  game.catchesThisWave += 1;
}

function update(dt) {
  if (game.state === 'play') {
    game.elapsed += dt;
    const waveTarget = 1 + Math.floor(game.elapsed / FALL.waveLengthSeconds);
    if (waveTarget > game.wave) {
      game.wave = waveTarget;
      addFloater(STAGE.width / 2, 200, 'WAVE ' + game.wave, COLOURS.core);
      sfx.waveUp();
    }
    const gap = Math.max(FALL.minSpawnGap, FALL.baseSpawnGap - (game.wave - 1) * FALL.gapPerWave);
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) { spawnItem(); game.spawnTimer = gap * (0.7 + rng() * 0.6); }

    const left = game.keys['ArrowLeft'] || game.keys['a'] || game.keys['A'];
    const right = game.keys['ArrowRight'] || game.keys['d'] || game.keys['D'];
    if (left) game.shipX -= SHIP.speed * dt;
    if (right) game.shipX += SHIP.speed * dt;
    if (game.shipTarget !== null) {
      const diff = game.shipTarget - game.shipX;
      game.shipX += Math.max(-SHIP.speed * dt, Math.min(SHIP.speed * dt, diff));
    }
    game.shipX = Math.max(SHIP.width / 2, Math.min(STAGE.width - SHIP.width / 2, game.shipX));

    const shipTop = STAGE.floor, shipBottom = STAGE.floor + SHIP.height;
    for (let i = game.items.length - 1; i >= 0; i--) {
      const it = game.items[i];
      it.y += it.speed * dt;
      it.rot += it.spin * dt;
      const caught = it.y > shipTop - 8 && it.y < shipBottom + 6 &&
        Math.abs(it.x - game.shipX) < SHIP.width / 2 + 10;
      if (caught) {
        if (it.kind === 'mine') loseLife(it.x, it.y);
        else catchItem(it);
        game.items.splice(i, 1);
        continue;
      }
      if (it.y > STAGE.height + 30) {
        if (it.kind === 'shard' || it.kind === 'core') game.combo = 0;
        game.items.splice(i, 1);
      }
    }
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  for (let i = game.floaters.length - 1; i >= 0; i--) {
    const f = game.floaters[i];
    f.y -= 34 * dt; f.life -= dt;
    if (f.life <= 0) game.floaters.splice(i, 1);
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
}

function drawBackground(t) {
  const g = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(1, COLOURS.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  for (const s of game.stars) {
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.5 + s.tw);
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Distant planet and its ring, purely decorative.
  ctx.fillStyle = '#3a2b6e';
  ctx.beginPath(); ctx.arc(830, 90, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6b4fae'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(830, 90, 72, 16, -0.4, 0, Math.PI * 2); ctx.stroke();
}

function drawShip() {
  const x = game.shipX, y = STAGE.floor;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = COLOURS.ship;
  ctx.beginPath();
  ctx.moveTo(0, -14); ctx.lineTo(26, 10); ctx.lineTo(38, 12);
  ctx.lineTo(20, 12); ctx.lineTo(12, 24); ctx.lineTo(-12, 24);
  ctx.lineTo(-20, 12); ctx.lineTo(-38, 12); ctx.lineTo(-26, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COLOURS.shipTrim;
  ctx.beginPath(); ctx.arc(0, 2, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b1026';
  ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
  // Engine flame, flickering with time.
  const flick = 8 + Math.sin(performance.now() / 60) * 4;
  ctx.fillStyle = '#ff7b2e';
  ctx.beginPath();
  ctx.moveTo(-8, 24); ctx.lineTo(0, 24 + flick + 8); ctx.lineTo(8, 24);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawItem(it) {
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.rotate(it.rot);
  if (it.kind === 'shard') {
    ctx.fillStyle = COLOURS.shard;
    ctx.shadowColor = COLOURS.shard; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(9, 0); ctx.lineTo(0, 13); ctx.lineTo(-9, 0);
    ctx.closePath(); ctx.fill();
  } else if (it.kind === 'core') {
    ctx.fillStyle = COLOURS.core;
    ctx.shadowColor = COLOURS.core; ctx.shadowBlur = 16;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, r = k % 2 === 0 ? 14 : 6;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
  } else if (it.kind === 'mine') {
    ctx.fillStyle = COLOURS.mine;
    ctx.shadowColor = COLOURS.mine; ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, r = k % 2 === 0 ? 15 : 8;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = COLOURS.repair;
    ctx.shadowColor = COLOURS.repair; ctx.shadowBlur = 12;
    ctx.fillRect(-11, -4, 22, 8);
    ctx.fillRect(-4, -11, 8, 22);
  }
  ctx.restore();
}

function drawHud() {
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('SCORE  ' + game.score, STAGE.width / 2, 40);
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = COLOURS.dim;
  ctx.fillText(game.combo > 1 ? 'COMBO x' + Math.min(game.combo, FALL.comboCap) : 'CATCH SHARDS • DODGE MINES', STAGE.width / 2, 62);
  // Lives / credits, top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
  let hearts = '';
  for (let i = 0; i < game.lives; i++) hearts += '♥ ';
  ctx.fillText('LIVES  ' + hearts, 18, 36);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('CREDITS  ∞', 18, 58);
  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLOURS.core;
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('WAVE ' + game.wave, STAGE.width - 18, 38);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('BEST ' + game.best, STAGE.width - 18, 58);
}

function drawTitle() {
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.shard;
  ctx.font = 'bold 58px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('STARLIGHT', STAGE.width / 2, 210);
  ctx.fillStyle = COLOURS.core;
  ctx.fillText('SALVAGE', STAGE.width / 2, 272);
  ctx.fillStyle = COLOURS.text;
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Catch the falling star-shards. Dodge the mines.', STAGE.width / 2, 330);
  ctx.fillText('Gold cores pay big — but they fall beside mines.', STAGE.width / 2, 360);
  ctx.fillStyle = COLOURS.core;
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO PLAY', STAGE.width / 2, 430);
  ctx.fillStyle = COLOURS.dim;
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('← → / A D / mouse to steer  •  P pause  •  M mute', STAGE.width / 2, 466);
}

function drawGameOver() {
  ctx.fillStyle = 'rgba(5, 5, 20, 0.72)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.mine;
  ctx.font = 'bold 56px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('GAME OVER', STAGE.width / 2, 220);
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FINAL SCORE  ' + game.score, STAGE.width / 2, 300);
  ctx.fillStyle = COLOURS.core;
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('You reached WAVE ' + game.wave + '  •  BEST ' + game.best, STAGE.width / 2, 344);
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', STAGE.width / 2, 420);
}

function drawPaused() {
  ctx.fillStyle = 'rgba(5, 5, 20, 0.6)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PAUSED', STAGE.width / 2, 300);
}

function render(t) {
  ctx.save();
  if (game.shake > 0) ctx.translate((rng() - 0.5) * game.shake, (rng() - 0.5) * game.shake);
  drawBackground(t);
  for (const it of game.items) drawItem(it);
  if (game.state !== 'title') drawShip();
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.colour;
    ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (game.state !== 'title') drawHud();
  if (game.state === 'title') drawTitle();
  if (game.state === 'over') drawGameOver();
  if (game.state === 'paused') drawPaused();
  ctx.restore();
}

// Frozen staged scenes for screenshots: the same frame every load.
function stageShot(scene) {
  game.items = []; game.particles = []; game.floaters = [];
  if (scene === 'start') {
    game.state = 'title';
    game.score = 0; game.lives = 3; game.wave = 1; game.combo = 0;
    for (let i = 0; i < 7; i++) {
      game.items.push(newItem(i % 3 === 0 ? 'mine' : 'shard', 90 + i * 130, 120 + (i % 3) * 90, 0));
    }
  } else if (scene === 'play') {
    game.state = 'play';
    game.score = 1250; game.lives = 3; game.wave = 4; game.combo = 3; game.best = 1250;
    game.shipX = 480;
    const staged = [
      ['shard', 300, 150], ['shard', 380, 260], ['core', 560, 180],
      ['mine', 640, 320], ['shard', 470, 380], ['mine', 220, 420],
      ['shard', 700, 260], ['repair', 820, 140],
    ];
    for (const [kind, x, y] of staged) game.items.push(newItem(kind, x, y, 0));
    burst(470, 380, COLOURS.shard, 8);
    addFloater(470, 340, '+30', COLOURS.shard);
  } else if (scene === 'play2') {
    game.state = 'play';
    game.score = 1980; game.lives = 2; game.wave = 6; game.combo = 5; game.best = 1980;
    game.shipX = 300;
    const staged = [
      ['core', 300, 200], ['mine', 380, 150], ['shard', 240, 320],
      ['shard', 520, 240], ['mine', 600, 380], ['shard', 760, 180],
      ['core', 840, 300], ['shard', 120, 200],
    ];
    for (const [kind, x, y] of staged) game.items.push(newItem(kind, x, y, 0));
    burst(300, 200, COLOURS.core, 14);
    addFloater(300, 160, '+250 CORE!', COLOURS.core);
  } else if (scene === 'gameover') {
    game.state = 'over';
    game.score = 2840; game.lives = 0; game.wave = 7; game.best = 2840; game.combo = 0;
    game.shipX = 480;
    burst(480, 520, COLOURS.mine, 20);
    for (const [kind, x, y] of [['mine', 300, 200], ['shard', 620, 160], ['mine', 700, 300]]) {
      game.items.push(newItem(kind, x, y, 0));
    }
  }
  render(1.2);
}

addEventListener('keydown', (e) => {
  if (e.key === ' ') e.preventDefault();
  game.keys[e.key] = true;
  if (e.key === ' ' || e.key === 'Enter') {
    if (game.state === 'title') startGame();
    else if (game.state === 'over') startGame();
  }
  if ((e.key === 'r' || e.key === 'R') && game.state === 'over') startGame();
  if ((e.key === 'p' || e.key === 'P') && (game.state === 'play' || game.state === 'paused')) {
    game.state = game.state === 'play' ? 'paused' : 'play';
  }
  if (e.key === 'm' || e.key === 'M') sfx.toggleMute();
});
addEventListener('keyup', (e) => { game.keys[e.key] = false; });
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  game.shipTarget = ((e.clientX - r.left) / r.width) * STAGE.width;
});
canvas.addEventListener('click', () => {
  if (game.state === 'title' || game.state === 'over') startGame();
});

if (frozen) {
  stageShot(shotScene);
} else {
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render(now / 1000);
    requestAnimationFrame(loop);
  })(last);
}
