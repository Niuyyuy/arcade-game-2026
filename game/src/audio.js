// Starlight Salvage — tiny synth sounds, no audio files.
// Every effect is one oscillator blip through the Web Audio API,
// so the game ships zero sound assets and stays fully offline.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  catchShard(combo) { blip(520 + combo * 60, 0.12, 'sine', 0.18, 880 + combo * 60); },
  catchCore() { blip(660, 0.25, 'triangle', 0.22, 1320); },
  catchRepair() { blip(440, 0.2, 'sine', 0.2, 660); },
  hitMine() { blip(160, 0.35, 'sawtooth', 0.25, 40); },
  waveUp() { blip(330, 0.3, 'square', 0.12, 660); },
  gameOver() { blip(220, 0.8, 'triangle', 0.2, 55); },
  toggleMute() { muted = !muted; return muted; },
};
